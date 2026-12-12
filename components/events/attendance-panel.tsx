"use client"
import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import QRCode from "qrcode"
import { Button } from "@/components/ui/button"
import { createCsv, downloadCsv } from "@/lib/csv"
import { attendanceCsvRows } from "@/lib/attendance-analytics"
import { buildAttendanceLink } from "@/lib/attendance"
import { getWorkflowSettings } from "@/lib/supabase-progress"
import { WORKFLOW_LINKS } from "@/lib/workflow"
import {
  getAttendanceSummary,
  getAttendancePage,
  getAllAttendanceResponses,
} from "@/lib/supabase-attendance"
import type { Event, AttendanceSummary, AttendanceResponse } from "@/lib/types"
export function AttendancePanel({
  event,
  onRefresh,
}: {
  event: Event
  onRefresh?: () => void
}) {
  const [url, setUrl] = useState<string | null>(null),
    [qr, setQr] = useState(""),
    [summary, setSummary] = useState<AttendanceSummary | null>(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [people, setPeople] = useState<AttendanceResponse[]>([]),
    [cursor, setCursor] = useState<string | null>(null),
    [showPeople, setShowPeople] = useState(false),
    [busy, setBusy] = useState(false),
    [linked, setLinked] = useState(false),
    [loadingForm, setLoadingForm] = useState(true),
    [loadingSummary, setLoadingSummary] = useState(true),
    [formAttempt, setFormAttempt] = useState(0),
    [showLink, setShowLink] = useState(false)
  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const s = await getWorkflowSettings()
        // Sin plantilla precargada usamos el formulario general: sirve para
        // registrar asistencia, pero sus respuestas no se vinculan al evento.
        const eventLink = buildAttendanceLink(s, event.id)
        const link = eventLink ?? WORKFLOW_LINKS.registroAsistencia
        const image = await QRCode.toDataURL(link, {
          width: 800,
          margin: 4,
          errorCorrectionLevel: "M",
          color: { dark: "#000000", light: "#ffffff" },
        })
        if (active) {
          setUrl(link)
          setLinked(eventLink !== null)
          setQr(image)
        }
      } catch {
        if (active) setError("No pudimos cargar el formulario ni el QR de asistencia.")
      } finally {
        if (active) setLoadingForm(false)
      }
    })()
    return () => {
      active = false
    }
  }, [event.id, formAttempt])
  useEffect(() => {
    if (!linked) return
    let active = true
    void getAttendanceSummary(event.id)
      .then((result) => {
        if (active) setSummary(result)
      })
      .catch(() => {
        if (active) setError("No pudimos consultar las respuestas. Actualiza el estado para reintentar.")
      })
      .finally(() => {
        if (active) setLoadingSummary(false)
      })
    return () => {
      active = false
    }
  }, [event.id, linked])

  const refresh = async () => {
    try {
      setBusy(true)
      setSummary(await getAttendanceSummary(event.id))
      setError("")
      onRefresh?.()
    } catch {
      setError("No se pudo actualizar. La asistencia sigue sin verificar.")
      setSummary(null)
    } finally {
      setBusy(false)
    }
  }
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setMessage("Copiado al portapapeles.")
    } catch {
      setShowLink(true)
      setMessage("No se pudo copiar automáticamente. Selecciona el enlace del formulario.")
    }
  }
  const loadPeople = async (next?: string) => {
    try {
      setBusy(true)
      const page = await getAttendancePage(event.id, next)
      setPeople((p) => (next ? [...p, ...page.responses] : page.responses))
      setCursor(page.nextCursor)
      setShowPeople(true)
      setError("")
    } catch {
      setError("No se pudieron consultar los participantes.")
    } finally {
      setBusy(false)
    }
  }
  const exportParticipants = async () => {
    setBusy(true)
    setError("")
    try {
      const all = await getAllAttendanceResponses(event.id)
      downloadCsv(
        createCsv(attendanceCsvRows(event, all)),
        "participantes-" + event.id + ".csv",
      )
    } catch {
      setError("No se pudo descargar la lista completa. Intenta de nuevo.")
    } finally {
      setBusy(false)
    }
  }
  const print = () => {
    if (!qr) return
    const popup = window.open("", "_blank")
    if (!popup) {
      setMessage("Permite la ventana de impresión o descarga el QR.")
      return
    }
    popup.opener = null
    const title = popup.document.createElement("h1")
    title.textContent = event.name
    title.style.overflowWrap = "anywhere"
    const text = popup.document.createElement("p")
    text.textContent = linked
      ? "Registro de asistencia específico para este evento. Cada participante debe registrar su propia asistencia."
      : "Formulario general de asistencia sin vínculo con este evento. Las respuestas no aparecerán en el seguimiento. Usa la lista imprimible como evidencia para el reporte final."
    const img = popup.document.createElement("img")
    img.width = 500
    img.style.maxWidth = "100%"
    img.style.height = "auto"
    img.alt = "QR de asistencia"
    const link = popup.document.createElement("p")
    link.textContent = url
    link.style.overflowWrap = "anywhere"
    img.onload = () => popup.print()
    img.src = qr
    popup.document.body.append(title, text, img, link)
  }
  return (
    <section
      id="asistencia"
      tabIndex={-1}
      className="card-uabc scroll-mt-24 p-4 sm:p-5"
      aria-labelledby="attendance-heading"
    >
      <h2 id="attendance-heading" className="font-display text-lg font-semibold">
        Asistencia del evento
      </h2>
      {loadingForm && (
        <p role="status" className="mt-3 text-sm text-muted-foreground">
          Cargando formulario y código QR…
        </p>
      )}
      {!url && !loadingForm && (
        <Button
          size="sm"
          variant="outline"
          className="no-print mt-3"
          onClick={() => {
            setLoadingForm(true)
            setError("")
            setFormAttempt((attempt) => attempt + 1)
          }}
        >
          Volver a cargar el QR
        </Button>
      )}
      {url && qr && (
        <div className="mt-3">
          <p className="text-sm leading-6">
            <strong>
              {linked
                ? "Formulario vinculado al evento."
                : "Formulario general sin vínculo con este evento."}
            </strong>{" "}
            {linked
              ? "Cada participante registra su asistencia. Puedes consultar aquí las respuestas sincronizadas."
              : "Las respuestas no aparecerán en el seguimiento. Para el reporte final, usa la lista imprimible como evidencia."}
          </p>
          <div className="mt-4 flex flex-wrap items-start gap-4">
            <Image
              src={qr}
              width={180}
              height={180}
              unoptimized
              alt={
                linked
                  ? `QR específico para registrar asistencia a ${event.name}`
                  : "QR del formulario general de asistencia, sin vínculo con este evento"
              }
              className="h-auto max-w-full rounded-md border bg-white"
            />
            <div className="min-w-0 flex-1 basis-44">
              <a
                className="no-print inline-flex min-h-9 items-center text-sm font-semibold text-primary underline underline-offset-4"
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir formulario de asistencia
              </a>
              <div className="no-print mt-2 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => void copy(url)}>
                  Copiar enlace
                </Button>
                <Button asChild variant="outline" size="sm">
                  <a href={qr} download={`asistencia-${event.id}.png`}>
                    Descargar QR
                  </a>
                </Button>
                <Button variant="outline" size="sm" onClick={print}>
                  Imprimir cartel
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    void copy(
                      `Participantes de ${event.name}: registren su propia asistencia en ${url}. Si Google solicita iniciar sesión, usen la cuenta permitida por el formulario.`,
                    )
                  }
                >
                  Copiar instrucciones
                </Button>
              </div>
              <p className="print-only text-xs [overflow-wrap:anywhere]">{url}</p>
              {showLink && (
                <p className="no-print mt-2 select-all text-xs [overflow-wrap:anywhere]">{url}</p>
              )}
              {message && <p role="status" className="no-print mt-2 text-sm">{message}</p>}
            </div>
          </div>
        </div>
      )}
      {linked && (
        <div className="mt-5 border-t border-border pt-4">
          <h3 className="text-sm font-semibold">Respuestas sincronizadas</h3>
          <p className="mt-1 text-sm" role="status">
            {loadingSummary
              ? "Consultando respuestas…"
              : summary?.state === "fresh"
                ? `${summary.responseCount} respuestas recibidas`
                : summary?.state === "stale"
                  ? "Asistencia pendiente de actualización"
                  : "Asistencia sin verificar"}
          </p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {summary?.lastSyncedAt
              ? `Última sincronización: ${new Date(summary.lastSyncedAt).toLocaleString("es-MX", { timeZone: "America/Tijuana" })}. `
              : ""}
            Google se consulta aproximadamente cada 15 minutos. Las respuestas
            no equivalen necesariamente a personas únicas.
          </p>
          <div className="no-print mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => void refresh()} disabled={busy || loadingSummary}>
              Actualizar estado
            </Button>
            <Button size="sm" variant="outline" onClick={() => void loadPeople()} disabled={busy || loadingSummary}>
              Ver participantes
            </Button>
            <Button size="sm" variant="outline" onClick={() => void exportParticipants()} disabled={busy || loadingSummary}>
              Descargar CSV
            </Button>
          </div>
        </div>
      )}
      {showPeople && (
        <div className="mt-4 overflow-x-auto print:overflow-visible">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th className="p-2">Nombre</th>
                <th className="p-2">Correo</th>
                <th className="p-2">Categoría</th>
              </tr>
            </thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.sourceResponseId} className="border-t">
                  <td className="p-2 [overflow-wrap:anywhere]">{p.name}</td>
                  <td className="break-all p-2">{p.email || "No capturado"}</td>
                  <td className="p-2 [overflow-wrap:anywhere]">{p.category || "No capturada"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {people.length === 0 && (
            <p className="p-3 text-sm">
              No hay respuestas disponibles para este evento.
            </p>
          )}
          {cursor && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void loadPeople(cursor)}
            >
              Cargar más participantes
            </Button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="no-print mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="no-print mt-5 border-t border-border pt-4">
        <h3 className="text-sm font-semibold">Lista de asistencia en papel</h3>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Recaba las firmas, digitaliza la lista y comparte su enlace en el reporte final.
        </p>
        <Button asChild size="sm" variant="outline" className="mt-3">
          <Link href={`/events/${event.id}/attendance-list`}>
            Abrir lista imprimible
          </Link>
        </Button>
        {linked && (
          <details className="mt-3 text-sm">
            <summary className="w-fit cursor-pointer py-2 font-medium">
              Compartir el formulario general
            </summary>
            <p className="mt-1 leading-6 text-muted-foreground">
              Sus respuestas no aparecerán en el seguimiento de este evento.
              Para entregar evidencia, usa la lista imprimible.
            </p>
            <a
              className="inline-flex min-h-9 items-center text-primary underline underline-offset-4"
              href={WORKFLOW_LINKS.registroAsistencia}
              target="_blank"
              rel="noopener noreferrer"
            >
              Abrir formulario general
            </a>
          </details>
        )}
      </div>
    </section>
  )
}
