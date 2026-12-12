"use client"

import { useEffect, useRef, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Form } from "@/components/ui/form"
import { Check, ChevronLeft, ChevronRight } from "lucide-react"
import { useRouter } from "next/navigation"
import { EventDataStep, EventScheduleStep } from "./wizard-steps/event-data-step"
import { EventFilesStep } from "./wizard-steps/event-files-step"
import { EventReviewStep } from "./wizard-steps/event-review-step"
import type { CreateEventData } from "@/lib/types"
import {
  MIN_LEAD_BUSINESS_DAYS,
  meetsRegistrationLead,
} from "@/lib/business-days"
import {
  wizardValuesToCreateData,
  type EventWizardValues,
} from "@/lib/event-form"
import { tijuanaLocalToUTC } from "@/lib/timezone"
import { cn } from "@/lib/utils"

/**
 * Registration wizard shared by new events and corrections.
 * Collects an `EventWizardValues`, converts it to `CreateEventData` on submit
 * (dates normalized from Tijuana wall time to UTC) and hands it to `onSubmit`,
 * which decides whether that means creating or resubmitting.
 */

const eventSchema = z
  .object({
    name: z.string().min(1, "El nombre del evento es requerido"),
    responsible: z.string().optional(),
    email: z.string().optional(),
    phone: z.string().min(1, "El teléfono es requerido"),
    program: z.enum(["Médico", "Psicología", "Nutrición", "Posgrado", "Otro"]),
    type: z.enum(["Académico", "Cultural", "Deportivo", "Salud"]),
    classification: z.enum(["Conferencia", "Seminario", "Taller", "Otro"]),
    classificationOther: z.string().optional(),
    modality: z.enum(["Presencial", "En línea", "Mixta"]),
    venue: z.string(),
    startDate: z.string().min(1, "La fecha de inicio es requerida"),
    endDate: z.string().min(1, "La fecha de fin es requerida"),
    hasCost: z.boolean(),
    onlineInfo: z.string().optional(),
    organizers: z.string().min(1, "Los organizadores son requeridos"),
    observations: z.string().optional(),
    programDetails: z.string().min(1, "La descripción del evento es requerida"),
    speakerCvs: z
      .string()
      .min(1, "La semblanza curricular de ponentes es requerida"),
    // Preguntas de opción: "" significa "sin contestar" y no pasa la validación
    isAuthorized: z
      .enum(["", "si", "no"])
      .refine((v) => v !== "", "Indica si el evento ya fue autorizado"),
    userType: z
      .enum(["", "interno", "externo"])
      .refine(
        (v) => v !== "",
        "Indica si eres usuario interno o externo a UABC",
      ),
    seaesCategories: z.array(z.string()),
  })
  .refine(
    (data) =>
      !data.startDate ||
      !data.endDate ||
      data.endDate > data.startDate,
    {
      message: "La fecha y hora de fin debe ser posterior al inicio",
      path: ["endDate"],
    },
  )
  .refine(
    // La sede sólo se omite en eventos totalmente en línea
    (data) => data.modality === "En línea" || data.venue.trim() !== "",
    {
      message: "La sede es requerida para eventos presenciales y mixtos",
      path: ["venue"],
    },
  )
  .refine(
    (data) => {
      return !data.startDate || meetsRegistrationLead(data.startDate, new Date())
    },
    {
      message: `Elige una fecha con al menos ${MIN_LEAD_BUSINESS_DAYS} días hábiles de anticipación.`,
      path: ["startDate"],
    },
  )
  .refine((data) => !data.hasCost, {
    message: "Los eventos con costo se gestionan con el responsable de educación continua. Contáctalo antes de continuar.",
    path: ["hasCost"],
  })

const STEPS = [
  {
    title: "Fecha y sede",
    fields: ["isAuthorized", "hasCost", "startDate", "endDate", "modality", "venue"],
  },
  {
    title: "Datos del evento",
    fields: ["name", "userType", "phone", "program", "type", "classification", "organizers"],
  },
  { title: "Programa y ponentes", fields: ["programDetails", "speakerCvs"] },
  { title: "Revisión", fields: [] },
] satisfies { title: string; fields: (keyof EventWizardValues)[] }[]

const FIELD_SELECTORS: Partial<Record<keyof EventWizardValues, string>> = {
  hasCost: "#hasCost",
  isAuthorized: "#isAuthorized-si",
  userType: "#userType-interno",
  program: "#program",
  type: "#type",
  classification: "#classification",
  modality: "#modality",
}

interface EventWizardProps {
  onSubmit: (data: CreateEventData) => Promise<void>
  returnHref?: string
  /** Prefill for the edit/resubmit flow (see eventToWizardValues). */
  initialData?: Partial<EventWizardValues>
}

