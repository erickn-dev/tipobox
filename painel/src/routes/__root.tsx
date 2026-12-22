import { Outlet, createRootRouteWithContext } from "@tanstack/react-router"
import type { QueryClient } from "@tanstack/react-query"
import { Toaster } from "@/components/ui/sonner"
import { Carregando } from "@/components/carregando"

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Primeira carga (checando a sessão): tela cheia
  pendingComponent: () => <Carregando texto="Carregando o painel…" telaCheia />,
  component: () => (
    <>
      <Outlet />
      <Toaster position="bottom-center" />
    </>
  ),
})
