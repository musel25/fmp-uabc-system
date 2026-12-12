import type React from "react"
import { Navbar } from "@/components/layout/navbar"
import { Footer } from "@/components/layout/footer"
import { cn } from "@/lib/utils"

/**
 * Marco común de las pantallas autenticadas.
 */
export function AppShell({
  children,
  showAdminToggle = false,
  width = "wide",
  className,
}: {
  children: React.ReactNode
  showAdminToggle?: boolean
  /** `wide` para listados y tableros, `narrow` para lectura y formularios. */
  width?: "wide" | "narrow"
  className?: string
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <a
        href="#contenido"
        className="no-print sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-3 focus:text-primary"
      >
        Ir al contenido
      </a>
      <Navbar showAdminToggle={showAdminToggle} />
      <main
        id="contenido"
        tabIndex={-1}
        className={cn(
          "mx-auto w-full flex-1 scroll-mt-28 px-4 py-6 sm:px-6 sm:py-9 lg:px-8",
          width === "wide" ? "max-w-7xl" : "max-w-4xl",
          className,
        )}
      >
        {children}
      </main>
      <Footer />
    </div>
  )
}
