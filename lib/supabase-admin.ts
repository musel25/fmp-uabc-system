import { supabase } from "./supabase"
import { dbRowToEvent } from "./event-mapper"
import {
  sendAdminCodesNotification,
  sendEventApprovedNotification,
  sendEventRejectedNotification,
} from "./email"
import type { Event } from "./types"

/**
 * Admin-side event queries. These also run in the browser with the anon key;
 * RLS grants them across-the-board access only when the signed-in profile has
 * role "admin". The `profiles` embed resolves each event creator's current
 * name and email for the review UI.
 */

const EVENT_WITH_PROFILE = `
  *,
  profiles!events_user_id_fkey (
    name,
    email
  )
`

/** Review queue: pending events, oldest first. */
export async function getEventsForReview(): Promise<Event[]> {
  return getAllEventsComplete({ status: "en_revision" }, true)
}

/** Loads matching events using the primary key as a stable cursor. */
export async function getAllEventsComplete(
  filters?: { status?: string },
  oldestFirst = false,
): Promise<Event[]> {
  const events: Event[] = []
  let cursor: string | undefined

  while (true) {
    let query = supabase.from("events").select(EVENT_WITH_PROFILE).order("id").limit(200)
    if (filters?.status && filters.status !== "all") {
      query = query.eq("status", filters.status)
    }
    if (cursor) query = query.gt("id", cursor)

    const { data, error } = await query
    if (error) throw error
    if (!data.length) break
    events.push(...data.map(dbRowToEvent))
    cursor = data.at(-1)!.id
  }

  return events.sort((a, b) => {
    const order = Date.parse(a.createdAt) - Date.parse(b.createdAt)
    return (oldestFirst ? order : -order) || a.id.localeCompare(b.id)
  })
}

/**
 * Resolves a review as approved, with an optional note for the organizer.
 * Notifies the organizer and the codes team by email (the helpers never
 * throw, so a mail failure can't undo the approval).
 */
export async function approveEvent(eventId: string, comments?: string): Promise<Event> {
  const event = await resolveReview(eventId, {
    status: "aprobado",
    admin_comments: comments?.trim() || null,
  })

  await sendEventApprovedNotification({
    eventName: event.name,
    userName: event.responsible || "Usuario",
    userEmail: event.email || "",
    eventId: event.id,
  })
  await sendAdminCodesNotification({
    eventName: event.name,
    eventId: event.id,
    startDate: event.startDate,
    endDate: event.endDate,
    venue: event.venue,
    type: event.type,
    classification: event.classification,
    classificationOther: event.classificationOther,
    programDetails: event.programDetails,
    userName: event.responsible || "Usuario",
    userEmail: event.email || "",
  })

  return event
}

/** Resolves a review as rejected; `reason` tells the organizer what to fix. */
export async function rejectEvent(
  eventId: string,
  reason: string,
  comments?: string,
): Promise<Event> {
  const event = await resolveReview(eventId, {
    status: "rechazado",
    rejection_reason: reason.trim(),
    admin_comments: comments?.trim() || null,
  })

  await sendEventRejectedNotification({
    eventName: event.name,
    userName: event.responsible || "Usuario",
    userEmail: event.email || "",
    eventId: event.id,
    rejectionReason: reason.trim(),
    adminComments: comments?.trim(),
  })

  return event
}

async function resolveReview(
  eventId: string,
  fields: Record<string, string | null>,
): Promise<Event> {
  const { data, error } = await supabase
    .from("events")
    .update(fields)
    .eq("id", eventId)
    .eq("status", "en_revision")
    .select(EVENT_WITH_PROFILE)
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error("Esta solicitud ya no está en revisión. Actualiza la lista.")
  return dbRowToEvent(data)
}
