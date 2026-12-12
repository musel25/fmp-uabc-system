import type { ReactNode } from "react"
import { ExternalLink } from "lucide-react"
import type { ReportValues } from "@/lib/types"

const studentLevels = {
  licenciatura: "Licenciatura",
  maestria: "Maestría",
  otro_posgrado: "Otro posgrado",
}

export function ReportContents({
  values,
  electronicResponses,
}: {
  values: ReportValues
  electronicResponses?: number | null
}) {
  const total =
    (values.teacherCount ?? 0) +
    (values.studentCount ?? 0) +
    (values.communityCount ?? 0)

  return (
    <div className="divide-y divide-border">
      <section className="py-5">
        <h3 className="text-base font-semibold">Asistencia y contacto</h3>
        <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            ["Total", total],
            ["Docentes", values.teacherCount],
            ["Alumnos", values.studentCount],
            ["Comunidad general", values.communityCount],
          ].map(([label, count]) => (
            <div key={label}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="text-xl font-semibold tabular-nums">{count}</dd>
            </div>
          ))}
        </dl>
        <dl className="mt-4 text-sm">
          <dt className="text-muted-foreground">Correo de contacto</dt>
          <dd className="wrap-anywhere">{values.email}</dd>
        </dl>
      </section>
      <section className="py-5">
        <h3 className="text-base font-semibold">Organizadores para las constancias</h3>
        <div className="mt-3 grid min-w-0 gap-4 text-sm sm:grid-cols-2">
          <div>
            <h4 className="font-medium">Docentes</h4>
            {values.teachers.length ? (
              <ul className="mt-1 space-y-1 wrap-anywhere">
                {values.teachers.map((person, index) => (
                  <li key={index}>{person.degree} {person.name}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-muted-foreground">No participaron</p>
            )}
          </div>
          <div>
            <h4 className="font-medium">Estudiantes</h4>
            {values.students.length ? (
              <ul className="mt-1 space-y-1 wrap-anywhere">
                {values.students.map((person, index) => (
                  <li key={index}>
                    {person.name} · {studentLevels[person.level]}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-muted-foreground">No participaron</p>
            )}
          </div>
        </div>
      </section>
      <section className="py-5">
        <h3 className="text-base font-semibold">Evidencias y reseña</h3>
        <ul className="mt-3 flex flex-col items-start gap-2 text-sm">
          <li>
            {values.attendanceListUrl ? (
              <EvidenceLink href={values.attendanceListUrl}>Abrir lista de asistencia</EvidenceLink>
            ) : (
              <span>Asistencia electrónica · {electronicResponses} respuestas verificadas</span>
            )}
          </li>
          {values.photoUrls.map((url, index) => (
            <li key={index}>
              <EvidenceLink href={url}>Abrir fotografías {index + 1}</EvidenceLink>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-[70ch] whitespace-pre-wrap wrap-anywhere text-sm leading-6">
          {values.narrative}
        </p>
      </section>
    </div>
  )
}

function EvidenceLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      className="inline-flex min-h-8 items-center gap-1.5 font-medium text-primary underline underline-offset-4"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span>{children}</span>
      <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="sr-only"> (se abre en otra pestaña)</span>
    </a>
  )
}
