"use client"

import { useState, type FormEvent } from "react"
import Link from "next/link"
import { ArrowLeft, Mail, MailCheck } from "lucide-react"
import { Footer } from "@/components/layout/footer"
import { Header } from "@/components/layout/header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { sendPasswordResetEmail } from "@/lib/supabase-auth"

function recoveryErrorMessage(error: unknown) {
  const code = typeof error === "object" && error && "code" in error ? error.code : ""
  const message = error instanceof Error ? error.message : ""
  const details = `${code ?? ""} ${message}`.toLowerCase()

  if (/rate.limit|too many requests/.test(details)) {
    return "Espera unos minutos antes de solicitar otro enlace."
  }
  if (/email_address_invalid|invalid_email|invalid email/.test(details)) {
    return "Verifica que el correo electrónico esté escrito correctamente."
  }
  if (/failed to fetch|network|timeout/.test(details)) {
    return "Verifica tu conexión a internet e inténtalo de nuevo."
  }
  return "No pudimos procesar la solicitud. Inténtalo de nuevo en unos minutos."
}

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [submittedEmail, setSubmittedEmail] = useState("")
  const [error, setError] = useState("")

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setIsLoading(true)

    try {
      const address = email.trim()
      await sendPasswordResetEmail(address)
      setSubmittedEmail(address)
    } catch (error) {
      setError(recoveryErrorMessage(error))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex flex-1 items-center px-4 py-6 sm:px-6 sm:py-10 lg:py-14">
        <section aria-labelledby="recovery-title" className="mx-auto w-full max-w-lg space-y-6 rounded-xl border border-border border-t-4 border-t-[var(--uabc-ocre)] bg-card p-5 shadow-sm sm:p-8">
          <Link href="/login" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary underline underline-offset-4">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Volver a iniciar sesión
          </Link>

          {submittedEmail ? (
            <>
              <div role="status" className="space-y-3">
                <MailCheck className="size-7 text-primary" aria-hidden="true" />
                <h1 id="recovery-title" className="font-display text-3xl font-semibold tracking-tight text-ink">Revisa tu correo</h1>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Si existe una cuenta con <strong className="break-all">{submittedEmail}</strong>, recibirás un enlace
                  para restablecer tu contraseña. Revisa también el correo no deseado.
                </p>
              </div>
              <Button variant="outline" className="min-h-11" onClick={() => setSubmittedEmail("")}>
                Usar otro correo
              </Button>
            </>
          ) : (
            <>
              <div className="space-y-3">
                <Mail className="size-7 text-primary" aria-hidden="true" />
                <h1 id="recovery-title" className="font-display text-3xl font-semibold tracking-tight text-ink">Recupera tu contraseña</h1>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Escribe el correo de tu cuenta para solicitar un enlace de recuperación.
                </p>
              </div>

              {error && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>
              )}
              <form method="post" onSubmit={handleSubmit} aria-busy={isLoading}>
                <fieldset disabled={isLoading} className="min-w-0 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Correo electrónico</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                      className="h-11"
                    />
                  </div>
                  <Button type="submit" className="btn-primary min-h-11 w-full">
                    {isLoading ? "Solicitando enlace…" : "Solicitar enlace"}
                  </Button>
                </fieldset>
              </form>
            </>
          )}
        </section>
      </main>
      <Footer />
    </div>
  )
}
