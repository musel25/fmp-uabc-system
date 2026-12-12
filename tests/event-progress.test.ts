import { expect, it } from "vitest"
import { isPendingReport, buildEventChecklist } from "@/lib/event-progress"
import { evidenceDeadline } from "@/lib/workflow"
import { event, progress } from "./fixtures"
const now = new Date("2026-09-23T19:00:00Z")
it("keeps unknown distinct from no pending reports", () =>
  expect(isPendingReport(event, { state: "unavailable" }, now)).toBeNull())
it("tracks only current ended approved events", () => {
  expect(isPendingReport(event, progress, now)).toBe(true)
  expect(isPendingReport(event, { ...progress, tracking: "legacy" }, now)).toBe(
    false,
  )
  expect(
    isPendingReport({ ...event, status: "rechazado" }, progress, now),
  ).toBe(false)
})
it("a submitted report completes attendance and leaves pending count", () => {
  const p = {
    ...progress,
    report: {
      status: "submitted" as const,
      version: 1,
      submittedAt: now.toISOString(),
      firstSubmittedAt: now.toISOString(),
      attendanceBasis: "list" as const,
    },
  }
  expect(isPendingReport(event, p, now)).toBe(false)
  expect(
    buildEventChecklist(event, p, now).find((s) => s.id === "report")?.state,
  ).toBe("done")
  expect(
    buildEventChecklist(event, p, now).find((s) => s.id === "attendance")
      ?.state,
  ).toBe("done")
})
it("manual QR confirmation never verifies attendance", () => {
  const p = {
    ...progress,
    preparation: { ...progress.preparation, qrShared: true },
  }
  expect(
    buildEventChecklist(event, p, now).find((s) => s.id === "attendance")
      ?.state,
  ).not.toBe("done")
})

it("does not link unapproved events to the hidden attendance panel", () => {
  const items = buildEventChecklist(
    { ...event, status: "en_revision" },
    progress,
    now,
  )
  expect(items.find((s) => s.id === "attendance")?.href).toBeUndefined()
})

it("labels submitted alternative attendance as a presented list, not verified", () => {
  const p = {
    ...progress,
    report: {
      status: "submitted" as const,
      version: 1,
      submittedAt: now.toISOString(),
      firstSubmittedAt: now.toISOString(),
      attendanceBasis: "list" as const,
    },
  }
  const attendance = buildEventChecklist(event, p, now).find(
    (s) => s.id === "attendance",
  )
  expect(attendance).toMatchObject({
    state: "done",
    source: "alternative",
    detail: "Presentaste una lista alternativa como evidencia de asistencia.",
  })
})

it("keeps electronic attendance marked as verified when the report uses it", () => {
  const p = {
    ...progress,
    report: {
      status: "submitted" as const,
      version: 1,
      submittedAt: now.toISOString(),
      firstSubmittedAt: now.toISOString(),
      attendanceBasis: "google" as const,
    },
  }
  expect(
    buildEventChecklist(event, p, now).find((s) => s.id === "attendance"),
  ).toMatchObject({ state: "done", source: "system" })
})

it("does not keep unconfirmed preparation open after an event ends", () => {
  const items = buildEventChecklist(event, progress, new Date(event.endDate))
  expect(items.find((s) => s.id === "preparation")?.state).toBe("skipped")
  expect(items.find((s) => s.id === "report")?.state).toBe("active")
})

it("includes the entire final local day across daylight saving", () => {
  expect(
    evidenceDeadline({ endDate: "2026-10-20T19:00:00Z" })?.toISOString(),
  ).toBe("2026-11-11T07:59:59.999Z")
})
