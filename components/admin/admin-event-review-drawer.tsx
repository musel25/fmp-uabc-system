"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { StatusBadge } from "@/components/ui/status-badge"
import { ArrowDown, Check, ExternalLink, X } from "lucide-react"
import { formatDateTime } from "@/lib/workflow"
import { semesterOf } from "@/lib/semester"
import type { Event } from "@/lib/types"

interface AdminEventReviewDrawerProps {
  event: Event | null
  isOpen: boolean
  onClose: () => void
  onCloseAutoFocus: () => void
  onReview: (
    eventId: string,
    action: "approve" | "reject",
    comments?: string,
    rejectionReason?: string,
  ) => Promise<void>
}

export function AdminEventReviewDrawer({
  event,
  isOpen,
  onClose,
  onCloseAutoFocus,
  onReview,
}: AdminEventReviewDrawerProps) {
  const [comments, setComments] = useState("")
  const [rejectionReason, setRejectionReason] = useState("")
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submittingAction, setSubmittingAction] = useState<"approve" | "reject" | null>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const resolutionHeadingRef = useRef<HTMLHeadingElement>(null)
  const rejectionReasonRef = useRef<HTMLTextAreaElement>(null)
  const isSubmitting = submittingAction !== null

  // Cada evento se revisa en limpio: los comentarios del anterior no se heredan.
  useEffect(() => {
    setComments("")
    setRejectionReason("")
    setReasonError(null)
    setSubmitError(null)
  }, [event?.id])

  if (!event) return null

  const handleReview = async (action: "approve" | "reject") => {
    if (action === "reject" && !rejectionReason.trim()) {
      setReasonError("Escribe qué debe corregir la persona organizadora.")
      rejectionReasonRef.current?.focus()
      return
    }

    setReasonError(null)
    setSubmitError(null)
    setSubmittingAction(action)
    try {
      await onReview(
        event.id,
        action,
        comments.trim() || undefined,
        rejectionReason.trim() || undefined,
      )
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "No se pudo guardar la revisión. Inténtalo de nuevo.",
      )
    } finally {
      setSubmittingAction(null)
    }
  }

  const semester = semesterOf(event.startDate)
  const pending = event.status === "en_revision"

  return (
    <Sheet open={isOpen} onOpenChange={(open) => { if (!open && !isSubmitting) onClose() }}>
      <SheetContent
        className="flex h-dvh w-full flex-col gap-0 overflow-y-auto overscroll-contain p-0 sm:max-w-2xl max-sm:border-l-0 max-sm:[&>button]:right-2 max-sm:[&>button]:top-2 max-sm:[&>button]:grid max-sm:[&>button]:size-11 max-sm:[&>button]:place-items-center"
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          titleRef.current?.focus({ preventScroll: true })
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          onCloseAutoFocus()
        }}
      >
        <SheetHeader className="shrink-0 space-y-3 border-b border-border p-4 text-left sm:p-5">
          <div className="flex flex-col items-start gap-2 pr-10 sm:flex-row sm:justify-between sm:gap-3 sm:pr-7">
            <div className="min-w-0">
              <SheetTitle ref={titleRef} tabIndex={-1} className="font-display text-lg [overflow-wrap:anywhere]">
                {event.name}
              </SheetTitle>
              <SheetDescription className="[overflow-wrap:anywhere]">
                Solicitud de{" "}
                {event.responsible || "responsable no especificado"}
                {semester && ` · ciclo ${semester}`}
              </SheetDescription>
            </div>
            <StatusBadge status={event.status} className="shrink-0" />
          </div>
          <div className="flex flex-wrap items-center gap-1 sm:gap-2">
            <Button asChild variant="outline" size="sm" className="h-11 sm:h-8">
              <Link href={`/events/${event.id}`} target="_blank">
                Abrir ficha completa
                <ExternalLink className="size-3" aria-hidden="true" />
              </Link>
            </Button>
            {pending && (
              <Button
                variant="ghost"
                size="sm"
                className="h-11 sm:hidden"
                onClick={() => {
                  const heading = resolutionHeadingRef.current
                  heading?.focus({ preventScroll: true })
                  heading?.scrollIntoView({ block: "start" })
                }}
              >
                Ir a la resolución
                <ArrowDown className="size-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        </SheetHeader>

        <div className="shrink-0 p-4 sm:min-h-36 sm:flex-1 sm:overflow-y-auto sm:p-5">
          {event.status === "aprobado" && (
            <Link
              className="mb-4 inline-flex min-h-11 items-center text-primary underline underline-offset-4 sm:min-h-8"
              href={`/events/${event.id}/report`}
            >
              Consultar reporte final
            </Link>
          )}
          <Section title="Datos del evento">
            <Field label="Inicio">
              <span className="font-data text-xs">
                {formatDateTime(event.startDate)}
              </span>
            </Field>
            <Field label="Fin">
              <span className="font-data text-xs">
                {formatDateTime(event.endDate)}
              </span>
            </Field>
            <Field label="Modalidad">{event.modality}</Field>
            <Field label="Sede">{event.venue || "No aplica"}</Field>
            <Field label="Programa">{event.program}</Field>
            <Field label="Tipo">{event.type}</Field>
            <Field label="Clasificación">
              {event.classification === "Otro" && event.classificationOther
                ? `Otro — ${event.classificationOther}`
                : event.classification}
            </Field>
            <Field label="Costo">
              {event.hasCost
                ? "Con costo — requiere educación continua"
                : "Sin costo"}
            </Field>
            <Field label="Autorización">
              {event.isAuthorized === null
                ? "Sin registrar"
                : event.isAuthorized
                  ? "Autorizado por dirección o subdirección"
                  : "Aún sin autorización"}
            </Field>
            <Field label="Usuario UABC">
              {event.userType === null
                ? "Sin registrar"
                : event.userType === "externo"
                  ? "Externo"
                  : "Interno"}
            </Field>
            <Field label="Categorías SEAES">
              {event.seaesCategories.length > 0
                ? event.seaesCategories.join("; ")
                : "—"}
            </Field>
          </Section>

          <Section title="Contacto">
            <Field label="Correo">
              <span className="font-data text-xs break-all">
                {event.email || "—"}
              </span>
            </Field>
            <Field label="Teléfono">
              <span className="font-data text-xs">{event.phone || "—"}</span>
            </Field>
          </Section>

          {(event.modality === "En línea" || event.modality === "Mixta") &&
            event.onlineInfo && (
              <LongText title="Acceso en línea" body={event.onlineInfo} />
            )}

          <LongText
            title="Descripción del evento"
            body={event.programDetails}
          />
          <LongText
            title="Semblanza curricular de ponentes"
            body={event.speakerCvs}
          />
          <LongText title="Organizadores" body={event.organizers} />
          {event.observations && (
            <LongText title="Observaciones" body={event.observations} />
          )}

          {event.adminComments && (
            <LongText
              title="Comentarios anteriores"
              body={event.adminComments}
            />
          )}
          {event.rejectionReason && (
            <LongText
              title="Motivo de rechazo registrado"
              body={event.rejectionReason}
            />
          )}
        </div>

        {pending && (
          <div className="shrink-0 border-t border-border bg-surface-2/60 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5">
            <h3 ref={resolutionHeadingRef} tabIndex={-1} className="font-display scroll-mt-4 text-sm font-semibold text-ink">
              Resolver la solicitud
            </h3>

            <div className="mt-3 space-y-3">
              <div>
                <Label htmlFor="comments" className="text-xs">
                  Comentarios para la persona organizadora (opcional)
                </Label>
                <Textarea
                  id="comments"
                  placeholder="Indicaciones o recordatorios que acompañan la resolución"
                  value={comments}
                  disabled={isSubmitting}
                  onChange={(e) => setComments(e.target.value)}
                  className="mt-1 scroll-m-4 bg-card"
                  rows={2}
                />
              </div>

              <div>
                <Label htmlFor="rejectionReason" className="text-xs">
                  Motivo del rechazo
                </Label>
                <Textarea
                  id="rejectionReason"
                  ref={rejectionReasonRef}
                  placeholder="Qué debe corregir para volver a enviarlo"
                  value={rejectionReason}
                  disabled={isSubmitting}
                  onChange={(e) => {
                    setRejectionReason(e.target.value)
                    if (reasonError) setReasonError(null)
                  }}
                  aria-invalid={reasonError ? true : undefined}
                  aria-describedby="rejectionReason-error"
                  className="mt-1 scroll-m-4 bg-card"
                  rows={2}
                />
                <p
                  id="rejectionReason-error"
                  role={reasonError ? "alert" : undefined}
                  aria-live="polite"
                  className={`mt-1 text-xs ${reasonError ? "text-destructive" : "text-muted-foreground"}`}
                >
                  {reasonError ?? "Se requiere sólo para rechazar."}
                </p>
              </div>
            </div>

            {submitError && (
              <p className="mt-3 text-sm text-destructive" role="alert" aria-live="assertive">
                {submitError}
              </p>
            )}

            <div className="mt-4 flex gap-2">
              <Button
                onClick={() => handleReview("approve")}
                disabled={isSubmitting}
                className="btn-primary h-11 flex-1 sm:h-9"
              >
                <Check className="mr-2 h-4 w-4" aria-hidden="true" />
                {submittingAction === "approve" ? "Guardando…" : "Aprobar"}
              </Button>
              <Button
                onClick={() => handleReview("reject")}
                disabled={isSubmitting}
                variant="destructive"
                className="h-11 flex-1 sm:h-9"
              >
                <X className="mr-2 h-4 w-4" aria-hidden="true" />
                {submittingAction === "reject" ? "Guardando…" : "Rechazar"}
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

function Section({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="mb-5">
      <h3 className="eyebrow mb-1">{title}</h3>
      <dl>{children}</dl>
    </section>
  )
}

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="field-row">
      <dt className="shrink-0 text-sm font-medium text-muted-foreground sm:w-36">
        {label}
      </dt>
      <dd className="field-value min-w-0 [overflow-wrap:anywhere]">{children}</dd>
    </div>
  )
}

function LongText({ title, body }: { title: string; body?: string }) {
  const text = body?.trim()
  return (
    <section className="mb-5">
      <h3 className="eyebrow mb-1.5">{title}</h3>
      <div className="rounded-md border border-border bg-surface-2/40 p-3.5">
        {text ? (
          <p className="max-w-[68ch] whitespace-pre-wrap text-sm leading-6 text-pretty text-foreground [overflow-wrap:anywhere]">
            {text}
          </p>
        ) : (
          <p className="text-sm italic text-muted-foreground">
            Sin información.
          </p>
        )}
      </div>
    </section>
  )
}
