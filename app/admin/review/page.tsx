"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import Link from "next/link"
import { ProtectedRoute } from "@/components/layout/protected-route"
import { AppShell } from "@/components/layout/app-shell"
import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { StatusBadge } from "@/components/ui/status-badge"
import { AdminEventReviewDrawer } from "@/components/admin/admin-event-review-drawer"
import {
  ArrowRight,
  BarChart3,
  Download,
  Eye,
  Inbox,
  Loader2,
  RotateCcw,
  Search,
  TriangleAlert,
} from "lucide-react"
import { getEventsForReview, getAllEventsComplete, approveEvent, rejectEvent } from "@/lib/supabase-admin"
import { useToast } from "@/hooks/use-toast"
import { formatDateRange } from "@/lib/workflow"
import { tijuanaDate } from "@/lib/business-days"
import { createCsv, downloadCsv } from "@/lib/csv"
import { semesterOf } from "@/lib/semester"
import type { Event } from "@/lib/types"

const ALL = "all"

const EMPTY_FILTERS = {
  program: ALL,
  status: "en_revision",
  startDate: "",
  endDate: "",
  search: "",
}

export default function AdminReviewPage() {
  const [events, setEvents] = useState<Event[]>([])
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [loadedStatus, setLoadedStatus] = useState<string | null>(null)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const reviewTriggerRef = useRef<HTMLButtonElement>(null)
  const resultsHeadingRef = useRef<HTMLHeadingElement>(null)
  const { toast } = useToast()

  useEffect(() => {
    let mounted = true

    const loadEvents = async () => {
      try {
        setIsLoading(true)
        setError(null)

        const data =
          filters.status === "en_revision"
            ? await getEventsForReview()
            : await getAllEventsComplete({
                status: filters.status === ALL ? undefined : filters.status,
              })

        if (mounted) {
          setEvents(data)
          setLoadedStatus(filters.status)
        }
      } catch (err) {
        console.error("Load events error:", err)
        if (!mounted) return
        setError("No se pudieron cargar los eventos.")
        toast({
          title: "No se pudieron cargar los eventos",
          description: "Revisa tu conexión y vuelve a intentarlo.",
          variant: "destructive",
        })
      } finally {
        if (mounted) setIsLoading(false)
      }
    }

    loadEvents()
    return () => {
      mounted = false
    }
  }, [filters.status, toast])

  const filteredEvents = useMemo(() => {
    let list = events

    if (filters.program !== ALL) list = list.filter((e) => e.program === filters.program)
    if (filters.status !== ALL) list = list.filter((e) => e.status === filters.status)
    if (filters.startDate)
      list = list.filter((e) => tijuanaDate(new Date(e.startDate)) >= filters.startDate)
    if (filters.endDate)
      list = list.filter((e) => tijuanaDate(new Date(e.startDate)) <= filters.endDate)

    const term = filters.search.trim().toLowerCase()
    if (term) {
      list = list.filter(
        (e) =>
          e.name.toLowerCase().includes(term) ||
          e.responsible?.toLowerCase().includes(term) ||
          e.email?.toLowerCase().includes(term),
      )
    }

    return [...list].sort(
      (a, b) =>
        Number(b.status === "en_revision") - Number(a.status === "en_revision") ||
        new Date(a.startDate).getTime() - new Date(b.startDate).getTime(),
    )
  }, [events, filters])

  const pendingCount = useMemo(
    () => events.filter((e) => e.status === "en_revision").length,
    [events],
  )

  const loadingView = isLoading || (!error && loadedStatus !== filters.status)
  const firstEvent = filteredEvents[0]
  const nextEvent = !loadingView && !error && firstEvent?.status === "en_revision" ? firstEvent : undefined

  const openReview = (event: Event, trigger: HTMLButtonElement) => {
    reviewTriggerRef.current = trigger
    setSelectedEvent(event)
    setIsDrawerOpen(true)
  }

  const restoreReviewFocus = () => {
    const trigger = reviewTriggerRef.current
    const target = trigger?.getClientRects().length ? trigger : resultsHeadingRef.current
    target?.focus()
  }

  const handleEventReview = async (
    eventId: string,
    action: "approve" | "reject",
    comments?: string,
    rejectionReason?: string,
  ) => {
    try {
      let updated: Event

      if (action === "approve") {
        updated = await approveEvent(eventId, comments)
      } else {
        if (!rejectionReason?.trim()) {
          toast({
            title: "Falta el motivo del rechazo",
            description: "Escribe qué debe corregir la persona organizadora.",
            variant: "destructive",
          })
          return
        }
        updated = await rejectEvent(eventId, rejectionReason, comments)
      }

      setEvents((prev) => prev.map((e) => (e.id === eventId ? updated : e)))
      toast({
        title: action === "approve" ? "Evento aprobado" : "Evento rechazado",
        description: `"${updated.name}" quedó como ${action === "approve" ? "aprobado" : "rechazado"}.`,
      })

      setIsDrawerOpen(false)
      setSelectedEvent(null)
    } catch (err) {
      console.error("Event review error:", err)
      toast({
        title: "No se pudo guardar la revisión",
        description: "Vuelve a intentarlo en un momento.",
        variant: "destructive",
      })
      throw err
    }
  }

  const exportToCSV = async () => {
    try {
      const all = await getAllEventsComplete()
      const header = [
        "ID",
        "Nombre del evento",
        "Ciclo escolar",
        "Responsable",
        "Correo",
        "Teléfono",
        "Programa",
        "Tipo",
        "Clasificación",
        "Modalidad",
        "Sede",
        "Fecha inicio",
        "Fecha fin",
        "Tiene costo",
        "Organizadores",
        "Observaciones",
        "Estado",
        "Comentarios de la coordinación",
        "Motivo de rechazo",
        "Creado",
        "Actualizado",
      ]

      const rows = all.map((e) => [
        e.id,
        e.name,
        semesterOf(e.startDate) ?? "",
        e.responsible ?? "",
        e.email ?? "",
        e.phone,
        e.program,
        e.type,
        e.classification,
        e.modality,
        e.venue,
        e.startDate,
        e.endDate,
        e.hasCost ? "Sí" : "No",
        e.organizers,
        e.observations ?? "",
        e.status,
        e.adminComments ?? "",
        e.rejectionReason ?? "",
        e.createdAt,
        e.updatedAt,
      ])
      downloadCsv(createCsv([header, ...rows]), `eventos_${tijuanaDate(new Date())}.csv`)

      toast({
        title: "Archivo descargado",
        description: `Se exportaron ${all.length} eventos.`,
      })
    } catch (err) {
      console.error("CSV export error:", err)
      toast({
        title: "No se pudo exportar",
        description: "Vuelve a intentarlo en un momento.",
        variant: "destructive",
      })
    }
  }

  const filtersActive = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS)
  const pendingView = filters.status === "en_revision" || filters.status === ALL
  const emptyQueue = filters.status === "en_revision" && pendingCount === 0

  return (
    <ProtectedRoute requireAdmin>
      <AppShell showAdminToggle>
        <PageHeader
          title="Revisión de eventos"
          description="Autoriza o devuelve las solicitudes que envían las personas organizadoras."
          actions={
            <>
              <Button variant="outline" className="h-11 sm:h-9" onClick={exportToCSV}>
                <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                Exportar CSV
              </Button>
              <Button asChild variant="outline" className="h-11 sm:h-9">
                <Link href="/admin/analytics">
                  <BarChart3 className="mr-2 h-4 w-4" aria-hidden="true" />
                  Analíticas
                </Link>
              </Button>
            </>
          }
        />

        <section aria-labelledby="review-results" className="card-uabc overflow-hidden">
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="min-w-0">
              <h2 ref={resultsHeadingRef} id="review-results" tabIndex={-1} className="font-display text-lg font-semibold text-ink">
                {pendingView ? "Bandeja de revisión" : "Historial de revisiones"}
              </h2>
              <p role="status" className="mt-1 text-sm text-muted-foreground">
                {!loadingView && !error && (
                  <>
                    {pendingView && `${pendingCount} ${pendingCount === 1 ? "pendiente" : "pendientes"} · `}
                    {filteredEvents.length} {filteredEvents.length === 1 ? "resultado" : "resultados"} · {" "}
                  </>
                )}
                Ciclo en curso {semesterOf(new Date().toISOString()) ?? "—"}
              </p>
              {nextEvent && (
                <p id="next-review-event" className="mt-1 truncate text-sm font-medium text-ink">
                  {nextEvent.name}
                </p>
              )}
            </div>
            {nextEvent && (
              <Button
                aria-describedby="next-review-event"
                className="btn-primary h-11 shrink-0 sm:h-9"
                onClick={(e) => openReview(nextEvent, e.currentTarget)}
              >
                Revisar siguiente
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            )}
          </div>

          <div role="group" aria-labelledby="review-filters" className="border-y border-border bg-surface-2/40 p-4 sm:px-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2">
              <h3 id="review-filters" className="text-sm font-semibold text-ink">Filtros</h3>
              {filtersActive && (
                <Button variant="ghost" size="sm" className="h-11 sm:h-8" onClick={() => setFilters(EMPTY_FILTERS)}>
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Restablecer filtros
                </Button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <div className="sm:col-span-2">
                <Label htmlFor="search" className="text-xs">
                  Buscar
                </Label>
                <div className="relative mt-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="search"
                    type="search"
                    placeholder="Nombre, responsable o correo"
                    value={filters.search}
                    onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                    className="h-11 pl-9 sm:h-9"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="status" className="text-xs">
                  Estado
                </Label>
                <Select
                  value={filters.status}
                  onValueChange={(value) => setFilters({ ...filters, status: value })}
                >
                  <SelectTrigger id="status" className="mt-1 min-h-11 w-full sm:min-h-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en_revision">En revisión</SelectItem>
                    <SelectItem value="aprobado">Aprobados</SelectItem>
                    <SelectItem value="rechazado">Rechazados</SelectItem>
                    <SelectItem value={ALL}>Todos los estados</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="program" className="text-xs">
                  Programa
                </Label>
                <Select
                  value={filters.program}
                  onValueChange={(value) => setFilters({ ...filters, program: value })}
                >
                  <SelectTrigger id="program" className="mt-1 min-h-11 w-full sm:min-h-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>Todos los programas</SelectItem>
                    <SelectItem value="Médico">Médico</SelectItem>
                    <SelectItem value="Psicología">Psicología</SelectItem>
                    <SelectItem value="Nutrición">Nutrición</SelectItem>
                    <SelectItem value="Posgrado">Posgrado</SelectItem>
                    <SelectItem value="Otro">Otro</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div role="group" aria-label="Rango de fecha de inicio" className="grid grid-cols-2 gap-2 sm:col-span-2">
                <div className="min-w-0">
                  <Label htmlFor="startDate" className="text-xs">
                    Desde
                  </Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={filters.startDate}
                    onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                    className="mt-1 h-11 min-w-0 sm:h-9"
                  />
                </div>
                <div className="min-w-0">
                  <Label htmlFor="endDate" className="text-xs">
                    Hasta
                  </Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={filters.endDate}
                    onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                    className="mt-1 h-11 min-w-0 sm:h-9"
                  />
                </div>
              </div>
            </div>
          </div>

          <div aria-busy={loadingView}>
            {loadingView ? (
              <div className="flex flex-col items-center justify-center py-20" role="status" aria-live="polite">
                <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
                <p className="mt-3 text-sm text-muted-foreground">Cargando eventos…</p>
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center px-4 py-12 text-center sm:py-20">
                <TriangleAlert
                  className="h-6 w-6 text-[var(--state-rejected)]"
                  aria-hidden="true"
                />
                <h3 className="mt-3 font-display text-base font-semibold text-ink">{error}</h3>
                <Button
                  variant="outline"
                  className="mt-4 h-11 sm:h-9"
                  onClick={() => window.location.reload()}
                >
                  Volver a cargar
                </Button>
              </div>
            ) : filteredEvents.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-12 text-center sm:py-20">
                <Inbox className="h-7 w-7 text-muted-foreground" aria-hidden="true" />
                <h3 className="mt-3 font-display text-base font-semibold text-ink">
                  {emptyQueue
                    ? "No hay solicitudes pendientes"
                    : "Ningún evento coincide con los filtros"}
                </h3>
                <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
                  {emptyQueue
                    ? "Cuando alguien envíe un evento a revisión, aparecerá aquí."
                    : "Ajusta los filtros para ampliar la búsqueda."}
                </p>
              </div>
            ) : (
              <Table aria-labelledby="review-results" role="table" className="block lg:table">
                <TableHeader role="rowgroup" className="sr-only lg:not-sr-only lg:table-header-group">
                  <TableRow role="row">
                    <TableHead role="columnheader" scope="col">Evento</TableHead>
                    <TableHead role="columnheader" scope="col">Fechas</TableHead>
                    <TableHead role="columnheader" scope="col">Ciclo</TableHead>
                    <TableHead role="columnheader" scope="col">Responsable</TableHead>
                    <TableHead role="columnheader" scope="col">Programa</TableHead>
                    <TableHead role="columnheader" scope="col">Estado</TableHead>
                    <TableHead role="columnheader" scope="col" className="text-right">Acción</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody role="rowgroup" className="block lg:table-row-group">
                  {filteredEvents.map((event) => (
                    <TableRow key={event.id} role="row" className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-y-1 px-4 py-3 hover:bg-surface-2/60 lg:table-row lg:p-0">
                      <TableCell role="cell" className="col-span-2 p-0 lg:max-w-xs lg:p-2">
                        <p className="font-medium text-ink [overflow-wrap:anywhere] lg:truncate" title={event.name}>{event.name}</p>
                        <p className="text-xs text-muted-foreground [overflow-wrap:anywhere] lg:[overflow-wrap:normal]">
                          {event.classification} · {event.modality}
                        </p>
                      </TableCell>
                      <TableCell role="cell" className="font-data col-span-2 p-0 text-xs lg:p-2 lg:whitespace-nowrap">
                        {formatDateRange(event.startDate, event.endDate)}
                      </TableCell>
                      <TableCell role="cell" className="font-data max-lg:sr-only text-xs text-muted-foreground">
                        {semesterOf(event.startDate) ?? "—"}
                      </TableCell>
                      <TableCell role="cell" className="col-span-2 p-0 lg:max-w-56 lg:p-2">
                        <p className="text-sm [overflow-wrap:anywhere] lg:truncate">{event.responsible || "—"}</p>
                        <p className="font-data text-xs text-muted-foreground [overflow-wrap:anywhere] lg:truncate">
                          {event.email || "—"}
                        </p>
                      </TableCell>
                      <TableCell role="cell" className="col-span-2 p-0 text-sm [overflow-wrap:anywhere] lg:p-2 lg:whitespace-nowrap">{event.program}</TableCell>
                      <TableCell role="cell" className="mt-1 p-0 lg:mt-0 lg:p-2">
                        <StatusBadge status={event.status} />
                      </TableCell>
                      <TableCell role="cell" className="mt-1 p-0 text-right lg:mt-0 lg:p-2">
                        <Button
                          size="sm"
                          variant={event.status === "en_revision" ? "default" : "outline"}
                          className={event.status === "en_revision" ? "btn-primary h-11 lg:h-8" : "h-11 lg:h-8"}
                          aria-label={`${event.status === "en_revision" ? "Revisar" : "Ver"} ${event.name}`}
                          onClick={(e) => openReview(event, e.currentTarget)}
                        >
                          <Eye className="mr-1.5 h-4 w-4" aria-hidden="true" />
                          {event.status === "en_revision" ? "Revisar" : "Ver"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </section>

        <AdminEventReviewDrawer
          event={selectedEvent}
          isOpen={isDrawerOpen}
          onClose={() => {
            setIsDrawerOpen(false)
            setSelectedEvent(null)
          }}
          onCloseAutoFocus={restoreReviewFocus}
          onReview={handleEventReview}
        />
      </AppShell>
    </ProtectedRoute>
  )
}
