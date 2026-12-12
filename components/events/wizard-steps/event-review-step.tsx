"use client"

import { useState, useEffect, type ReactNode } from "react"
import type { UseFormReturn } from "react-hook-form"
import { ChevronDown, Info, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getAuthUser, type AuthUser } from "@/lib/supabase-auth"
import type { EventWizardValues } from "@/lib/event-form"
import { SUBMISSION_NOTES, formatDateTime } from "@/lib/workflow"
import { tijuanaLocalToUTC } from "@/lib/timezone"
import { semesterOf } from "@/lib/semester"

interface EventReviewStepProps {
  form: UseFormReturn<EventWizardValues>
  onEditStep: (step: number) => void
  disabled: boolean
}

export function EventReviewStep({ form, onEditStep, disabled }: EventReviewStepProps) {
  const data = form.getValues()
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)

  useEffect(() => {
    let mounted = true
    getAuthUser().then((user) => {
      if (mounted) setAuthUser(user)
    })
    return () => {
      mounted = false
    }
  }, [])

  const semester = semesterOf(data.startDate)
  const online = data.modality !== "Presencial"

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-lg bg-surface-2 px-3 py-3 sm:px-4">
        <h3 className="break-words font-display text-lg font-semibold text-ink">{data.name}</h3>
        {semester && <p className="mt-1 text-sm text-muted-foreground">Ciclo {semester}</p>}
      </div>

      <ReviewSection title="Fecha y sede" disabled={disabled} onEdit={() => onEditStep(0)}>
        <dl className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
          <Field label="Inicio (Tijuana)">{formatDateTime(tijuanaLocalToUTC(data.startDate))}</Field>
          <Field label="Fin (Tijuana)">{formatDateTime(tijuanaLocalToUTC(data.endDate))}</Field>
          <Field label="Modalidad">{data.modality}</Field>
          {data.modality !== "En línea" && <Field label="Sede">{data.venue}</Field>}
          <Field label="Autorización de dirección o subdirección">
            {data.isAuthorized === "si" ? "Autorizado" : "Pendiente"}
          </Field>
        </dl>
        {online && data.onlineInfo && <LongText title="Acceso en línea" body={data.onlineInfo} />}
      </ReviewSection>

      <ReviewSection title="Datos del evento" disabled={disabled} onEdit={() => onEditStep(1)}>
        <dl className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
          <Field label="Programa">{data.program}</Field>
          <Field label="Tipo y clasificación">
            {data.type} · {data.classification}
            {data.classification === "Otro" && data.classificationOther && ` (${data.classificationOther})`}
          </Field>
          <Field label="Vínculo con UABC">{data.userType === "externo" ? "Usuario externo" : "Usuario interno"}</Field>
          <Field label="Teléfono">{data.phone}</Field>
          {authUser && <Field label="Responsable y correo">{authUser.name} · {authUser.email}</Field>}
          <Field label="Organizadores">{data.organizers}</Field>
          {data.seaesCategories.length > 0 && (
            <Field label="Categorías SEAES">{data.seaesCategories.join(", ")}</Field>
          )}
        </dl>
        {data.observations && <LongText title="Observaciones" body={data.observations} />}
      </ReviewSection>

      <ReviewSection title="Programa y ponentes" disabled={disabled} onEdit={() => onEditStep(2)}>
        <LongText title="Descripción del evento" body={data.programDetails} />
        <LongText title="Semblanza curricular de ponentes" body={data.speakerCvs} />
      </ReviewSection>

      <section className="rounded-lg bg-[var(--state-info-bg)] px-3 py-3 sm:px-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--state-info)]">
          <Info className="size-4 shrink-0" aria-hidden="true" />
          Después de enviar
        </h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground">
          {SUBMISSION_NOTES.slice(1, 3).map((note) => <li key={note}>{note}</li>)}
        </ul>
        <details className="group ml-5 mt-2">
          <summary className="flex min-h-8 w-fit cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-[var(--state-info)] [&::-webkit-details-marker]:hidden">
            Tras la aprobación
            <ChevronDown className="size-4 shrink-0 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-foreground">
            {SUBMISSION_NOTES.slice(3).map((note) => <li key={note}>{note}</li>)}
          </ul>
        </details>
      </section>
    </div>
  )
}

function ReviewSection({
  title,
  disabled,
  onEdit,
  children,
}: {
  title: string
  disabled: boolean
  onEdit: () => void
  children: ReactNode
}) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2 border-b border-border">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={onEdit} aria-label={`Editar ${title.toLocaleLowerCase("es-MX")}`}>
          <Pencil className="size-3.5" aria-hidden="true" />
          Editar
        </Button>
      </div>
      {children}
    </section>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-medium">{children}</dd>
    </div>
  )
}

function LongText({ title, body }: { title: string; body: string }) {
  const text = body.trim()
  return (
    <details className="group">
      <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 border-b border-border py-1.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" aria-hidden="true" />
      </summary>
      <p className="my-2 max-w-[68ch] whitespace-pre-wrap break-words text-sm leading-6">{text || "Sin información"}</p>
    </details>
  )
}
