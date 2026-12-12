"use client"

import { Suspense, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Eye, EyeOff, MailCheck } from "lucide-react"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Logo } from "@/components/ui/logo"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { getAuthUser, signIn, signUp } from "@/lib/supabase-auth"

function authErrorMessage(error: unknown, isSignUp: boolean) {
  const code = typeof error === "object" && error && "code" in error ? error.code : ""
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : ""
  const details = `${code ?? ""} ${message}`.toLowerCase()

  if (/invalid_credentials|invalid login credentials|user_not_found/.test(details)) {
    return "El correo o la contraseña son incorrectos. Verifica tus datos e inténtalo de nuevo."
  }
  if (/email_not_confirmed|email not confirmed/.test(details)) {
    return "Confirma tu correo antes de iniciar sesión. Revisa tu bandeja de entrada y el correo no deseado."
  }
  if (/already_registered|user_already_exists|already registered/.test(details)) {
    return "Ya hay una cuenta con ese correo. Usa la pestaña Iniciar sesión para acceder."
  }
  if (/weak_password|password_too_short|password should be at least/.test(details)) {
    return "Elige una contraseña de al menos seis caracteres que sea difícil de adivinar."
  }
  if (/email_address_invalid|invalid_email|invalid email/.test(details)) {
    return "Verifica que el correo electrónico esté escrito correctamente."
  }
  if (/rate.limit|too many requests/.test(details)) {
    return "Se alcanzó el límite de intentos. Espera unos minutos y vuelve a intentarlo."
  }
  if (/failed to fetch|network|timeout/.test(details)) {
    return "Verifica tu conexión a internet e inténtalo de nuevo."
  }
  return isSignUp
    ? "No pudimos crear tu cuenta. Inténtalo de nuevo en unos minutos."
    : "No pudimos iniciar sesión. Inténtalo de nuevo en unos minutos."
}

