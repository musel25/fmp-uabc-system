"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { ProtectedRoute } from "@/components/layout/protected-route"
import { AppShell } from "@/components/layout/app-shell"
import { PageHeader } from "@/components/layout/page-header"
import { EventWizard } from "@/components/events/event-wizard"
import { getEventById, resubmitEvent } from "@/lib/supabase-database"
import { getAuthUser } from "@/lib/supabase-auth"
import { useToast } from "@/hooks/use-toast"
import { eventToWizardValues } from "@/lib/event-form"
import type { Event, CreateEventData } from "@/lib/types"

export default function EditEventPage() {
  const params = useParams()
  const router = useRouter()
  const { toast } = useToast()
  const [event, setEvent] = useState<Event | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    const loadEvent = async () => {
      try {
        setIsLoading(true)
        const eventId = params.id as string

        const user = await getAuthUser()
        if (!user) {
          router.push("/login")
          return
        }

        const found = await getEventById(eventId)
        if (!mounted) return

        if (!found) {
          toast({
            title: "Ese evento no existe",
            description: "Es posible que se haya eliminado o que el enlace esté mal.",
            variant: "destructive",
          })
          router.push("/dashboard")
          return
        }

        if (found.userId !== user.id) {
          toast({
            title: "No puedes editar este evento",
            description: "Sólo la persona que lo registró puede modificarlo.",
            variant: "destructive",
          })
          router.push("/dashboard")
          return
        }

        if (found.status !== "rechazado") {
          toast({
            title: "Este evento no se puede editar",
            description: "Sólo se editan los eventos que la coordinación devolvió con cambios.",
            variant: "destructive",
          })
          router.push(`/events/${eventId}`)
          return
        }

        setEvent(found)
      } catch (error) {
        console.error("Load event error:", error)
        if (!mounted) return
        toast({
          title: "No se pudo cargar el evento",
          description: "Revisa tu conexión y vuelve a intentarlo.",
          variant: "destructive",
        })
        router.push("/dashboard")
      } finally {
        if (mounted) setIsLoading(false)
      }
    }

    loadEvent()
    return () => {
      mounted = false
    }
  }, [params.id, router, toast])

  const handleUpdateEvent = async (data: CreateEventData) => {
    if (!event) return

    try {
      await resubmitEvent(event.id, data)

      toast({
        title: "Evento enviado a revisión",
        description: "La coordinación revisará los cambios y responderá por correo.",
      })

      router.push(`/events/${event.id}`)
    } catch {
      toast({
        title: "No se pudieron guardar los cambios",
        description: "Revisa los datos y vuelve a intentarlo.",
        variant: "destructive",
      })
    }
  }

  if (isLoading) {
    return (
      <ProtectedRoute>
        <AppShell width="narrow">
          <div className="animate-pulse space-y-6">
            <div className="h-9 w-1/3 rounded bg-muted" />
            <div className="h-24 rounded bg-muted" />
            <div className="h-72 rounded bg-muted" />
          </div>
        </AppShell>
      </ProtectedRoute>
    )
  }

  if (!event) return null

  return (
    <ProtectedRoute>
      <AppShell width="narrow">
        <PageHeader
          title="Corregir evento"
          description="Actualiza los datos y vuelve a enviar el evento a la coordinación."
        />

        {(event.rejectionReason || event.adminComments) && (
          <section className="mb-4 rounded-lg border border-[var(--state-pending-line)] bg-[var(--state-pending-bg)] px-4 py-3">
            <h2 className="text-sm font-semibold text-[var(--state-pending)]">Cambios solicitados por la coordinación</h2>
            {event.rejectionReason && (
              <p className="mt-1 max-w-[70ch] whitespace-pre-wrap break-words text-sm text-foreground">{event.rejectionReason}</p>
            )}
            {event.adminComments && event.adminComments !== event.rejectionReason && (
              <p className="mt-2 max-w-[70ch] whitespace-pre-wrap break-words text-sm text-foreground">{event.adminComments}</p>
            )}
          </section>
        )}

        <EventWizard
          onSubmit={handleUpdateEvent}
          initialData={eventToWizardValues(event)}
          returnHref={`/events/${event.id}`}
        />
      </AppShell>
    </ProtectedRoute>
  )
}
