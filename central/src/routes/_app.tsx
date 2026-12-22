import { useEffect } from "react"
import { Link, Outlet, createFileRoute, useRouter } from "@tanstack/react-router"
import { useServerFn } from "@tanstack/react-start"
import { toast } from "sonner"
import { ligarDesligar } from "@/lib/api"
import { GlobeIcon, LaptopIcon, SettingsIcon, SparklesIcon, UserIcon } from "lucide-react"
import { noApp } from "@/lib/app"
import { useContas } from "@/lib/contas"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { SeletorTema } from "@/components/seletor-tema"
import { Carregando } from "@/components/carregando"
import { Logo } from "@/components/logo"
import { AvisoAtualizacao } from "@/components/atualizacao"

export const Route = createFileRoute("/_app")({
  // Tudo aqui depende do computador (sites, app): só no navegador
  ssr: false,
  pendingComponent: () => <Carregando texto="Carregando a central…" telaCheia />,
  component: Layout,
})

/** Foto e nome do GitHub, ou o convite para conectar. */
function Conta() {
  const { data, isLoading } = useContas()
  if (isLoading) return <span className="flex min-w-0 items-center gap-2"><Skeleton className="size-7 shrink-0 rounded-full" /><Skeleton className="h-3 w-16" /></span>
  const c = data?.conta
  return (
    <Link to="/configuracoes" className="flex min-w-0 items-center gap-2 hover:underline">
      {c ? <img src={c.foto} alt="" className="size-7 shrink-0 rounded-full bg-muted" />
        : <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"><UserIcon className="size-4" /></span>}
      {c ? <span className="truncate font-medium">{c.nome || c.login}</span>
        : <span className="min-w-0 leading-tight"><span className="block truncate">Conectar GitHub</span><span className="block text-xs text-muted-foreground">Opcional</span></span>}
    </Link>
  )
}

function Layout() {
  const router = useRouter()
  const alternar = useServerFn(ligarDesligar)

  // "Desligar todos" do ícone perto do relógio (app/bandeja.mjs)
  useEffect(() => noApp?.aoPedirDesligar?.(async (slugs) => {
    const r = await Promise.allSettled(slugs.map((slug) => alternar({ data: { slug, ligar: false } })))
    if (r.some((x) => x.status === "rejected")) toast.error("Não consegui desligar todos os sites.")
    else toast.success(slugs.length === 1 ? "Site desligado." : "Sites desligados.")
    router.invalidate()
  }), [alternar, router])
  const ativo = "bg-accent text-accent-foreground"

  return (
    <div className="flex min-h-svh">
      <aside className="sticky top-0 flex h-svh w-60 shrink-0 flex-col border-r bg-sidebar">
        <div className="flex h-14 items-center gap-2 border-b px-4 font-semibold"><Logo /> Central TipoBox</div>
        <nav className="flex-1 space-y-1 p-2 text-sm">
          <Link to="/" activeOptions={{ exact: true }} activeProps={{ className: ativo }} className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-accent">
            <LaptopIcon className="size-4" /> Desenvolvimento
          </Link>
          <Link to="/ia" activeProps={{ className: ativo }} className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-accent">
            <SparklesIcon className="size-4" /> IA
          </Link>
          <Link to="/producao" activeProps={{ className: ativo }} className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-accent">
            <GlobeIcon className="size-4" /> Produção
          </Link>
        </nav>
        <AvisoAtualizacao />
        <div className="flex items-center justify-between border-t p-2 px-3 text-sm">
          <Conta />
          <div className="flex items-center">
            <Button variant="ghost" size="icon-sm" render={<Link to="/configuracoes" activeProps={{ className: ativo }} />} aria-label="Configurações" title="Configurações"><SettingsIcon /></Button>
            <SeletorTema />
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1"><Outlet /></main>
    </div>
  )
}
