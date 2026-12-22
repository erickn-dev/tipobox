/// <reference types="vite/client" />
import type { ReactNode } from "react"
import { HeadContent, Outlet, Scripts, createRootRouteWithContext } from "@tanstack/react-router"
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query"
import { ThemeProvider } from "next-themes"
import { Toaster } from "@/components/ui/sonner"
import { Carregando } from "@/components/carregando"
import { CSS_ABERTURA, TEMA_INICIAL } from "@/lib/abertura"
import css from "@/styles.css?url"

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "robots", content: "noindex" },
      { title: "Central · TipoBox" },
    ],
    links: [
      { rel: "stylesheet", href: css },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg?v=2" },
    ],
  }),
  shellComponent: Documento,
  pendingComponent: () => <Carregando texto="Carregando a central…" telaCheia />,
  component: Raiz,
})

function Raiz() {
  const { queryClient } = Route.useRouteContext()
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange storageKey="tipobox-tema">
      <QueryClientProvider client={queryClient}>
        <Outlet />
        <Toaster position="bottom-right" />
      </QueryClientProvider>
    </ThemeProvider>
  )
}

function Documento({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        {/* Antes do CSS da central: depois dele, o script ficaria esperando */}
        <script dangerouslySetInnerHTML={{ __html: TEMA_INICIAL }} />
        <style dangerouslySetInnerHTML={{ __html: CSS_ABERTURA }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
