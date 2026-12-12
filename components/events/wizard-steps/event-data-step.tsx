"use client"

import type React from "react"
import type { UseFormReturn } from "react-hook-form"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { ChevronDown, Info, TriangleAlert } from "lucide-react"
import type { CreateEventData } from "@/lib/types"
import {
  MIN_LEAD_BUSINESS_DAYS,
  earliestEventLocalDate,
} from "@/lib/business-days"
import {
  CODIGOS_EMAIL,
  EXTERNAL_USER_COSTS,
  EXTERNAL_USER_NOTE_STEPS,
  SEAES_CATEGORIES,
  type EventWizardValues,
} from "@/lib/event-form"

interface EventDataStepProps {
  form: UseFormReturn<EventWizardValues>
}

export function EventScheduleStep({ form }: EventDataStepProps) {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = form
  const hasCost = watch("hasCost")
  const modality = watch("modality")
  const isAuthorized = watch("isAuthorized")
  const startDate = watch("startDate")
  const firstDate = earliestEventLocalDate(new Date())
  const minStartDateStr = `${firstDate}T00:00`
  const formattedFirstDate = new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(firstDate + "T00:00:00Z"))
  const handleModalityChange = (value: string) => {
    setValue("modality", value as CreateEventData["modality"], { shouldDirty: true, shouldValidate: true })
    if (value === "En línea") setValue("venue", "", { shouldDirty: true, shouldValidate: true })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2 rounded-lg bg-surface-2 px-3 py-2.5 text-sm text-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <p id="event-date-help">
          Registra con {MIN_LEAD_BUSINESS_DAYS} días hábiles de anticipación (lunes a viernes).
          {" "}El evento puede iniciar a partir del <strong>{formattedFirstDate}</strong>.
        </p>
      </div>

      <Fieldset legend="Antes de registrar">
        <div className="sm:col-span-2">
          <p id="authorization-label" className="text-sm font-medium">
            ¿Dirección o subdirección ya autorizó este evento? *
          </p>
          <RadioGroup
            aria-labelledby="authorization-label"
            aria-required="true"
            aria-describedby={errors.isAuthorized ? "isAuthorized-error" : undefined}
            aria-invalid={!!errors.isAuthorized}
            value={isAuthorized || undefined}
            onValueChange={(value) => setValue("isAuthorized", value as EventWizardValues["isAuthorized"], {
              shouldDirty: true, shouldValidate: true,
            })}
            className="mt-1 flex flex-wrap gap-x-5"
          >
            <div className="flex items-center gap-2">
              <RadioGroupItem value="si" id="isAuthorized-si" />
              <Label htmlFor="isAuthorized-si" className="min-h-9 font-normal">Sí</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem value="no" id="isAuthorized-no" />
              <Label htmlFor="isAuthorized-no" className="min-h-9 font-normal">No</Label>
            </div>
          </RadioGroup>
          <FieldError name="isAuthorized" message={errors.isAuthorized?.message} />
        </div>

        <div className="sm:col-span-2">
          <div className="flex items-center gap-2">
            <Checkbox
              id="hasCost"
              checked={hasCost}
              onCheckedChange={(checked) => setValue("hasCost", !!checked, { shouldDirty: true, shouldValidate: true })}
              aria-invalid={!!errors.hasCost}
              aria-describedby={hasCost ? "cost-guidance" : undefined}
            />
            <Label htmlFor="hasCost" className="min-h-9 leading-snug">
              El evento cobra una cuota a quienes asisten
            </Label>
          </div>
          {hasCost && (
            <p id="cost-guidance" role="status" className="mt-1 flex items-start gap-2 text-sm text-[var(--state-pending)]">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>Los eventos con costo se gestionan con el responsable de educación continua. Contáctalo antes de continuar.</span>
            </p>
          )}
        </div>
      </Fieldset>

      <Fieldset legend="Horario de Tijuana">
        <div>
          <Label htmlFor="startDate">Fecha y hora de inicio *</Label>
          <Input
            id="startDate"
            required
            onFocus={(e) => {
              e.currentTarget.min =
                earliestEventLocalDate(new Date()) + "T00:00"
            }}
            type="datetime-local"
            min={minStartDateStr}
            {...register("startDate")}
            aria-invalid={!!errors.startDate}
            aria-describedby={errors.startDate ? "event-date-help startDate-error" : "event-date-help"}
            className="mt-1 min-w-0"
          />
          <FieldError name="startDate" message={errors.startDate?.message} />
        </div>

        <div>
          <Label htmlFor="endDate">Fecha y hora de fin *</Label>
          <Input
            id="endDate"
            required
            type="datetime-local"
            min={startDate || undefined}
            {...register("endDate")}
            aria-invalid={!!errors.endDate}
            aria-describedby={errors.endDate ? "endDate-error" : undefined}
            className="mt-1 min-w-0"
          />
          <FieldError name="endDate" message={errors.endDate?.message} />
        </div>

        <div>
          <Label htmlFor="modality">Modalidad *</Label>
          <Select value={modality} onValueChange={handleModalityChange}>
            <SelectTrigger id="modality" aria-invalid={!!errors.modality} aria-describedby={errors.modality ? "modality-error" : undefined} className="mt-1">
              <SelectValue placeholder="Selecciona una modalidad" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Presencial">Presencial</SelectItem>
              <SelectItem value="En línea">En línea</SelectItem>
              <SelectItem value="Mixta">Mixta</SelectItem>
            </SelectContent>
          </Select>
          <FieldError name="modality" message={errors.modality?.message} />
        </div>

        {modality !== "En línea" && (
          <div>
            <Label htmlFor="venue">Sede *</Label>
            <Input
              id="venue"
              required
              {...register("venue")}
              aria-invalid={!!errors.venue}
              aria-describedby={errors.venue ? "venue-error" : undefined}
              placeholder="Ej. Auditorio Principal FMP"
              className="mt-1"
            />
            <FieldError name="venue" message={errors.venue?.message} />
          </div>
        )}

        {(modality === "En línea" || modality === "Mixta") && (
          <div className="sm:col-span-2">
            <Label htmlFor="onlineInfo">Acceso en línea (opcional)</Label>
            <Textarea
              id="onlineInfo"
              {...register("onlineInfo")}
              placeholder="Plataforma, enlace e instrucciones de acceso"
              className="mt-1 min-h-16"
            />
          </div>
        )}
      </Fieldset>
    </div>
  )
}

