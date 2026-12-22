import { useState, type FormEvent } from "react"
import { useServerFn } from "@tanstack/react-start"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { DownloadIcon, ExternalLinkIcon, GlobeIcon, RefreshCwIcon } from "lucide-react"
import { Giro } from "@/components/giro"
import { toast } from "sonner"
import { gerarAtualizacao, statusProducao } from "@/lib/api"
import { salvarDominio } from "@/lib/sites-db"
import { Badge } from "@/components/ui/badge"
import { Progresso, useTarefa } from "@/components/progresso"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

/** Selo de produção: no ar / fora do ar e a versão. Só observa, nunca liga nem desliga. */
export function SeloProducao({ dominio }: { dominio: string }) {
  const fn = useServerFn(statusProducao)
  const { data, isFetching } = useQuery({
    queryKey: ["producao", dominio],
    queryFn: () => fn({ data: { dominio } }),
    staleTime: 60_000,
    refetchInterval: 120_000,
  })
  if (!data) return <Badge variant="outline"><Giro /> {dominio}</Badge>
  return (
    <Badge variant={data.online ? "default" : "destructive"} title={data.online ? data.ms + " ms" : "erro" in data ? data.erro : "HTTP " + data.status}>
      {isFetching && <Giro />}
      {data.online ? "produção no ar" : "produção fora do ar"}{data.versao ? " · v" + data.versao : ""}
    </Badge>
  )
}

/** Baixa o zip que atualiza o site no ar (painel, núcleo e tema), sem tocar no conteúdo. */
function BotaoAtualizacao({ slug, dominio }: { slug: string; dominio: string }) {
  const fn = useServerFn(gerarAtualizacao)
  const { andamento, rodar } = useTarefa("zip")
  const [gerando, setGerando] = useState(false)
  const [pronto, setPronto] = useState<string | null>(null)

  async function gerar() {
    setGerando(true)
    try {
      const r = await rodar((tarefa) => fn({ data: { slug, url: "https://" + dominio, tarefa } }))
      const bytes = Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0))
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/zip" }))
      const a = document.createElement("a")
      a.href = url
      a.download = r.nome
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      setPronto(r.nome)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falhou.")
    } finally {
      setGerando(false)
    }
  }

  return (
    <div className="space-y-2 border-t pt-4">
      <Button variant="outline" onClick={gerar} disabled={gerando}>
        {gerando ? <Giro /> : <DownloadIcon />} {gerando ? "Gerando…" : "Baixar atualização"}
      </Button>
      {andamento && <Progresso tipo="zip" andamento={andamento} />}
      <p className="text-xs text-muted-foreground">
        {pronto
          ? pronto + " baixado. Na hospedagem, envie para a pasta do site (htdocs ou public_html) e extraia por cima, substituindo os arquivos."
          : "Leva o painel, o núcleo e o tema daqui para o site no ar. Textos, fotos e senhas de lá não mudam."}
      </p>
    </div>
  )
}

export function CartaoProducao({ slug, nome, dominio }: { slug: string; nome: string; dominio: string | null }) {
  const qc = useQueryClient()
  const [valor, setValor] = useState(dominio ?? "")
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const limpo = valor.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "")
    setSalvando(true)
    try {
      await salvarDominio(slug, nome, limpo || null)
      setValor(limpo)
      qc.invalidateQueries({ queryKey: ["sites-db"] })
      toast.success(limpo ? "Domínio de produção salvo." : "Domínio removido.")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falhou.")
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><GlobeIcon className="size-4" /> Produção</CardTitle>
        <CardDescription>O site no ar, em qualquer hospedagem. Salve o domínio para acompanhar e enviar atualizações.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={salvar} className="flex items-end gap-2">
          <div className="flex-1 space-y-2">
            <Label htmlFor="dominio">Domínio</Label>
            <Input id="dominio" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="cliente.com.br" />
          </div>
          <Button type="submit" variant="outline" disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</Button>
        </form>
        {dominio && (
          <div className="flex flex-wrap items-center gap-2">
            <SeloProducao dominio={dominio} />
            <Button variant="ghost" size="sm" onClick={() => qc.invalidateQueries({ queryKey: ["producao", dominio] })}><RefreshCwIcon /> Checar</Button>
            <Button variant="ghost" size="sm" render={<a href={"https://" + dominio} target="_blank" rel="noopener" />}><ExternalLinkIcon /> Site</Button>
            <Button variant="ghost" size="sm" render={<a href={"https://" + dominio + "/tb-admin"} target="_blank" rel="noopener" />}><ExternalLinkIcon /> /tb-admin</Button>
          </div>
        )}
        {dominio && <BotaoAtualizacao slug={slug} dominio={dominio} />}
      </CardContent>
    </Card>
  )
}
