import { useEffect, useState, type FormEvent } from "react"
import { useServerFn } from "@tanstack/react-start"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { CheckCircle2Icon, CircleIcon, ExternalLinkIcon, LayoutDashboardIcon, XCircleIcon } from "lucide-react"
import { Giro } from "@/components/giro"
import { toast } from "sonner"
import { emailSuporte, hostingerConfig, publicarHostinger, salvarTokenHostinger, statusPublicacao } from "@/lib/api"
import { registrarPublicacao } from "@/lib/sites-db"
import { Acessos, Feito } from "@/components/entrega"
import { Barra } from "@/components/progresso"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

/** Publica o site na Hostinger sem passo manual: site, banco, arquivos, instalação e conteúdo. */
export function PublicarHostinger({ slug, nome, dominioAtual, aberto, onAberto }: { slug: string; nome: string; dominioAtual: string | null; aberto: boolean; onAberto: (v: boolean) => void }) {
  const qc = useQueryClient()
  const cfgFn = useServerFn(hostingerConfig)
  const tokenFn = useServerFn(salvarTokenHostinger)
  const publicarFn = useServerFn(publicarHostinger)
  const statusFn = useServerFn(statusPublicacao)
  const [token, setToken] = useState("")
  const [plano, setPlano] = useState<string>("")
  const [dominio, setDominio] = useState(dominioAtual ?? "")
  const [email, setEmail] = useState("")
  const [enviando, setEnviando] = useState(false)

  const cfg = useQuery({ queryKey: ["hostinger-config"], queryFn: () => cfgFn(), enabled: aberto })
  const suporteFn = useServerFn(emailSuporte)
  const suporte = useQuery({ queryKey: ["email-suporte"], queryFn: () => suporteFn(), enabled: aberto, staleTime: Infinity })
  useEffect(() => {
    if (!email && suporte.data?.email) setEmail(suporte.data.email)
  }, [suporte.data])
  const status = useQuery({
    queryKey: ["publicacao", slug],
    queryFn: () => statusFn({ data: { slug } }),
    enabled: aberto,
    refetchInterval: (q) => (q.state.data?.status === "rodando" ? 2000 : false),
  })
  const job = status.data
  type Etapa = NonNullable<typeof job>["etapas"][number]
  const mostrarProgresso = !!job && (job.status !== "erro" || job.etapas.some((e: Etapa) => e.status !== "pendente"))

  useEffect(() => {
    if (!plano && cfg.data?.planos.length) setPlano(String(cfg.data.planos[0].id))
  }, [cfg.data, plano])

  // Concluiu: registra no Supabase (aba Produção) e no histórico
  useEffect(() => {
    if (job?.status === "ok" && job.resultado) {
      registrarPublicacao(slug, nome, job.resultado.dominio, job.resultado.versao, job.resultado.log.join("\n"))
        .then(() => qc.invalidateQueries({ queryKey: ["sites-db"] }))
        .catch((e: Error) => toast.warning("Publicado, mas não registrei no Supabase: " + e.message))
    }
  }, [job?.status])

  async function salvarToken(e: FormEvent) {
    e.preventDefault()
    try {
      await tokenFn({ data: { token } })
      setToken("")
      cfg.refetch()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falhou.")
    }
  }

  async function publicar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    try {
      await publicarFn({ data: { slug, planoId: Number(plano), dominio: dominio.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, ""), emailAdmin: email } })
      await status.refetch()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falhou.")
    } finally {
      setEnviando(false)
    }
  }


  return (
    <Dialog open={aberto} onOpenChange={onAberto}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Publicar na Hostinger</DialogTitle>
          <DialogDescription>A central cria o site na sua conta, envia tudo e instala.</DialogDescription>
        </DialogHeader>

        {cfg.isLoading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Giro /> Conectando na Hostinger…</p>
        ) : cfg.data && !cfg.data.token ? (
          <form id="token" onSubmit={salvarToken} className="space-y-2">
            <Label htmlFor="token-h">Token da API da Hostinger</Label>
            <Input id="token-h" type="password" value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" required />
            <p className="text-xs text-muted-foreground">
              Gere em <a className="underline" href="https://hpanel.hostinger.com/profile/api" target="_blank" rel="noopener">hPanel → Perfil → API</a>. Fica salvo só nesta máquina, em ~/.tipobox-central/config.json.
            </p>
          </form>
        ) : job && mostrarProgresso ? (
          <div className="space-y-3">
            <Barra rotulo="Publicação" pct={(job.etapas.filter((e: Etapa) => e.status === "ok").length / job.etapas.length) * 100} />
            <ol className="space-y-2 text-sm">
              {job.etapas.map((e: Etapa) => (
                <li key={e.id} className="flex gap-2">
                  {e.status === "ok" ? <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-green-600" />
                    : e.status === "rodando" ? <Giro className="mt-0.5" />
                    : e.status === "erro" ? <XCircleIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
                    : <CircleIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
                  <div className="min-w-0">
                    <div>{e.nome}</div>
                    {e.detalhe && <div className={"break-words text-xs " + (e.status === "erro" ? "text-destructive" : "text-muted-foreground")}>{e.detalhe}</div>}
                  </div>
                </li>
              ))}
            </ol>
            {job.status === "ok" && job.resultado && (
              <div className="space-y-5 border-t pt-4">
                <Feito titulo="Site no ar">{job.resultado.dominio}</Feito>
                <div className="flex flex-wrap gap-2">
                  <Button render={<a href={job.resultado.url} target="_blank" rel="noopener" />}><ExternalLinkIcon /> Ver site</Button>
                  <Button variant="outline" render={<a href={job.resultado.url + "/tb-admin"} target="_blank" rel="noopener" />}><LayoutDashboardIcon /> Abrir painel</Button>
                </div>
                <Acessos email={job.resultado.admin.email} senha={job.resultado.admin.senha} convite={job.resultado.primeiroAcesso} />
              </div>
            )}
            {job.status === "erro" && <p className="text-sm text-destructive">{job.erro}</p>}
          </div>
        ) : (
          <form id="publicar" onSubmit={publicar} className="space-y-4">
            {cfg.data?.erro && <p className="text-sm text-destructive">{cfg.data.erro}</p>}
            <div className="space-y-2">
              <Label>Plano de hospedagem</Label>
              <Select value={plano} onValueChange={(v) => setPlano(String(v))}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Escolha o plano" /></SelectTrigger>
                <SelectContent>
                  {cfg.data?.planos.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.nome} · #{p.id}{p.status ? " · " + p.status : ""}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="dom-h">Domínio</Label>
              <Input id="dom-h" value={dominio} onChange={(e) => setDominio(e.target.value)} placeholder="cliente.com.br" />
              <p className="text-xs text-muted-foreground">Ainda não tem? Deixe vazio e o site ganha um endereço temporário.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email-h">Seu e-mail</Label>
              <Input id="email-h" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <p className="text-xs text-muted-foreground">É a sua conta no painel do site. A senha aparece no fim.</p>
            </div>
          </form>
        )}

        <DialogFooter>
          {cfg.data && !cfg.data.token ? (
            <Button type="submit" form="token">Salvar token</Button>
          ) : job?.status === "rodando" ? (
            <Button disabled><Giro /> Publicando…</Button>
          ) : job?.status === "erro" ? (
            <Button onClick={() => publicarFn({ data: { slug, planoId: Number(plano), dominio: job.dominio ?? dominio, emailAdmin: email || job.resultado?.admin.email || "" } }).then(() => status.refetch()).catch((e: Error) => toast.error(e.message))} disabled={!email}>
              Tentar de novo
            </Button>
          ) : job?.status === "ok" ? (
            <Button onClick={() => onAberto(false)}>Fechar</Button>
          ) : (
            <Button type="submit" form="publicar" disabled={enviando || !plano}>{enviando ? "Começando…" : "Publicar"}</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
