"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CalendarPlus, Check, ClipboardList, Search } from "lucide-react"
import { ProtectedRoute } from "@/components/layout/protected-route"
import { AppShell } from "@/components/layout/app-shell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { EventCard } from "@/components/events/event-card"
import { getUserEvents } from "@/lib/supabase-database"
import { getAuthUser } from "@/lib/supabase-auth"
import { getEventProgress } from "@/lib/supabase-progress"
import { buildEventQueue } from "@/lib/event-queue"
import type { Event, EventStatus, EventProgress } from "@/lib/types"

type Filter = "todos" | EventStatus

const STATUS_OPTIONS: Array<{ value: Filter; label: string }> = [
  { value: "todos", label: "Todos los estados" },
  { value: "en_revision", label: "En revisión" },
  { value: "aprobado", label: "Aprobados" },
  { value: "rechazado", label: "Requieren cambios" },
]

export default function DashboardPage() {
  const [progress, setProgress] = useState<Record<string, EventProgress>>({})
  const [events, setEvents] = useState<Event[]>([])
  const [filter, setFilter] = useState<Filter>("todos")
  const [search, setSearch] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(false)
  const [reload, setReload] = useState(0)
  const router = useRouter()

  useEffect(() => {
    let active = true
    let loading = false
    const loadEvents = async (initial = false) => {
      if (loading) return
      loading = true
      if (initial) setIsLoading(true)
      try {
        const user = await getAuthUser()
        if (!active) return
        if (!user) {
          router.replace("/login")
          return
        }
        const upcoming = await getUserEvents(user.id)
        const summaries = upcoming.length
          ? await getEventProgress(upcoming.map((event) => event.id))
          : {}
        if (!active) return
        setEvents(upcoming)
        setProgress(summaries)
        setError(false)
      } catch {
        if (active) setError(true)
      } finally {
        loading = false
        if (active) setIsLoading(false)
      }
    }

    const refresh = () => void loadEvents()
    void loadEvents(true)
    window.addEventListener("focus", refresh)
    return () => {
      active = false
      window.removeEventListener("focus", refresh)
    }
  }, [router, reload])

  const queue = useMemo(() => buildEventQueue(events, progress, new Date()), [events, progress])
  const term = search.trim().toLocaleLowerCase("es-MX")
  const filtered = Boolean(term || filter !== "todos")
  const visible = filtered
    ? queue.all.filter(({ event }) =>
        (filter === "todos" || event.status === filter) &&
        [event.name, event.venue, event.program].some((value) => value?.toLocaleLowerCase("es-MX").includes(term)),
      )
    : queue.other
  const unavailable = events.some((event) => event.status === "aprobado" && progress[event.id]?.state !== "loaded")

  return (
    <ProtectedRoute>
      <AppShell showAdminToggle className="max-w-5xl">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4 sm:mb-9">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Mis eventos</h1>
            <p className="mt-1.5 max-w-md text-sm leading-6 text-muted-foreground">
              Registra una actividad y da seguimiento hasta entregar su reporte final.
            </p>
          </div>
          <Button asChild className="btn-primary min-h-11">
            <Link href="/events/new">
              <CalendarPlus className="size-4" aria-hidden="true" />
              Registrar evento
            </Link>
          </Button>
        </header>

        {isLoading && (
          <div role="status" className="space-y-3 rounded-xl border border-border bg-card p-5">
            <p className="text-sm text-muted-foreground">Cargando tus eventos…</p>
            <div aria-hidden="true" className="h-12 rounded-md bg-muted" />
            <div aria-hidden="true" className="h-12 rounded-md bg-muted" />
          </div>
        )}
        {!isLoading && error && (
          <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--state-rejected-line)] bg-[var(--state-rejected-bg)] p-4">
            <p className="text-sm text-foreground">
              {events.length ? "No pudimos actualizar la lista. Estos son los datos de la última consulta." : "No pudimos cargar tus eventos."}
            </p>
            <Button variant="outline" onClick={() => setReload((value) => value + 1)}>Reintentar</Button>
          </div>
        )}

        {!isLoading && !error && events.length === 0 && (
          <section className="rounded-xl border border-border bg-card px-5 py-8 sm:px-8" aria-labelledby="first-event">
            <ClipboardList className="mb-3 size-6 text-primary" aria-hidden="true" />
            <h2 id="first-event" className="font-display text-xl font-semibold text-ink">Registra tu primera actividad</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              Ten a mano las fechas, la sede o el acceso en línea y los datos del programa. Envía la solicitud con al menos cinco días hábiles de anticipación.
            </p>
          </section>
        )}

        {!isLoading && events.length > 0 && (
          <div className="space-y-6">
            <div className="grid w-full gap-2 sm:w-fit sm:grid-cols-[minmax(0,15rem)_auto]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar eventos"
                  aria-label="Buscar en todos los eventos"
                  className="h-11 bg-card pl-9"
                />
              </div>
              <select
                aria-label="Filtrar por estado"
                value={filter}
                onChange={(event) => setFilter(event.target.value as Filter)}
                className="min-h-11 rounded-md border border-input bg-card px-3 text-sm text-foreground"
              >
                {STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </div>
            {!filtered && (
              <section aria-labelledby="attention-heading">
                <h2 id="attention-heading" className="mb-3 font-display text-xl font-semibold text-ink">Requieren tu atención</h2>
                {queue.attention.length > 0 ? (
                  <ul className="divide-y divide-border rounded-xl border border-[var(--state-approved-line)] bg-card">
                    {queue.attention.map(({ event, step }) => (
                      <li key={event.id}><EventCard event={event} step={step} highlighted /></li>
                    ))}
                  </ul>
                ) : (
                  <p className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-4 text-sm text-muted-foreground">
                    {!unavailable && <Check className="size-4 text-primary" aria-hidden="true" />}
                    {unavailable ? "El seguimiento no está disponible." : "No tienes acciones pendientes."}
                  </p>
                )}
                {unavailable && queue.attention.length > 0 && (
                  <p className="mt-2 text-sm text-muted-foreground">El seguimiento de algunos eventos no está disponible.</p>
                )}
              </section>
            )}

            <section aria-labelledby="events-heading">
              <h2 id="events-heading" className="mb-3 font-display text-xl font-semibold text-ink">
                {filtered ? "Resultados" : queue.attention.length === 0 ? "Todos los eventos" : "Otros eventos"}
              </h2>

              <p className="sr-only" role="status">{visible.length} {visible.length === 1 ? "evento" : "eventos"} en la lista</p>
              {visible.length > 0 ? (
                <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                  {visible.map(({ event, step, rank }) => (
                    <li key={event.id}><EventCard event={event} step={step} highlighted={rank < 4} /></li>
                  ))}
                </ul>
              ) : (
                <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
                  <p>{filtered ? "No hay eventos que coincidan con estos filtros." : "Por ahora, todos tus eventos están en la lista de atención."}</p>
                  {filtered && <Button variant="link" className="mt-1 h-auto p-0" onClick={() => { setSearch(""); setFilter("todos") }}>Limpiar filtros</Button>}
                </div>
              )}
            </section>
          </div>
        )}
      </AppShell>
    </ProtectedRoute>
  )
}
