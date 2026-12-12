"use client"

import { FormField, FormItem, FormLabel, FormControl, FormMessage, FormDescription } from "@/components/ui/form"
import { Textarea } from "@/components/ui/textarea"
import type { UseFormReturn } from "react-hook-form"
import type { EventWizardValues } from "@/lib/event-form"
import { MAX_WORDS_LONG_FIELD } from "@/lib/workflow"
import { cn } from "@/lib/utils"

interface EventFilesStepProps {
  form: UseFormReturn<EventWizardValues>
}

const TEXT_FIELDS = [
  {
    name: "programDetails",
    label: "Descripción del evento",
    description: "Incluye los horarios, temas, ponentes y dinámica de las sesiones.",
  },
  {
    name: "speakerCvs",
    label: "Semblanza curricular de ponentes",
    description: "Incluye el nombre, grado, adscripción y experiencia relevante de cada ponente.",
  },
] as const

export function EventFilesStep({ form }: EventFilesStepProps) {
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        La coordinación revisará ambos textos. Procura que cada uno tenga hasta {MAX_WORDS_LONG_FIELD} palabras.
      </p>

      {TEXT_FIELDS.map(({ name, label, description }) => (
        <FormField
          key={name}
          control={form.control}
          name={name}
          render={({ field }) => {
            const text = field.value.trim()
            const words = text ? text.split(/\s+/).length : 0
            const over = words > MAX_WORDS_LONG_FIELD

            return (
              <FormItem className="gap-1.5">
                <FormLabel>{label} *</FormLabel>
                <FormDescription>{description}</FormDescription>
                <FormControl>
                  <Textarea required className="min-h-28 resize-y leading-6 sm:min-h-36" {...field} />
                </FormControl>
                <p className={cn("text-right text-xs tabular-nums", over ? "font-medium text-[var(--state-pending)]" : "text-muted-foreground")}>
                  {words} / {MAX_WORDS_LONG_FIELD} palabras
                  {over && " · supera la extensión indicada"}
                </p>
                <FormMessage />
              </FormItem>
            )
          }}
        />
      ))}
    </div>
  )
}
