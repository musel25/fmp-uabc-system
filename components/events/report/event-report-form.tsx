"use client"
import { ArrowRight, CheckCircle2, Circle } from "lucide-react"
import { ReportContents } from "./report-contents"
import { ReportFieldError } from "./report-field-error"
import { useEffect, useState, useRef } from "react"
import { useRouter } from "next/navigation"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  emptyReportValues,
  canWaiveAttendanceList,
  reportDraftSchema,
  reportSubmissionSchema,
} from "@/lib/event-report"
import {
  rememberReportEdit,
  recoverReportEdit,
  forgetReportEdit,
} from "@/lib/report-recovery"
import { saveEventReport } from "@/lib/supabase-reports"
import { hasEventEnded } from "@/lib/workflow"
import { ReportOrganizers } from "./report-organizers"
import { ReportEvidence } from "./report-evidence"
import type {
  Event,
  EventReport,
  ReportValues,
  AttendanceSummary,
} from "@/lib/types"
const reportSections = [
  {
    id: "asistencia",
    label: "Asistencia y contacto",
    fields: ["email", "teacherCount", "studentCount", "communityCount"],
  },
  {
    id: "organizadores",
    label: "Organizadores",
    fields: ["teacherMode", "studentMode", "teachers", "students"],
  },
  {
    id: "evidencias",
    label: "Evidencias y reseña",
    fields: ["attendanceListUrl", "photoUrls", "narrative"],
  },
]

