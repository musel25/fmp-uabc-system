"use client"
import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import { ProtectedRoute } from "@/components/layout/protected-route"
import { AppShell } from "@/components/layout/app-shell"
import { Button } from "@/components/ui/button"
import { getEventById } from "@/lib/supabase-database"
import type { Event } from "@/lib/types"
export default function AttendanceListPage() {
  const { id } = useParams<{ id: string }>(),
    [event, setEvent] = useState<Event | null>(null),
    [error, setError] = useState("")
  useEffect(() => {
    let active = true
    setEvent(null)
    setError("")
    void getEventById(id)
      .then((e) => {
        if (!e) throw new Error()
        if (active) setEvent(e)
      })
      .catch(() => {
        if (active) setError("No pudimos cargar este evento.")
      })
    return () => {
      active = false
    }
  }, [id])
  return (
    <ProtectedRoute>
      <AppShell>
        <div className="mx-auto max-w-4xl space-y-5">
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            <Button asChild variant="ghost" className="-ml-2">
              <Link href={`/events/${id}`}>Volver al evento</Link>
            </Button>
            <Button
              variant="outline"
              onClick={() => window.print()}
              disabled={!event}
            >
              Imprimir lista
            </Button>
          </div>
          <h1 className="font-display text-2xl">Lista de asistencia</h1>
          {error ? (
            <p role="alert">{error}</p>
          ) : event ? (
            <>
              <h2 className="text-xl [overflow-wrap:anywhere]">{event.name}</h2>
              <p className="break-all text-sm">ID del evento: {event.id}</p>
              <p className="text-sm">
                Categoría: docente, alumno o comunidad general. Una persona por
                fila.
              </p>
              <table className="w-full table-fixed border-collapse border text-xs sm:text-sm">
                <thead>
                  <tr>
                    <th scope="col" className="w-10 border p-1.5 text-left sm:p-2">No.</th>
                    <th scope="col" className="w-2/5 border p-1.5 text-left sm:p-2">Nombre completo</th>
                    <th scope="col" className="border p-1.5 text-left [overflow-wrap:anywhere] sm:p-2">Categoría</th>
                    <th scope="col" className="border p-1.5 text-left sm:p-2">Firma</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 20 }, (_, i) => (
                    <tr key={i} className="print:break-inside-avoid">
                      <td className="border px-1.5 py-3 sm:px-2">{i + 1}</td>
                      <td className="border" />
                      <td className="border" />
                      <td className="border" />
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-xs">
                Digitaliza la lista y comparte su enlace en el reporte final del
                evento.
              </p>
            </>
          ) : (
            <p role="status">Cargando…</p>
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  )
}
