import { useEffect, useState, type FormEvent, type ReactNode } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { useServerFn } from "@tanstack/react-start"
import { useQueryClient } from "@tanstack/react-query"
import { CopyIcon, ExternalLinkIcon, RefreshCwIcon } from "lucide-react"
import { toast } from "sonner"
import { conectarGithub, loginGithub, mudarPhp } from "@/lib/api"
import { useContas } from "@/lib/contas"
import { noApp } from "@/lib/app"
import { EsqueletoLinhas } from "@/components/esqueleto"
import { Giro } from "@/components/giro"
import { TrocarSupabase } from "@/components/supabase"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export const Route = createFileRoute("/_app/configuracoes")({ component: Configuracoes })

const PAGINA = "https://github.com/login/device"

function Configuracoes() {
  const qc = useQueryClient()
  const { data: c, error, isFetching, refetch } = useContas()

  return (
    <div className="mx-auto max-w-3xl p-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Configurações</h1>
          <p className="text-muted-foreground">O que a central usa neste computador.</p>
        </div>
        <Button variant="outline" disabled={isFetching} onClick={() => refetch()}>{isFetching ? <Giro /> : <RefreshCwIcon />} Conferir</Button>
      </div>
      {error ? <p role="alert" className="rounded-xl border border-destructive/50 p-6 text-destructive">{error.message}</p>
        : !c ? <EsqueletoLinhas linhas={4} className="h-20" />
        : (
          <div className="divide-y rounded-xl border">
            <Item nome="GitHub" ok={!!c.conta} estado={c.conta ? "Conectado" : c.programaGithub ? "Não conectado" : "Falta o programa"}>
              {c.conta && (
                <a href={"https://github.com/" + c.conta.login} target="_blank" rel="noreferrer" className="flex w-fit items-center gap-3 rounded-md hover:underline">
                  <img src={c.conta.foto} alt="" className="size-9 rounded-full bg-muted" />
                  <span className="text-sm"><span className="block font-medium">{c.conta.nome || c.conta.login}</span><span className="text-muted-foreground">@{c.conta.login}</span></span>
                </a>
              )}
              {c.programaGithub ? <Conectar trocar={!!c.conta} aoConectar={() => { qc.invalidateQueries({ queryKey: ["contas"] }); qc.removeQueries({ queryKey: ["github-sites"] }) }} />
                : c.instalado ? <Conexoes texto="Baixar em Conexões" />
                : <Comando texto="sudo apt install gh" />}
            </Item>
            <Item nome="Git" ok={!!c.git} estado={c.git ? "Versão " + c.git : "Falta instalar"}>
              <p className="text-sm text-muted-foreground">
                {!c.git ? "Necessário para guardar e trazer sites pelo GitHub."
                  : c.gitUsaConta ? <>Envia os sites pela conta <span className="font-medium text-foreground">@{c.conta?.login}</span>.</>
                  : c.conta ? <span className="text-destructive">Não conseguiu usar a conta do GitHub. Conecte de novo.</span>
                  : "Falta conectar o GitHub para enviar os sites."}
              </p>
              {!c.git && (c.windows
                ? <Button variant="outline" size="sm" render={<a href="https://git-scm.com/download/win" target="_blank" rel="noreferrer" />}><ExternalLinkIcon /> Baixar o Git</Button>
                : <Comando texto="sudo apt install git" />)}
            </Item>
            <Item nome="PHP" ok={!!c.php && !c.php.includes("sem SQLite")} estado={c.php ?? "Falta instalar"}>
              <p className="text-sm text-muted-foreground">Roda os sites neste computador.</p>
              {!c.instalado && <TrocarPhp />}
            </Item>
            <Item nome="Supabase" ok={!!c.supabase} opcional estado={c.supabase ? "Projeto definido" : "Opcional"}>
              <p className="text-sm text-muted-foreground">{c.supabase ? c.supabase + ". " : ""}Só para a lista de sites da aba Produção.</p>
              {c.instalado ? <Conexoes texto={c.supabase ? "Trocar Supabase" : "Conectar Supabase"} /> : <TrocarSupabase texto={c.supabase ? "Trocar Supabase" : "Conectar Supabase"} />}
            </Item>
          </div>
        )}
    </div>
  )
}

