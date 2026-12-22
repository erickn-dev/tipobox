import { Link, Outlet, createFileRoute, redirect, useNavigate } from "@tanstack/react-router"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ArchiveIcon, ExternalLinkIcon, LayoutGridIcon, PanelsTopLeftIcon, LogOutIcon, SettingsIcon, UsersIcon } from "lucide-react"
import { api } from "@/lib/api"
import { qSessao, qSite } from "@/lib/consultas"
import { Button } from "@/components/ui/button"
import { IconeTipo } from "@/components/icone-tipo"
import { AvisoAtualizacao } from "@/components/aviso-atualizacao"
import { Carregando } from "@/components/carregando"
import { SeletorTema } from "@/components/seletor-tema"
import { Logo } from "@/components/logo"
import { urlSite } from "@/lib/url-site"

export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ context }) => {
    const s = await context.queryClient.ensureQueryData(qSessao)
    if (!s.logado) throw redirect({ to: "/login" })
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(qSite),
  // Checando a sessão e lendo o site: tela cheia, igual à do index.html
  pendingComponent: () => <Carregando texto="Carregando o painel…" telaCheia />,
  component: Layout,
})

function Layout() {
  const { data } = useQuery(qSite)
  const { data: sessao } = useQuery(qSessao)
  const qc = useQueryClient()
  const navigate = useNavigate()

  async function sair() {
    await api.logout()
    qc.clear()
    navigate({ to: "/login" })
  }

  const ativo = "bg-accent text-accent-foreground"
  return (
    <div className="flex min-h-svh">
      <aside className="sticky top-0 flex h-svh w-60 shrink-0 flex-col border-r bg-sidebar">
        <div className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <Logo />
          <span className="truncate font-semibold">{data?.site.nome}</span>
        </div>
        {/* Só a lista rola: com muitos tipos, o rodapé continua dentro da tela */}
        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain p-2 text-sm [scrollbar-width:thin]">
          <Link to="/" activeOptions={{ exact: true }} activeProps={{ className: ativo }} className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-accent">
            <LayoutGridIcon className="size-4" /> Início
          </Link>
          {data?.paginas?.map((p) => (
            <Link key={p.id} to="/pagina/$id" params={{ id: p.id }} className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-accent">
              <PanelsTopLeftIcon className="size-4" /> {p.nome}
            </Link>
          ))}
          <p className="px-3 pt-4 pb-1 text-xs text-muted-foreground">Conteúdo</p>
          {data?.tipos.map((t) => (
            <Link key={t.id} to="/conteudo/$tipo" params={{ tipo: t.id }} activeProps={{ className: ativo }} className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-accent">
              <IconeTipo nome={t.icone} className="size-4" /> {t.nome}
            </Link>
          ))}
        </nav>
        <div className="shrink-0 space-y-1 border-t p-2 text-sm">
          <Link to="/usuarios" activeProps={{ className: ativo }} className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-accent">
            <UsersIcon className="size-4" /> Usuários
          </Link>
          <Link to="/arquivo" activeProps={{ className: ativo }} className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-accent">
            <ArchiveIcon className="size-4" /> Arquivo
          </Link>
          <Link to="/configuracoes" activeProps={{ className: ativo }} className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-accent">
            <SettingsIcon className="size-4" /> Configurações
          </Link>
          <a href={urlSite(data?.site.url)} target="_blank" rel="noopener" className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-accent">
            <ExternalLinkIcon className="size-4" /> Ver site
          </a>
          <div className="flex items-center justify-between px-3 py-1">
            <span className="truncate text-xs text-muted-foreground">{sessao?.usuario?.email}</span>
            <div className="flex items-center">
              <SeletorTema />
              <Button variant="ghost" size="icon-sm" onClick={sair} title="Sair" aria-label="Sair">
                <LogOutIcon />
              </Button>
            </div>
          </div>
          <AvisoAtualizacao />
        </div>
      </aside>
      <main className="min-w-0 flex-1">
        <Outlet />
      </main>
    </div>
  )
}