export function EventWizard({ onSubmit, initialData, returnHref = "/dashboard" }: EventWizardProps) {
  const [currentStep, setCurrentStep] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [editingReview, setEditingReview] = useState(false)
  const stepHeadingRef = useRef<HTMLHeadingElement>(null)
  const pendingFocus = useRef<string | null | undefined>(undefined)
  const router = useRouter()

  useEffect(() => {
    const selector = pendingFocus.current
    if (selector === undefined) return
    pendingFocus.current = undefined
    const field = selector ? document.querySelector<HTMLElement>(selector) : null
    const target = field ?? stepHeadingRef.current
    target?.focus()
  }, [currentStep])

  const form = useForm<EventWizardValues>({
    resolver: zodResolver(eventSchema),
    mode: "onTouched",
    shouldFocusError: false,
    defaultValues: {
      name: "",
      responsible: "",
      email: "",
      phone: "",
      program: "Médico",
      type: "Académico",
      classification: "Conferencia",
      modality: "Presencial",
      venue: "",
      startDate: "",
      endDate: "",
      hasCost: false,
      organizers: "",
      programDetails: "",
      speakerCvs: "",
      isAuthorized: "",
      userType: "",
      seaesCategories: [],
      ...initialData,
    },
  })

  const step = STEPS[currentStep]
  const isReview = currentStep === STEPS.length - 1
  const dirty = form.formState.isDirty

  useEffect(() => {
    if (!dirty || isSubmitting) return

    const onUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    const onNavigate = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null
      if (!(link instanceof HTMLAnchorElement) || event.defaultPrevented ||
        event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
        link.target === "_blank" || link.hasAttribute("download")) return
      const destination = new URL(link.href)
      if (destination.origin !== location.origin ||
        (destination.pathname === location.pathname && destination.search === location.search)) return
      if (window.confirm("Tienes cambios sin enviar. ¿Quieres salir del registro?")) return
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener("beforeunload", onUnload)
    document.addEventListener("click", onNavigate, true)
    return () => {
      window.removeEventListener("beforeunload", onUnload)
      document.removeEventListener("click", onNavigate, true)
    }
  }, [dirty, isSubmitting])

  const firstErrorSelector = (fields: (keyof EventWizardValues)[]) => {
    const field = fields.find((name) => form.getFieldState(name).error)
    return field ? FIELD_SELECTORS[field] ?? `[name="${field}"]` : null
  }

  const focusField = (selector: string | null) => {
    window.requestAnimationFrame(() => {
      const field = selector ? document.querySelector<HTMLElement>(selector) : null
      const target = field ?? stepHeadingRef.current
      target?.focus()
    })
  }

  const goToStep = (index: number, selector: string | null = null) => {
    if (index === currentStep) {
      focusField(selector)
      return
    }
    pendingFocus.current = selector
    setCurrentStep(index)
  }

  const handleContinue = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isSubmitting) return

    if (!isReview) {
      if (await form.trigger(step.fields)) {
        goToStep(editingReview ? STEPS.length - 1 : currentStep + 1)
        setEditingReview(false)
      } else {
        focusField(firstErrorSelector(step.fields))
      }
      return
    }

    setIsSubmitting(true)
    try {
      if (!(await form.trigger())) {
        const firstInvalidStep = STEPS.findIndex(({ fields }) => firstErrorSelector(fields))
        if (firstInvalidStep >= 0) {
          goToStep(firstInvalidStep, firstErrorSelector(STEPS[firstInvalidStep].fields))
        }
        return
      }

      const values = form.getValues()
      const data = wizardValuesToCreateData({
        ...values,
        startDate: tijuanaLocalToUTC(values.startDate),
        endDate: tijuanaLocalToUTC(values.endDate),
      })
      await onSubmit(data)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="overflow-clip rounded-xl border border-border bg-card">
      <nav aria-label="Pasos del registro" className="border-b border-border bg-surface-2/40">
        <ol className="grid grid-cols-4 px-3 sm:px-5">
          {STEPS.map(({ title }, index) => {
            const done = index < currentStep
            const active = index === currentStep
            return (
              <li
                key={title}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex min-w-0 flex-col items-center gap-1.5 border-b-2 px-1 py-3 text-center text-[0.6875rem] leading-tight sm:flex-row sm:justify-center sm:gap-2 sm:py-4 sm:text-sm",
                  active ? "border-primary font-semibold text-primary" : "border-transparent text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border border-border text-xs sm:size-6",
                    active && "border-primary bg-primary text-primary-foreground",
                    done && "border-[var(--state-approved-line)] bg-[var(--state-approved-bg)] text-[var(--state-approved)]",
                  )}
                  aria-hidden="true"
                >
                  {done ? <Check className="size-3" /> : index + 1}
                </span>
                <span>{title}</span>
                {done && <span className="sr-only">completado</span>}
              </li>
            )
          })}
        </ol>
      </nav>

      <Form {...form}>
        <form noValidate onSubmit={handleContinue}>
          <div className="px-4 py-5 sm:p-7">
            <h2
              ref={stepHeadingRef}
              tabIndex={-1}
              className="mb-4 scroll-mt-28 font-display text-xl font-semibold text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:mb-6"
            >
              {step.title}
            </h2>
            {currentStep === 0 && <EventScheduleStep form={form} />}
            {currentStep === 1 && <EventDataStep form={form} />}
            {currentStep === 2 && <EventFilesStep form={form} />}
            {isReview && (
              <EventReviewStep
                form={form}
                disabled={isSubmitting}
                onEditStep={(index) => {
                  setEditingReview(true)
                  goToStep(index)
                }}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-2/40 px-4 py-3 sm:px-7">
            {currentStep === 0 ? (
              <Button
                type="button"
                variant="ghost"
                disabled={isSubmitting}
                onClick={() => {
                  if (!dirty || window.confirm("Tienes cambios sin enviar. ¿Quieres salir del registro?")) {
                    router.push(returnHref)
                  }
                }}
              >
                Salir
              </Button>
            ) : (
              <Button type="button" variant="ghost" disabled={isSubmitting} onClick={() => {
                setEditingReview(false)
                goToStep(currentStep - 1)
              }}>
                <ChevronLeft className="size-4" aria-hidden="true" />
                Atrás
              </Button>
            )}

            <Button type="submit" disabled={isSubmitting} className="btn-primary">
              {isReview
                ? isSubmitting ? "Enviando…" : initialData ? "Reenviar a revisión" : "Enviar a revisión"
                : editingReview ? "Volver a revisión" : "Continuar"}
              {!isReview && <ChevronRight className="size-4" aria-hidden="true" />}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  )
}
