"use client"
import { CheckCircle2, Download, Printer } from "lucide-react"
import { ReportContents } from "./report-contents"
import { Button } from "@/components/ui/button"
import { evidenceDeadline, formatDateTime } from "@/lib/workflow"
import { createCsv, downloadCsv } from "@/lib/csv"
import { reportCsvRows } from "@/lib/report-analytics"
import type { Event, EventReport } from "@/lib/types"
export function ReportReceipt({
  report,
  event,
  onEdit,
}: {
  report: EventReport
  event: Event
  onEdit?: () => void
}) {
  const deadline = evidenceDeadline(event)
  const isLate = Boolean(
    deadline && report.firstSubmittedAt && new Date(report.firstSubmittedAt) > deadline,
  )
  return (
    <section className="card-uabc p-4 sm:p-6" aria-labelledby="report-receipt-title">
      <header className="flex items-start gap-3 border-b pb-5">
        <CheckCircle2 className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0">
          <h2 id="report-receipt-title" tabIndex={-1} className="scroll-mt-28 font-display text-2xl">
            Reporte recibido
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Entrega del {formatDateTime(report.firstSubmittedAt!)}
          </p>
          {report.version > 1 && report.submittedAt !== report.firstSubmittedAt && (
            <p className="mt-1 text-sm text-muted-foreground">
              Actualizado el {formatDateTime(report.submittedAt!)}
            </p>
          )}
          {isLate && <p className="chip-pending mt-2">Entregado fuera de plazo</p>}
        </div>
      </header>
      <ReportContents values={report} electronicResponses={report.verifiedResponseCount} />
      <p className="border-t pt-4 text-sm text-muted-foreground">
        La emisión de constancias se realiza por separado.
      </p>
      <div className="no-print mt-5 flex flex-wrap items-center gap-2">
        {onEdit && <Button onClick={onEdit}>Corregir reporte</Button>}
        <Button
          variant="outline"
          onClick={() =>
            downloadCsv(
              createCsv(
                reportCsvRows([
                  { event, report, progress: { state: "unavailable" } },
                ]),
              ),
              `reporte-${event.id}.csv`,
            )
          }
        >
          <Download aria-hidden="true" />
          Descargar CSV
        </Button>
        <Button variant="outline" onClick={() => window.print()}>
          <Printer aria-hidden="true" />
          Imprimir o guardar PDF
        </Button>
      </div>
    </section>
  )
}
