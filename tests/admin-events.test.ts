import { beforeEach, describe, expect, it, vi } from "vitest"

const { supabaseMock, rejectedNotification } = vi.hoisted(() => ({
  supabaseMock: { from: vi.fn() },
  rejectedNotification: vi.fn(),
}))

vi.mock("@/lib/supabase", () => ({ supabase: supabaseMock }))
vi.mock("@/lib/email", () => ({
  sendAdminCodesNotification: vi.fn(),
  sendEventApprovedNotification: vi.fn(),
  sendEventRejectedNotification: rejectedNotification,
}))

import { getAllEventsComplete, rejectEvent } from "@/lib/supabase-admin"

type Row = Record<string, unknown> & { id: string; status: string; created_at: string }

const rows: Row[] = Array.from({ length: 437 }, (_, index) => ({
  id: `event-${String(index + 1).padStart(4, "0")}`,
  status: index % 3 === 0 ? "en_revision" : "aprobado",
  created_at: new Date(Date.UTC(2026, 0, 1) + (index % 11) * 86_400_000).toISOString(),
  name: `Event ${index + 1}`,
  profiles: { name: "Organizer", email: "organizer@example.test" },
}))

function setupQuery() {
  const queries: Array<{ filters: Array<[string, string, string]>; limit: number }> = []
  supabaseMock.from.mockImplementation(() => {
    const query = { filters: [] as Array<[string, string, string]>, limit: 0 }
    queries.push(query)
    const chain = {
      select: vi.fn(() => chain),
      order: vi.fn(() => chain),
      limit: vi.fn((value: number) => { query.limit = value; return chain }),
      eq: vi.fn((column: string, value: string) => { query.filters.push(["eq", column, value]); return chain }),
      gt: vi.fn((column: string, value: string) => { query.filters.push(["gt", column, value]); return chain }),
      then: (resolve: (value: { data: Row[]; error: null }) => unknown) => {
        let result = rows.slice()
        for (const [operator, column, value] of query.filters) {
          result = result.filter((row) => operator === "gt"
            ? String(row[column]) > value
            : String(row[column]) === value)
        }
        result.sort((a, b) => a.id.localeCompare(b.id))
        return Promise.resolve(resolve({ data: result.slice(0, query.limit), error: null }))
      },
    }
    return chain
  })
  return queries
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("admin event pagination", () => {
  it("loads all matching pages and returns stable newest and oldest ordering", async () => {
    const queries = setupQuery()
    const newest = await getAllEventsComplete()

    expect(newest).toHaveLength(rows.length)
    expect(queries).toHaveLength(4)
    expect(queries.map((query) => query.limit)).toEqual([200, 200, 200, 200])
    expect(newest.map((event) => event.id)).toEqual(rows.slice().sort((a, b) =>
      Date.parse(b.created_at) - Date.parse(a.created_at) || a.id.localeCompare(b.id),
    ).map((row) => row.id))

    const oldest = await getAllEventsComplete(undefined, true)
    expect(oldest).toHaveLength(rows.length)
    expect(oldest.map((event) => event.id)).toEqual(rows.slice().sort((a, b) =>
      Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id),
    ).map((row) => row.id))
  })

  it("applies the status filter on every page and stops after the terminal empty result", async () => {
    const queries = setupQuery()
    const reviewEvents = await getAllEventsComplete({ status: "en_revision" })
    const expected = rows.filter((row) => row.status === "en_revision")

    expect(reviewEvents).toHaveLength(expected.length)
    expect(reviewEvents.map((event) => event.id).sort()).toEqual(expected.map((row) => row.id).sort())
    expect(queries.length).toBe(Math.ceil(expected.length / 200) + 1)
    expect(queries.every((query) => query.filters.some((filter) =>
      filter[0] === "eq" && filter[1] === "status" && filter[2] === "en_revision",
    ))).toBe(true)
    expect(queries.at(-1)?.filters.some((filter) => filter[0] === "gt")).toBe(true)
  })

  it("does not notify when a stale review cannot be resolved", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null })
    const select = vi.fn(() => ({ maybeSingle }))
    const eqStatus = vi.fn(() => ({ select }))
    const eqId = vi.fn(() => ({ eq: eqStatus }))
    supabaseMock.from.mockReturnValue({
      update: vi.fn(() => ({ eq: eqId })),
    })

    await expect(rejectEvent("stale-event", "Please revise")).rejects.toThrow("ya no está en revisión")
    expect(rejectedNotification).not.toHaveBeenCalled()
  })
})
