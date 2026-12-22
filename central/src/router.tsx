import { createRouter } from "@tanstack/react-router"
import { QueryClient } from "@tanstack/react-query"
import { routeTree } from "./routeTree.gen"
import { EsqueletoTela } from "@/components/esqueleto"
import { TelaErro } from "@/components/tela-erro"

export function getRouter() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000 } } })
  return createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPendingComponent: EsqueletoTela,
    defaultErrorComponent: TelaErro,
    defaultPendingMs: 150,
    defaultPendingMinMs: 300,
  })
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
