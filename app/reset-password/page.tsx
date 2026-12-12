"use client"

import { useEffect, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, Eye, EyeOff, KeyRound } from "lucide-react"
import { Footer } from "@/components/layout/footer"
import { Header } from "@/components/layout/header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { updateUserPassword } from "@/lib/supabase-auth"

const inactiveLinkMessage = "El enlace de recuperación no está activo. Solicita uno nuevo."

function resetErrorMessage(error: unknown) {
  const code = typeof error === "object" && error && "code" in error ? error.code : ""
  const message = error instanceof Error ? error.message : ""
  const details = `${code ?? ""} ${message}`.toLowerCase()

  if (/session_not_found|session_expired|session missing|bad_jwt|otp_expired/.test(details)) {
    return inactiveLinkMessage
  }
  if (/same_password|different from the old password/.test(details)) {
    return "Usa una contraseña distinta de la anterior."
  }
  if (/weak_password|password should be at least/.test(details)) {
    return "Elige una contraseña de al menos seis caracteres que sea difícil de adivinar."
  }
  if (/rate.limit|too many requests/.test(details)) {
    return "Se alcanzó el límite de intentos. Espera unos minutos y vuelve a intentarlo."
  }
  if (/failed to fetch|network|timeout/.test(details)) {
    return "Verifica tu conexión a internet e inténtalo de nuevo."
  }
  return "No pudimos guardar tu contraseña. Inténtalo de nuevo o solicita un enlace nuevo."
}

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [hasInvalidLink, setHasInvalidLink] = useState(false)
  const router = useRouter()
  const { toast } = useToast()

  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    const fragment = new URLSearchParams(window.location.hash.slice(1))
    setHasInvalidLink([query, fragment].some((params) => params.has("error") || params.has("error_code")))
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setIsLoading(true)

    try {
      await updateUserPassword(password)
      toast({ title: "Contraseña actualizada", description: "Ya puedes iniciar sesión con tu nueva contraseña." })
      router.push("/login")
    } catch (error) {
      setError(resetErrorMessage(error))
      setIsLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex flex-1 items-center px-4 py-6 sm:px-6 sm:py-10 lg:py-14">
        <section aria-labelledby="reset-title" className="mx-auto w-full max-w-lg space-y-6 rounded-xl border border-border border-t-4 border-t-[var(--uabc-ocre)] bg-card p-5 shadow-sm sm:p-8">
          <Link href="/login" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary underline underline-offset-4">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Volver a iniciar sesión
          </Link>

          <div className="space-y-3">
            <KeyRound className="size-7 text-primary" aria-hidden="true" />
            <h1 id="reset-title" className="font-display text-3xl font-semibold tracking-tight text-ink">Restablece tu contraseña</h1>
            {!hasInvalidLink && (
              <p className="text-sm leading-relaxed text-muted-foreground">Elige la contraseña que usarás para iniciar sesión.</p>
            )}
          </div>

          {(hasInvalidLink || error) && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {hasInvalidLink ? inactiveLinkMessage : error}
            </p>
          )}
          {!hasInvalidLink && (
            <form method="post" onSubmit={handleSubmit} aria-busy={isLoading}>
              <fieldset disabled={isLoading} className="min-w-0 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="password">Nueva contraseña</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      aria-describedby="password-requirement"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                      minLength={6}
                      className="h-11 pr-12"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute inset-y-0 right-0 size-11 text-muted-foreground"
                      aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                    </Button>
                  </div>
                  <p id="password-requirement" className="text-sm text-muted-foreground">Usa al menos seis caracteres.</p>
                </div>
                <Button type="submit" className="btn-primary min-h-11 w-full">
                  {isLoading ? "Guardando contraseña…" : "Guardar contraseña"}
                </Button>
              </fieldset>
            </form>
          )}
          <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4">
            Solicitar otro enlace
          </Link>
        </section>
      </main>
      <Footer />
    </div>
  )
}