function Item({ nome, ok, estado, opcional, children }: { nome: string; ok: boolean; estado: string; opcional?: boolean; children: ReactNode }) {
  return (
    <section className="space-y-3 p-5">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-medium">{nome}</h2>
        <span className="flex items-center gap-2 text-sm text-muted-foreground"><span className={"size-2 rounded-full " + (ok ? "bg-emerald-500" : opcional ? "bg-muted-foreground/50" : "bg-destructive")} />{estado}</span>
      </div>
      {children}
    </section>
  )
}

const Conexoes = ({ texto }: { texto: string }) => noApp ? <Button variant="outline" size="sm" onClick={() => noApp!.abrirConexoes()}>{texto}</Button> : null

function Comando({ texto }: { texto: string }) {
  return (
    <div className="flex items-center gap-2">
      <code className="rounded-md bg-muted px-3 py-1.5 text-sm">{texto}</code>
      <Button variant="ghost" size="icon-sm" aria-label="Copiar comando" title="Copiar" onClick={() => navigator.clipboard.writeText(texto).then(() => toast.success("Copiado."))}><CopyIcon /></Button>
    </div>
  )
}

function TrocarPhp() {
  const mudar = useServerFn(mudarPhp)
  const [aberto, setAberto] = useState(false)
  const [ocupado, setOcupado] = useState(false)

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setOcupado(true)
    try {
      const r = await mudar({ data: { programa: String(new FormData(e.currentTarget).get("programa") ?? "") } })
      toast.success("Usando o PHP " + r.versao + ". Vale para os próximos sites ligados.")
      setTimeout(() => location.reload(), 4000)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falhou.")
      setOcupado(false)
    }
  }

  if (!aberto) return <Button variant="outline" size="sm" onClick={() => setAberto(true)}>Trocar PHP</Button>
  return (
    <form onSubmit={enviar} className="space-y-3 rounded-lg bg-muted/50 p-4">
      <div className="space-y-2"><Label htmlFor="programa">Caminho do programa</Label><Input id="programa" name="programa" placeholder="/usr/bin/php8.3" autoFocus /></div>
      <p className="text-xs text-muted-foreground">Vazio volta para o PHP padrão do computador.</p>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={ocupado}>{ocupado && <Giro />} Conferir e trocar</Button>
        <Button type="button" size="sm" variant="ghost" disabled={ocupado} onClick={() => setAberto(false)}>Cancelar</Button>
      </div>
    </form>
  )
}

/** Login pelo código do GitHub: a senha nunca passa pela central. */
function Conectar({ trocar, aoConectar }: { trocar: boolean; aoConectar: () => void }) {
  const comecar = useServerFn(conectarGithub)
  const andamento = useServerFn(loginGithub)
  const [codigo, setCodigo] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    if (!codigo) return
    const t = setInterval(async () => {
      const r = await andamento({ data: {} }).catch(() => "esperando" as const)
      if (r === "esperando") return
      clearInterval(t)
      setCodigo(null)
      if (r === "ok") { toast.success("GitHub conectado."); aoConectar() }
      else toast.error("O GitHub não confirmou a conexão. Tente de novo.")
    }, 2500)
    return () => clearInterval(t)
  }, [codigo]) // eslint-disable-line react-hooks/exhaustive-deps

  async function conectar() {
    setOcupado(true)
    try { setCodigo((await comecar()).codigo) }
    catch (e) { toast.error(e instanceof Error ? e.message : "Falhou.") }
    finally { setOcupado(false) }
  }

  if (codigo) return (
    <div className="space-y-3 rounded-lg bg-muted p-4 text-sm">
      <p>Abra o GitHub, entre na conta que quer usar e digite este código:</p>
      <p className="font-mono text-2xl font-semibold tracking-widest select-all">{codigo}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => { void navigator.clipboard.writeText(codigo).catch(() => {}); window.open(PAGINA, "_blank") }}><ExternalLinkIcon /> Copiar e abrir o GitHub</Button>
        <Button size="sm" variant="ghost" onClick={() => { setCodigo(null); void andamento({ data: { cancelar: true } }) }}>Cancelar</Button>
        <span className="ml-auto flex items-center gap-2 text-muted-foreground"><Giro /> Esperando você confirmar</span>
      </div>
    </div>
  )
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button size="sm" variant={trocar ? "outline" : "default"} disabled={ocupado} onClick={conectar}>{ocupado && <Giro />} {trocar ? "Trocar conta" : "Conectar GitHub"}</Button>
      {trocar && <span className="text-xs text-muted-foreground">Troca a conta do GitHub usada neste computador, também fora da central.</span>}
    </div>
  )
}
