"use client"
import { useRef, useState } from "react"
import Link from "next/link"
import { CheckCircle2, ChevronDown, Circle, Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { buildEventChecklist } from "@/lib/event-progress"
import { saveEventPreparation } from "@/lib/supabase-progress"
import { hasEventEnded, WORKFLOW_LINKS } from "@/lib/workflow"
import type { Event, EventProgress, PreparationValues } from "@/lib/types"
export function EventChecklist({
  event,
  progress,
  canEdit,
  onChange,
  onSaved,
}: {
  event: Event
  progress: EventProgress
  canEdit: boolean
  onChange: () => void | Promise<void>
  onSaved: (values: PreparationValues) => void
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false)
  const now = new Date()
  const steps = buildEventChecklist(event, progress, now)
  const ended = hasEventEnded(event, now)
  const completed = steps.filter((step) => step.state === "done").length
  const applicable = steps.filter((step) => step.state !== "skipped").length
  const saving = useRef(false)

  const update = async (key: keyof PreparationValues, value: boolean) => {
    if (progress.state !== "loaded" || saving.current) return
    saving.current = true
    setBusy(true)
    setError("")
    setSaved(false)
    try {
      const preparation = await saveEventPreparation(event.id, {
        ...progress.preparation,
        [key]: value,
      })
      onSaved(preparation)
      setSaved(true)
    } catch {
      setError("No se pudo guardar la confirmación. Intenta de nuevo.")
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  return (
    <section id="seguimiento" tabIndex={-1} className="card-uabc no-print scroll-mt-24">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-4 sm:px-5">
        <h2 className="font-display text-lg font-semibold">Seguimiento del evento</h2>
        <p className="text-sm tabular-nums text-muted-foreground">
          {completed} de {applicable} pasos completados
        </p>
      </div>
      <ol className="divide-y border-t">
        {steps.map((step) => (
          <li key={step.id}>
            <details className="group" open={step.state === "active" || step.state === "unverified"}>
              <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5 [&::-webkit-details-marker]:hidden">
                {step.state === "done" ? (
                  <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
                ) : step.state === "unverified" ? (
                  <Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                ) : (
                  <Circle className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                )}
                <span className="min-w-0 flex-1">{step.title}</span>
                {step.state === "done" && (
                  <span className="max-w-28 text-right text-xs font-normal text-muted-foreground">
                    {step.source === "organizer"
                      ? "Confirmado por ti"
                      : step.source === "alternative"
                        ? "Lista alternativa presentada"
                        : step.source === "evidence"
                          ? "Evidencia presentada"
                          : "Verificado"}
                  </span>
                )}
                <ChevronDown className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="space-y-3 px-4 pb-4 pl-10 sm:px-5 sm:pl-11">
                <p className="text-sm leading-6 text-muted-foreground">
                  {step.detail}
                </p>
                {step.href && (step.id === "attendance" || step.id === "report") && (
                  <Link href={step.href} className="inline-block text-sm font-medium text-primary underline underline-offset-4">
                    {step.id === "attendance"
                      ? "Ver opciones de asistencia"
                      : step.state === "done"
                        ? "Consultar reporte"
                        : "Abrir reporte final"}
                  </Link>
                )}
                {step.id === "preparation" && event.status === "aprobado" && !ended && (
                  <>
                    <div className="flex flex-wrap gap-4 text-sm">
                      {event.modality !== "En línea" && (
                        <a
                          href={WORKFLOW_LINKS.reservarEspacio}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary underline"
                        >
                          Reservar espacio
                        </a>
                      )}
                      <a
                        href={WORKFLOW_LINKS.plantillaDifusion}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline"
                      >
                        Plantilla de difusión
                      </a>
                    </div>
                    {canEdit && progress.state === "loaded" && (
                      <div className="space-y-2">
                        {(
                          [
                            ["reservationDone", "Ya reservé el espacio"],
                            ["diffusionDone", "Ya preparé la difusión"],
                          ] as const
                        )
                          .filter(
                            ([k]) =>
                              k !== "reservationDone" ||
                              event.modality !== "En línea",
                          )
                          .map(([key, label]) => (
                            <label
                              key={key}
                              className="flex min-h-9 items-center gap-2 text-sm"
                            >
                              <input
                                type="checkbox"
                                className="size-4 shrink-0 accent-primary"
                                disabled={busy}
                                checked={progress.preparation[key]}
                                onChange={(e) =>
                                  void update(key, e.target.checked)
                                }
                              />
                              {label}
                            </label>
                          ))}
                      </div>
                    )}
                  </>
                )}
                {step.id === "attendance" &&
                  canEdit &&
                  !ended &&
                  event.status === "aprobado" &&
                  progress.state === "loaded" && (
                    <label className="flex min-h-9 items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="size-4 shrink-0 accent-primary"
                        disabled={busy}
                        checked={progress.preparation.qrShared}
                        onChange={(e) =>
                          void update("qrShared", e.target.checked)
                        }
                      />
                      Ya compartí el registro con los participantes
                    </label>
                  )}
              </div>
            </details>
          </li>
        ))}
      </ol>
      {progress.state === "unavailable" && (
        <div className="space-y-2 border-t p-4 sm:px-5">
          <p role="alert" className="text-sm">
            No pudimos consultar el seguimiento.
          </p>
          <Button size="sm" variant="outline" onClick={onChange}>
            Reintentar
          </Button>
        </div>
      )}
      {saved && (
        <p className="px-5 pb-4 text-sm text-primary" role="status">
          Confirmación guardada.
        </p>
      )}
      {error && (
        <p className="p-5 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
