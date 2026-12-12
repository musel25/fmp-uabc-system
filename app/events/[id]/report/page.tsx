"use client"
import { useEffect, useRef, useState } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, CalendarClock } from "lucide-react"
import { ProtectedRoute } from "@/components/layout/protected-route"
import { AppShell } from "@/components/layout/app-shell"
import { Button } from "@/components/ui/button"
import { getAuthUser } from "@/lib/supabase-auth"
import { getEventById } from "@/lib/supabase-database"
import { getEventReport } from "@/lib/supabase-reports"
import { getAttendanceSummary } from "@/lib/supabase-attendance"
import { evidenceDeadline, formatLongDate } from "@/lib/workflow"
import { EventReportForm } from "@/components/events/report/event-report-form"
import { ReportReceipt } from "@/components/events/report/report-receipt"
import type { Event, EventReport, AttendanceSummary } from "@/lib/types"
export default function ReportPage() {
  const { id } = useParams<{ id: string }>(),
    [event, setEvent] = useState<Event | null>(null),
    [report, setReport] = useState<EventReport | null>(null),
    [attendance, setAttendance] = useState<AttendanceSummary | null>(null),
    [owner, setOwner] = useState(false),
    [editing, setEditing] = useState(false),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [attendanceError, setAttendanceError] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const focusAfterChange = useRef(false)

  useEffect(() => {
    if (!focusAfterChange.current) return
    focusAfterChange.current = false
    const receipt = editing ? null : document.getElementById("report-receipt-title")
    const target = receipt ?? heading.current
    target?.focus()
  }, [editing, report?.status])

  const changeEditing = (next: boolean) => {
    focusAfterChange.current = true
    setEditing(next)
  }
  useEffect(() => {
    let mounted = true
    void (async () => {
      try {
        const [user, e, r, a] = await Promise.all([
          getAuthUser(),
          getEventById(id),
          getEventReport(id),
          getAttendanceSummary(id).catch(() => {
            if (mounted) setAttendanceError(true)
            return {
              eventId: id,
              state: "unverified" as const,
              responseCount: null,
              lastSyncedAt: null,
            }
          }),
        ])
        if (!mounted) return
        if (!user || !e) throw new Error("No tienes acceso a este evento.")
        setOwner(e.userId === user.id)
        setEvent(e)
        setReport(r)
        setAttendance(a)
      } catch (e) {
        if (mounted)
          setError(
            e instanceof Error ? e.message : "No se pudo cargar el reporte.",
          )
      } finally {
        if (mounted) setLoading(false)
      }
    })()
    return () => {
      mounted = false
    }
  }, [id])
  const deadline = event ? evidenceDeadline(event) : null
  const awaitingSubmission = report?.status !== "submitted"
  const deadlinePassed = Boolean(deadline && new Date() > deadline)
  return (
    <ProtectedRoute>
      <AppShell>
        <div className="mx-auto max-w-3xl space-y-6">
          <Link
            className="no-print inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
            href={`/events/${id}`}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Volver al evento
          </Link>
          <header>
            <h1 ref={heading} tabIndex={-1} className="scroll-mt-28 font-display text-3xl">
              {editing ? "Corregir reporte final" : "Reporte final del evento"}
            </h1>
            {event && (
              <>
                <p className="mt-2 break-words text-lg font-medium">
                  {event.name}
                </p>
                {deadline && awaitingSubmission && event.status === "aprobado" && (
                  <div className="mt-4 flex items-start gap-2.5 border-t pt-4 text-sm">
                    <CalendarClock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <div>
                      <p className="font-medium">
                        {deadlinePassed ? "Plazo vencido" : "Fecha límite de entrega"}
                      </p>
                      <p className="mt-0.5 text-muted-foreground">
                        {formatLongDate(deadline)}
                        {deadlinePassed && " · Aún puedes enviar el reporte."}
                      </p>
                    </div>
                  </div>
                )}
              </>
            )}
          </header>
          {attendanceError && owner && event?.status === "aprobado" && (awaitingSubmission || editing) && (
            <p role="status" className="rounded-md border p-3 text-sm">
              No pudimos verificar la asistencia electrónica. Para enviar el reporte,
              presenta el enlace de tu lista.
            </p>
          )}
          {loading ? (
            <p role="status">Cargando reporte…</p>
          ) : error ? (
            <div role="alert" className="card-uabc p-5">
              <p>{error}</p>
              <Button
                variant="outline"
                onClick={() => window.location.reload()}
              >
                Reintentar
              </Button>
            </div>
          ) : event?.status !== "aprobado" ? (
            <p>El reporte estará disponible cuando el evento sea aprobado.</p>
          ) : report?.status === "submitted" && !editing ? (
            <ReportReceipt
              event={event}
              report={report}
              onEdit={owner ? () => changeEditing(true) : undefined}
            />
          ) : owner && event && attendance ? (
            <EventReportForm
              key={report?.version ?? 0}
              event={event}
              report={report}
              attendance={attendance}
              onCancelCorrection={editing ? () => changeEditing(false) : undefined}
              onSaved={(r) => {
                setReport(r)
                if (r.status === "submitted") changeEditing(false)
              }}
            />
          ) : (
            <p>
              {report
                ? "El organizador aún está preparando su reporte."
                : "El organizador todavía no ha entregado un reporte."}
            </p>
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  )
}
