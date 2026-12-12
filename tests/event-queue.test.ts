import { expect, it } from "vitest"
import { buildEventQueue } from "@/lib/event-queue"
import { event, progress } from "./fixtures"

it("separates required actions from the rest without duplicating events", () => {
  const now = new Date("2026-10-15T19:00:00Z")
  const overdue = { ...event, id: "overdue" }
  const correction = { ...event, id: "correction", status: "rechazado" as const }
  const waiting = { ...event, id: "waiting", status: "en_revision" as const }
  const unknown = { ...event, id: "unknown" }
  const queue = buildEventQueue(
    [waiting, correction, unknown, overdue],
    { overdue: progress },
    now,
  )
  expect(queue.attention.map(({ event }) => event.id)).toEqual(["overdue", "correction"])
  expect(queue.other.map(({ event }) => event.id)).toEqual(["unknown", "waiting"])
  expect(new Set(queue.all.map(({ event }) => event.id)).size).toBe(4)
})

it("orders upcoming preparation by the start nearest to today", () => {
  const now = new Date("2026-09-01T19:00:00Z")
  const earlier = { ...event, id: "earlier" }
  const later = { ...event, id: "later", startDate: "2026-09-28T18:00:00Z", endDate: "2026-09-28T21:00:00Z" }
  const queue = buildEventQueue([later, earlier], { earlier: progress, later: progress }, now)
  expect(queue.attention.map(({ event }) => event.id)).toEqual(["earlier", "later"])
})
