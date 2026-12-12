import Link from "next/link"
import { ArrowUpRight, CalendarDays, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/ui/status-badge"
import { formatDateRange, type EventNextStep } from "@/lib/workflow"
import type { Event } from "@/lib/types"
import { cn } from "@/lib/utils"

export function EventCard({
  event,
  step,
  highlighted = false,
}: {
  event: Event
  step: EventNextStep
  highlighted?: boolean
}) {
  const detailHref = `/events/${event.id}`
  const action = step.actions[0]
  const showAction = action && action.href !== detailHref
  const showTask = highlighted || step.tone === "done" || step.phaseId === "evidencias"

  return (
    <article className="grid min-w-0 gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-5 sm:px-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h3 className="min-w-0 break-words text-base font-semibold leading-tight text-ink">
            <Link href={detailHref} className="rounded-sm hover:text-primary hover:underline underline-offset-4">
              {event.name}
            </Link>
          </h3>
          <StatusBadge status={event.status} />
        </div>
        <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
          <CalendarDays className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">
            {formatDateRange(event.startDate, event.endDate)}
            {event.venue && <> · {event.venue}</>}
          </span>
        </p>
        {showTask && (
          <p className={cn(
            "mt-2 break-words text-sm font-medium",
            step.tone === "urgent" ? "text-[var(--state-pending)]"
              : step.tone === "blocked" ? "text-[var(--state-rejected)]" : "text-muted-foreground",
          )}>
            {step.deadline ?? step.title}
          </p>
        )}
      </div>
      {showAction && (
        <Button asChild variant={highlighted ? "default" : "outline"} className="min-h-11 w-fit max-w-full whitespace-normal text-left">
          {action.kind === "internal" ? (
            <Link href={action.href}>
              {action.label}
              <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
            </Link>
          ) : (
            <a href={action.href} target="_blank" rel="noopener noreferrer">
              {action.label}
              <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
            </a>
          )}
        </Button>
      )}
    </article>
  )
}