export function EventReportForm({
  event,
  report,
  attendance,
  onSaved,
  onCancelCorrection,
}: {
  event: Event
  report: EventReport | null
  attendance: AttendanceSummary
  onSaved: (r: EventReport) => void
  onCancelCorrection?: () => void
}) {
  const initial: ReportValues = report
    ? (Object.fromEntries(
        Object.keys(emptyReportValues("")).map((k) => [
          k,
          report[k as keyof ReportValues],
        ]),
      ) as unknown as ReportValues)
    : emptyReportValues(event.email || "")
  const form = useForm<ReportValues>({
    resolver: zodResolver(reportDraftSchema),
    defaultValues: initial,
  })
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [review, setReview] = useState<ReportValues | null>(null),
    [savedAt, setSavedAt] = useState(report?.updatedAt)
  const router = useRouter()
  const [pendingExit, setPendingExit] = useState<{ href: string } | "correction" | null>(null)
  const errorSummary = useRef<HTMLParagraphElement>(null)
  const reviewHeading = useRef<HTMLHeadingElement>(null)
  const reviewButton = useRef<HTMLButtonElement>(null)
  const leaving = useRef(false)
  const recoveryKey = event.userId + ":" + event.id
  const initialRef = useRef(initial)
  const [recovered, setRecovered] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const eventHasEnded = hasEventEnded(event, now)
  useEffect(() => {
    const untilEnd = Date.parse(event.endDate) - Date.now()
    if (eventHasEnded || !Number.isFinite(untilEnd)) return
    const timer = window.setTimeout(
      () => setNow(new Date()),
      Math.min(Math.max(untilEnd, 0), 2_147_483_647),
    )
    return () => window.clearTimeout(timer)
  }, [event.endDate, eventHasEnded, now])
  useEffect(() => {
    if (review) reviewHeading.current?.focus()
  }, [review])
  useEffect(() => {
    if (error) errorSummary.current?.focus()
  }, [error])
  useEffect(() => {
    const pending = recoverReportEdit(recoveryKey, report?.version ?? 0)
    if (
      pending &&
      JSON.stringify(pending) !== JSON.stringify(initialRef.current)
    ) {
      form.reset(pending, { keepDefaultValues: true })
      setRecovered(true)
    }
    const subscription = form.watch(() =>
      rememberReportEdit(recoveryKey, report?.version ?? 0, form.getValues()),
    )
    return () => subscription.unsubscribe()
  }, [form, recoveryKey, report?.version])
  const dirty = form.formState.isDirty
  useEffect(() => {
    if (!dirty) return
    const guard = (e: BeforeUnloadEvent) => {
      if (leaving.current) return
      e.preventDefault()
      e.returnValue = ""
    }
    // Capture before Next Link handles SPA navigation. New tabs and evidence anchors are safe.
    const click = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest("a") : null
      if (
        !a ||
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        a.target === "_blank" ||
        a.hasAttribute("download")
      )
        return
      const url = new URL(a.href, location.href)
      if (url.pathname === location.pathname && url.search === location.search)
        return
      e.preventDefault()
      e.stopPropagation()
      setPendingExit({ href: url.href })
    }
    window.addEventListener("beforeunload", guard)
    document.addEventListener("click", click, true)
    return () => {
      window.removeEventListener("beforeunload", guard)
      document.removeEventListener("click", click, true)
    }
  }, [dirty, recoveryKey])
  const submit = async (mode: "draft" | "submit") => {
    form.clearErrors()
    const parsed = (
      mode === "draft" ? reportDraftSchema : reportSubmissionSchema
    ).safeParse(form.getValues())
    if (!parsed.success) {
      setReview(null)
      setError(
        mode === "draft"
          ? "Corrige los campos marcados para guardar el borrador."
          : "Corrige los campos marcados para revisar el reporte.",
      )
      for (const issue of parsed.error.issues)
        form.setError(issue.path.join(".") as keyof ReportValues, {
          message: issue.message,
        })
      return
    }
    if (
      mode === "submit" &&
      !canWaiveAttendanceList(attendance) &&
      !parsed.data.attendanceListUrl
    ) {
      form.setError("attendanceListUrl", {
        message:
          "Agrega el enlace de la lista mientras la asistencia no esté verificada.",
      })
      setReview(null)
      setError("Falta el enlace de la lista de asistencia.")
      return
    }
    if (mode === "submit" && !review) {
      setReview(parsed.data)
      setError("")
      return
    }
    setBusy(true)
    setError("")
    try {
      const saved = await saveEventReport(
        event.id,
        parsed.data,
        mode,
        report?.version ?? 0,
      )
      form.reset(parsed.data)
      forgetReportEdit(recoveryKey)
      setSavedAt(saved.updatedAt)
      setReview(null)
      onSaved(saved)
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "No se pudo guardar. Tus cambios siguen en pantalla.",
      )
    } finally {
      setBusy(false)
    }
  }
  const values = form.watch()
  const total =
    (values.teacherCount ?? 0) +
    (values.studentCount ?? 0) +
    (values.communityCount ?? 0)
  const missing = new Set(
    reportSubmissionSchema
      .safeParse(values)
      .error?.issues.map((i) => i.path[0]) ?? [],
  )
  if (!canWaiveAttendanceList(attendance) && !values.attendanceListUrl.trim())
    missing.add("attendanceListUrl")
  const sections = reportSections.map((section) => ({
    ...section,
    complete: section.fields.every((field) => !missing.has(field)),
  }))
  const completed = sections.filter((section) => section.complete).length
  const isCorrection = report?.status === "submitted"
  const attendanceDiffers =
    attendance.state === "fresh" &&
    values.teacherCount !== null &&
    values.studentCount !== null &&
    values.communityCount !== null &&
    attendance.responseCount !== total
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (eventHasEnded && !busy && !review) void submit("submit")
      }}
    >
      <AlertDialog
        open={pendingExit !== null}
        onOpenChange={(open) => {
          if (!open) setPendingExit(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Salir sin guardar?</AlertDialogTitle>
            <AlertDialogDescription>
              Tienes cambios sin guardar en el reporte. Si sales ahora, se
              descartarán.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Seguir editando</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!pendingExit) return
                leaving.current = true
                forgetReportEdit(recoveryKey)
                if (pendingExit === "correction") {
                  onCancelCorrection?.()
                  return
                }
                const destination = new URL(pendingExit.href)
                if (destination.origin === location.origin)
                  router.push(
                    destination.pathname +
                      destination.search +
                      destination.hash,
                  )
                else window.location.assign(destination.href)
              }}
            >
              Descartar y salir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <fieldset disabled={busy} className="min-w-0">
        {error && !review && (
          <p
            ref={errorSummary}
            tabIndex={-1}
            role="alert"
            className="mb-4 rounded-lg border border-destructive p-4 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <div hidden={Boolean(review)} className="space-y-5">
          <nav aria-label="Secciones del reporte" className="rounded-xl border bg-surface-2 px-4 py-3 sm:px-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2 className="font-semibold">
                {isCorrection ? "Corrección del reporte" : "Preparar el reporte"}
              </h2>
              <p className="text-sm text-muted-foreground" role="status">
                {completed} de {sections.length} secciones completas
              </p>
            </div>
            <ul className="mt-2 grid gap-x-4 sm:grid-cols-3">
              {sections.map(({ id, label, complete }) => {
                const StatusIcon = complete ? CheckCircle2 : Circle
                return (
                  <li key={id}>
                    <a
                      className="flex min-h-11 items-center gap-2 rounded-sm text-sm font-medium underline-offset-4 hover:underline"
                      href={`#${id}`}
                    >
                      <StatusIcon
                        className={complete ? "size-4 shrink-0 text-primary" : "size-4 shrink-0 text-muted-foreground"}
                        aria-hidden="true"
                      />
                      {label}
                      <span className="sr-only">{complete ? ", completa" : ", pendiente"}</span>
                    </a>
                  </li>
                )
              })}
            </ul>
          </nav>
          {recovered && (
            <p role="status" className="rounded-lg border p-3 text-sm">
              Recuperamos los cambios sin guardar de esta pestaña. Revisa y guarda
              el reporte.
            </p>
          )}
          <section className="card-uabc space-y-4 p-4 sm:p-5" aria-labelledby="asistencia">
            <h2 id="asistencia" tabIndex={-1} className="scroll-mt-28 font-display text-xl">
              Asistencia y contacto
            </h2>
            <p className="text-sm text-muted-foreground">
              Cuenta a cada persona en una sola categoría. Escribe cero cuando no
              hubo asistentes de ese grupo.
            </p>
            <label className="block text-sm font-medium">
              Correo de contacto *
              <Input type="email" {...form.register("email")} />
              <ReportFieldError form={form} name="email" />
            </label>
            <div className="grid gap-4 sm:grid-cols-3">
              {(
                [
                  ["teacherCount", "Docentes"],
                  ["studentCount", "Alumnos"],
                  ["communityCount", "Comunidad general"],
                ] as const
              ).map(([key, label]) => (
                <label className="block text-sm font-medium" key={key}>
                  {label} *
                  <Input
                    type="number"
                    min={0}
                    max={1000000}
                    step={1}
                    value={values[key] ?? ""}
                    onChange={(e) =>
                      form.setValue(
                        key,
                        e.target.value === "" ? null : Number(e.target.value),
                        { shouldDirty: true },
                      )
                    }
                  />
                  {form.formState.errors[key] && (
                    <span className="text-xs text-destructive">
                      {form.formState.errors[key]?.message}
                    </span>
                  )}
                </label>
              ))}
            </div>
            <p className="border-t pt-3 text-sm">
              Total registrado <strong className="ml-1 tabular-nums">{total}</strong>
            </p>
            {values.teacherCount === 0 &&
              values.studentCount === 0 &&
              values.communityCount === 0 && (
                <p className="text-sm text-muted-foreground">
                  Registraste cero asistentes. Si el evento sí tuvo participación,
                  revisa las cantidades antes de enviar.
                </p>
              )}
            {attendanceDiffers && (
              <p className="text-sm text-muted-foreground">
                Hay {attendance.responseCount} respuestas electrónicas. Comprueba las
                cantidades, ya que puede haber respuestas duplicadas o registros parciales.
              </p>
            )}
          </section>
          <ReportOrganizers form={form} />
          <ReportEvidence form={form} attendance={attendance} />
          <div className="no-print flex flex-col gap-3 rounded-xl border bg-surface-2 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 text-sm" aria-live="polite">
              <p className="font-medium">
                {dirty ? "Cambios sin guardar" : savedAt ? "Cambios guardados" : "Reporte en preparación"}
              </p>
              {!eventHasEnded ? (
                <p className="mt-1 text-muted-foreground">El envío se habilita cuando termine el evento.</p>
              ) : savedAt ? (
                <p className="mt-1 text-muted-foreground">
                  Último guardado {new Date(savedAt).toLocaleString("es-MX", { timeZone: "America/Tijuana" })}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              {onCancelCorrection && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (dirty) setPendingExit("correction")
                    else onCancelCorrection()
                  }}
                >
                  Cancelar corrección
                </Button>
              )}
              {!isCorrection && (
                <Button type="button" variant="outline" onClick={() => void submit("draft")}>
                  {busy ? "Guardando…" : "Guardar borrador"}
                </Button>
              )}
              <Button ref={reviewButton} type="submit" disabled={!eventHasEnded}>
                {isCorrection ? "Revisar correcciones" : "Revisar y enviar"}
                <ArrowRight aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
        {review && (
          <section className="card-uabc p-4 sm:p-6" aria-labelledby="report-review-title">
            <header className="border-b pb-4">
              <h2 id="report-review-title" ref={reviewHeading} tabIndex={-1} className="font-display text-2xl">
                {isCorrection ? "Revisa las correcciones" : "Revisa antes de enviar"}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Comprueba las cantidades, los nombres para las constancias y los enlaces de evidencia.
              </p>
            </header>
            <ReportContents values={review} electronicResponses={attendance.responseCount} />
            {error && (
              <p
                ref={errorSummary}
                tabIndex={-1}
                role="alert"
                className="mb-4 rounded-lg border border-destructive p-4 text-sm text-destructive"
              >
                {error}
              </p>
            )}
            <div className="no-print flex flex-wrap gap-2 border-t pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setReview(null)
                  setError("")
                  requestAnimationFrame(() => reviewButton.current?.focus())
                }}
              >
                Volver a editar
              </Button>
              <Button
                type="button"
                disabled={!eventHasEnded}
                onClick={() => void submit("submit")}
              >
                {busy ? "Enviando…" : isCorrection ? "Enviar correcciones" : "Confirmar y enviar"}
              </Button>
            </div>
          </section>
        )}
      </fieldset>
    </form>
  )
}
