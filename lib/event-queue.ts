import { evidenceDeadline, nextStepFor } from "./workflow"
import type { Event, EventProgress } from "./types"

export function buildEventQueue(
  events: Event[],
  progress: Record<string, EventProgress>,
  now: Date,
) {
  const rows = events.map((event) => {
    const step = nextStepFor(event, now, progress[event.id])
    const deadline = step.deadline ? evidenceDeadline(event)?.getTime() : undefined
    const rank =
      step.tone === "urgent" ? 0
        : step.tone === "blocked" ? 1
          : step.tone === "action" && step.phaseId === "evidencias" ? 2
            : step.tone === "action" ? 3
              : 4
    return { event, step, deadline, rank }
  })

  rows.sort((a, b) => {
    const byPriority = a.rank - b.rank
    if (byPriority) return byPriority
    if (a.deadline !== b.deadline) {
      if (a.deadline === undefined) return 1
      if (b.deadline === undefined) return -1
      return a.deadline - b.deadline
    }
    const byDate = Date.parse(a.event.startDate) - Date.parse(b.event.startDate)
    return (a.rank === 3 ? byDate : -byDate) || a.event.id.localeCompare(b.event.id)
  })

  return {
    attention: rows.filter((row) => row.rank < 4),
    other: rows.filter((row) => row.rank === 4),
    all: rows,
  }
}