function AuthForm({
  isSignUp,
  email,
  onEmailChange,
  isLoading,
  onLoadingChange,
  onBackToSignIn,
}: {
  isSignUp: boolean
  email: string
  onEmailChange: (email: string) => void
  isLoading: boolean
  onLoadingChange: (loading: boolean) => void
  onBackToSignIn: () => void
}) {
  const [name, setName] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [registrationEmail, setRegistrationEmail] = useState("")
  const [error, setError] = useState("")
  const router = useRouter()
  const id = isSignUp ? "register" : "sign-in"

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")

    if (isSignUp && !name.trim()) {
      setError("Escribe tu nombre completo.")
      return
    }

    onLoadingChange(true)
    try {
      if (isSignUp) {
        const { error } = await signUp(email.trim(), password, name.trim())
        if (error) throw error
        setRegistrationEmail(email.trim())
        setPassword("")
        setShowPassword(false)
        return
      }

      const { user } = await signIn(email.trim(), password)
      if (!user) {
        setError("No pudimos iniciar sesión. Inténtalo de nuevo.")
        return
      }

      const profile = await getAuthUser()
      if (!profile) {
        setError("No pudimos cargar tu perfil. Intenta iniciar sesión de nuevo.")
        return
      }

      router.push(profile.role === "admin" ? "/admin/review" : "/dashboard")
    } catch (error) {
      setError(authErrorMessage(error, isSignUp))
    } finally {
      onLoadingChange(false)
    }
  }

  if (registrationEmail) {
    return (
      <div className="space-y-5">
        <div role="status" className="rounded-lg border border-[var(--green-200)] bg-[var(--green-50)] p-5 text-[var(--uabc-green-deep)]">
          <MailCheck className="mb-3 size-6" aria-hidden="true" />
          <h2 className="font-display text-2xl font-semibold">Revisa tu correo</h2>
          <p className="mt-2 text-sm leading-relaxed">
            Busca el mensaje de confirmación en <strong className="break-all">{registrationEmail}</strong> y abre el
            enlace para activar tu cuenta. Revisa también el correo no deseado.
          </p>
        </div>
        <Button onClick={onBackToSignIn} className="btn-primary min-h-11 w-full">
          Ir a iniciar sesión
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {isSignUp && (
        <p className="text-sm leading-relaxed text-muted-foreground">
          Te enviaremos un enlace para confirmar tu correo.
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}
      <form method="post" onSubmit={handleSubmit} aria-busy={isLoading}>
        <fieldset disabled={isLoading} className="min-w-0 space-y-4">
          {isSignUp && (
            <div className="space-y-2">
              <Label htmlFor="register-name">Nombre completo</Label>
              <Input
                id="register-name"
                name="name"
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                className="h-11"
              />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor={`${id}-email`}>Correo electrónico</Label>
            <Input
              id={`${id}-email`}
              name="email"
              type="email"
              autoComplete={isSignUp ? "email" : "username"}
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(event) => onEmailChange(event.target.value)}
              required
              className="h-11"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-password`}>Contraseña</Label>
            <div className="relative">
              <Input
                id={`${id}-password`}
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={isSignUp ? "new-password" : "current-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength={isSignUp ? 6 : undefined}
                aria-describedby={isSignUp ? "register-password-hint" : undefined}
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
            {isSignUp && (
              <p id="register-password-hint" className="text-sm text-muted-foreground">Usa al menos seis caracteres.</p>
            )}
          </div>
          <Button type="submit" className="btn-primary min-h-11 w-full">
            {isLoading ? (isSignUp ? "Creando cuenta…" : "Iniciando sesión…") : (isSignUp ? "Crear cuenta" : "Iniciar sesión")}
          </Button>
        </fieldset>
      </form>
      {!isSignUp && (
        <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4">
          ¿Olvidaste tu contraseña?
        </Link>
      )}
    </div>
  )
}

function ConfirmationLinkError() {
  const params = useSearchParams()
  if (!params.get("error") && !params.get("error_code")) return null

  return (
    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
      No pudimos validar el enlace. Abre el enlace más reciente de tu correo.
    </p>
  )
}

export default function LoginPage() {
  const [view, setView] = useState("sign-in")
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const signInTab = useRef<HTMLButtonElement>(null)
  const formProps = {
    email,
    onEmailChange: setEmail,
    isLoading,
    onLoadingChange: setIsLoading,
    onBackToSignIn: () => {
      setView("sign-in")
      signInTab.current?.focus()
    },
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="bg-[var(--uabc-green-deep)] text-white">
        <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 sm:px-6">
          <Logo />
          <span aria-hidden="true" className="text-xs leading-5 text-white/90 sm:text-sm">
            Facultad de Medicina y Psicología
          </span>
        </div>
        <div className="rule-uabc h-0.5" aria-hidden="true" />
      </header>
      <main className="flex flex-1 items-start px-4 py-8 sm:px-6 sm:py-14">
        <section aria-labelledby="login-title" className="mx-auto w-full max-w-md rounded-xl border border-border bg-card p-5 sm:p-8">
          <h1 id="login-title" className="mb-6 text-2xl leading-tight font-semibold text-ink sm:text-3xl">
            Registro de eventos y constancias
          </h1>
          <Tabs value={view} onValueChange={setView} activationMode="manual" className="space-y-5">
            <TabsList aria-label="Acceso al sistema" className="grid h-auto w-full grid-cols-2">
              <TabsTrigger ref={signInTab} value="sign-in" disabled={isLoading} className="min-h-11 data-[state=active]:text-primary">
                Iniciar sesión
              </TabsTrigger>
              <TabsTrigger value="register" disabled={isLoading} className="min-h-11 data-[state=active]:text-primary">
                Crear cuenta
              </TabsTrigger>
            </TabsList>
            <TabsContent value="sign-in" className="space-y-5">
              <Suspense fallback={null}>
                <ConfirmationLinkError />
              </Suspense>
              <AuthForm {...formProps} isSignUp={false} />
            </TabsContent>
            <TabsContent value="register">
              <AuthForm {...formProps} isSignUp />
            </TabsContent>
          </Tabs>
        </section>
      </main>
      <Footer />
    </div>
  )
}
