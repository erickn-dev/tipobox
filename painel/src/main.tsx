import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { RouterProvider, createRouter } from "@tanstack/react-router"
import { ThemeProvider } from "next-themes"
import { routeTree } from "./routeTree.gen"
import { EsqueletoTela } from "@/components/esqueleto"
import { TelaErro } from "@/components/tela-erro"
import "./index.css"

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: (n, e) => n < 1 && !("status" in (e as object)) } },
})

const router = createRouter({
  routeTree,
  basepath: "/tb-admin",
  context: { queryClient },
  defaultPreload: "intent",
  // Enquanto a sessão, o site ou um item carregam, mostra o esqueleto em vez de tela branca
  defaultPendingComponent: EsqueletoTela,
  defaultErrorComponent: TelaErro,
  defaultPendingMs: 150,
  defaultPendingMinMs: 300,
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange storageKey="tipobox-tema">
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
)
