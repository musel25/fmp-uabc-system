import { describe, expect, it } from "vitest"
import {
  evidenceDeadline,
  formatDateRange,
  formatShortDate,
  hasEventEnded,
  nextStepFor,
} from "@/lib/workflow"
import { event, progress } from "./fixtures"

describe("organizer workflow", () => {
  it("formats a date range using civil dates in Tijuana", () => {
    const start = "2026-02-01T02:00:00Z"
    const end = "2026-02-01T09:00:00Z"
    expect(formatDateRange(start, end)).toBe(
      `${formatShortDate(new Date(start))} – ${formatShortDate(new Date(end))}`,
    )
    expect(formatDateRange(start, "2026-02-01T04:00:00Z")).toBe(
      formatShortDate(new Date(start)),
    )
  })

  it("points organizers to the event-day phase while the event is underway", () => {
    const step = nextStepFor(event, new Date("2026-09-20T19:00:00Z"), progress)
    expect(step.phaseId).toBe("durante")
    expect(step.actions[0].href).toBe(`/events/${event.id}#asistencia`)
  })

  it("unlocks reporting at the event's scheduled end", () => {
    const end = new Date(event.endDate)
    expect(hasEventEnded(event, new Date(end.getTime() - 1))).toBe(false)
    expect(nextStepFor(event, end, progress).phaseId).toBe("evidencias")
  })

  it("calls out an existing draft without hiding a missed deadline", () => {
    const draft = {
      ...progress,
      report: {
        status: "draft" as const,
        version: 1,
        submittedAt: null,
        firstSubmittedAt: null,
        attendanceBasis: null,
      },
    }
    const due = evidenceDeadline(event)!
    expect(nextStepFor(event, due, draft).deadline).toContain("Entrega hasta")
    const step = nextStepFor(event, new Date(due.getTime() + 1), draft)
    expect(step.title).toBe("Reporte fuera de plazo")
    expect(step.actions[0].label).toBe("Continuar borrador")
    expect(step.deadline).toContain("Venció")
  })

  it("keeps legacy draft guidance separate from current deadlines", () => {
    const step = nextStepFor(event, new Date("2026-10-15T19:00:00Z"), {
      ...progress,
      tracking: "legacy",
      report: {
        status: "draft",
        version: 1,
        submittedAt: null,
        firstSubmittedAt: null,
        attendanceBasis: null,
      },
    })
    expect(step.deadline).toBeUndefined()
    expect(step.actions.some((action) => action.kind === "external")).toBe(true)
  })
})