export function EventDataStep({ form }: EventDataStepProps) {
  const {
    register,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = form

  const classification = watch("classification")
  const userType = watch("userType")
  const seaesCategories = watch("seaesCategories") ?? []

  const toggleSeaesCategory = (category: string, checked: boolean) => {
    const current = getValues("seaesCategories") ?? []
    setValue(
      "seaesCategories",
      checked ? [...current, category] : current.filter((c) => c !== category),
    )
  }

  return (
    <div className="space-y-6">
      <Fieldset legend="Identificación">
        <div className="sm:col-span-2">
          <Label htmlFor="name">Nombre de la actividad *</Label>
          <Input
            id="name"
            required
            {...register("name")}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "name-error" : undefined}
            placeholder="Ej. Conferencia de Neurociencias Aplicadas"
            className="mt-1"
          />
          <FieldError name="name" message={errors.name?.message} />
        </div>

        <div className="sm:col-span-2">
          <p id="user-type-label" className="text-sm font-medium">¿Cuál es tu vínculo con la UABC? *</p>
          <RadioGroup
            aria-labelledby="user-type-label"
            aria-required="true"
            aria-invalid={!!errors.userType}
            aria-describedby={errors.userType ? "userType-error" : undefined}
            value={userType || undefined}
            onValueChange={(v) =>
              setValue("userType", v as EventWizardValues["userType"], {
                shouldDirty: true, shouldValidate: true,
              })
            }
            className="mt-1 flex flex-wrap gap-x-5"
          >
            <div className="flex items-center gap-2">
              <RadioGroupItem value="interno" id="userType-interno" />
              <Label htmlFor="userType-interno" className="min-h-9 font-normal">
                Usuario interno
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem value="externo" id="userType-externo" />
              <Label htmlFor="userType-externo" className="min-h-9 font-normal">
                Usuario externo
              </Label>
            </div>
          </RadioGroup>
          <FieldError name="userType" message={errors.userType?.message} />

          {userType === "externo" && (
            <details className="group mt-2 rounded-lg bg-surface-2 px-3 py-2.5">
              <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-[var(--state-info)] [&::-webkit-details-marker]:hidden">
                <Info className="size-4 shrink-0" aria-hidden="true" />
                Costos y pasos para usuarios externos
                <ChevronDown className="ml-auto size-4 shrink-0 group-open:rotate-180" aria-hidden="true" />
              </summary>
              <ul className="mt-2.5 space-y-1.5">
                {EXTERNAL_USER_COSTS.map(({ space, cost }) => (
                  <li
                    key={space}
                    className="flex items-baseline justify-between gap-3 text-sm text-foreground/90"
                  >
                    <span>{space}</span>
                    <span className="font-data text-xs font-semibold">
                      {cost}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 border-t border-[var(--state-info-line)] pt-3 text-sm text-foreground/90">
                <p className="font-medium">
                  Si se autoriza el evento, revisa tu correo y la carpeta de spam.
                </p>
                <ol className="mt-1.5 list-decimal space-y-1 pl-5">
                  {EXTERNAL_USER_NOTE_STEPS.map((step) => (
                    <li key={step} className="text-pretty">
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            </details>
          )}
        </div>

        <div className="sm:col-span-2 sm:max-w-xs">
          <Label htmlFor="phone">Teléfono de contacto *</Label>
          <Input
            id="phone"
            required
            type="tel"
            autoComplete="tel"
            {...register("phone")}
            aria-invalid={!!errors.phone}
            aria-describedby={errors.phone ? "phone-error" : undefined}
            placeholder="664-123-4567"
            className="mt-1"
          />
          <FieldError name="phone" message={errors.phone?.message} />
        </div>
      </Fieldset>

      <Fieldset legend="Clasificación">
        <div>
          <Label htmlFor="program">Programa *</Label>
          <Select
            value={watch("program")}
            onValueChange={(v) => setValue("program", v as EventWizardValues["program"], { shouldDirty: true, shouldValidate: true })}
          >
            <SelectTrigger id="program" aria-invalid={!!errors.program} aria-describedby={errors.program ? "program-error" : undefined} className="mt-1">
              <SelectValue placeholder="Selecciona un programa" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Médico">Médico</SelectItem>
              <SelectItem value="Psicología">Psicología</SelectItem>
              <SelectItem value="Nutrición">Nutrición</SelectItem>
              <SelectItem value="Posgrado">Posgrado</SelectItem>
              <SelectItem value="Otro">Otro</SelectItem>
            </SelectContent>
          </Select>
          <FieldError name="program" message={errors.program?.message} />
        </div>

        <div>
          <Label htmlFor="type">Tipo *</Label>
          <Select
            value={watch("type")}
            onValueChange={(v) => setValue("type", v as EventWizardValues["type"], { shouldDirty: true, shouldValidate: true })}
          >
            <SelectTrigger id="type" aria-invalid={!!errors.type} aria-describedby={errors.type ? "type-error" : undefined} className="mt-1">
              <SelectValue placeholder="Selecciona un tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Académico">Académico</SelectItem>
              <SelectItem value="Cultural">Cultural</SelectItem>
              <SelectItem value="Deportivo">Deportivo</SelectItem>
              <SelectItem value="Salud">Salud</SelectItem>
            </SelectContent>
          </Select>
          <FieldError name="type" message={errors.type?.message} />
        </div>

        <div>
          <Label htmlFor="classification">Clasificación *</Label>
          <Select
            value={watch("classification")}
            onValueChange={(v) => setValue("classification", v as EventWizardValues["classification"], { shouldDirty: true, shouldValidate: true })}
          >
            <SelectTrigger id="classification" aria-invalid={!!errors.classification} aria-describedby={errors.classification ? "classification-error" : undefined} className="mt-1">
              <SelectValue placeholder="Selecciona una clasificación" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Conferencia">Conferencia</SelectItem>
              <SelectItem value="Seminario">Seminario</SelectItem>
              <SelectItem value="Taller">Taller</SelectItem>
              <SelectItem value="Otro">Otro</SelectItem>
            </SelectContent>
          </Select>
          <FieldError name="classification" message={errors.classification?.message} />
        </div>

        {classification === "Otro" && (
          <div>
            <Label htmlFor="classificationOther">Otra clasificación (opcional)</Label>
            <Input
              id="classificationOther"
              {...register("classificationOther")}
              placeholder="Especifica la clasificación"
              className="mt-1"
            />
          </div>
        )}

        <details className="group sm:col-span-2">
          <summary className="flex min-h-10 cursor-pointer list-none flex-wrap items-center gap-x-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
            Categorías SEAES
            <span className="font-normal text-muted-foreground">
              {seaesCategories.length ? `${seaesCategories.length} seleccionadas` : "(opcional)"}
            </span>
            <ChevronDown className="ml-auto size-4 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <p className="text-sm text-muted-foreground">Selecciona las categorías que correspondan al evento.</p>
          <div className="mt-2.5 grid gap-x-4 gap-y-2 sm:grid-cols-2">
            {SEAES_CATEGORIES.map((category) => {
              const id = `seaes-${category.replace(/\s+/g, "-").toLowerCase()}`
              return (
                <div key={category} className="flex items-start gap-2">
                  <Checkbox
                    id={id}
                    checked={seaesCategories.includes(category)}
                    onCheckedChange={(checked) =>
                      toggleSeaesCategory(category, !!checked)
                    }
                    className="mt-0.5"
                  />
                  <Label htmlFor={id} className="text-sm font-normal leading-5">
                    {category}
                  </Label>
                </div>
              )
            })}
          </div>
        </details>
      </Fieldset>

      <Fieldset legend="Organización">
        <div className="sm:col-span-2">
          <Label htmlFor="organizers">Organizadores *</Label>
          <p id="organizers-help" className="mt-1 text-sm text-muted-foreground">
            Escribe los nombres como deben aparecer en las constancias. Separa cada nombre con un punto y coma.
          </p>
          <Textarea
            id="organizers"
            required
            {...register("organizers")}
            aria-invalid={!!errors.organizers}
            aria-describedby={errors.organizers ? "organizers-help organizers-error" : "organizers-help"}
            placeholder="Nombre Apellido; Nombre Apellido"
            className="mt-1.5 min-h-16"
          />
          <FieldError name="organizers" message={errors.organizers?.message} />
        </div>

        <details className="group sm:col-span-2">
          <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
            Observaciones <span className="font-normal text-muted-foreground">(opcional)</span>
            <ChevronDown className="ml-auto size-4 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <Textarea
            aria-label="Observaciones"
            {...register("observations")}
            placeholder="Cualquier información adicional relevante para la revisión"
            className="min-h-16"
          />
        </details>
      </Fieldset>

      <p className="border-t border-border pt-3 text-sm text-muted-foreground">
        Para solicitar códigos 8 = 1, escribe a{" "}
        <a href={`mailto:${CODIGOS_EMAIL}`} className="break-all font-medium text-primary underline underline-offset-2">
          {CODIGOS_EMAIL}
        </a>.
      </p>
    </div>
  )
}

function Fieldset({
  legend,
  children,
}: {
  legend: string
  children: React.ReactNode
}) {
  return (
    <fieldset>
      <legend className="mb-3 w-full border-b border-border pb-1.5 text-sm font-semibold text-ink">
        {legend}
      </legend>
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-x-4">{children}</div>
    </fieldset>
  )
}

function FieldError({ name, message }: { name: string; message?: string }) {
  if (!message) return null
  return <p id={`${name}-error`} className="mt-1 text-sm text-destructive">{message}</p>
}
