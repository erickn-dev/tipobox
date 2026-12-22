import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { DownloadIcon, Loader2Icon, RefreshCwIcon } from "lucide-react"
import { toast } from "sonner"
import { api } from "@/lib/api"
import { qSessao, qVersao } from "@/lib/consultas"
import { Button } from "@/components/ui/button"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog"

/** Versão do TipoBox no pé do menu. Para o suporte, procura e instala a versão nova (Releases no GitHub). */
export function AvisoAtualizacao() {
  const qc = useQueryClient()
  const { data } = useQuery(qVersao)
  const { data: sessao } = useQuery(qSessao)
  const [procurando, setProcurando] = useState(false)
  const [atualizando, setAtualizando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  if (!data) return null

  async function procurar() {
    setProcurando(true)
    try {
      const v = await api.versaoAgora()
      qc.setQueryData(qVersao.queryKey, v)
      if (v.erro) toast.error(v.erro)
      else if (!v.disponivel) toast.success("O TipoBox está na última versão.")
    } catch {
      toast.error("Não foi possível procurar agora.")
    } finally {
      setProcurando(false)
    }
  }

  async function atualizar() {
    setAtualizando(true)
    setErro(null)
    try {
      const { versao } = await api.atualizar()
      // A primeira visita depois da troca termina o serviço; recarrega quando o site responder com a versão nova
      for (let i = 0; i < 15; i++) {
        await new Promise((r) => setTimeout(r, 1500))
        const s = await api.sessao().catch(() => null)
        if (s?.versao === versao) return location.reload()
      }
      setErro("Os arquivos foram trocados, mas o site ainda não respondeu com a versão nova. Recarregue a página em um minuto.")
    } catch (e) {
      setErro((e as Error).message)
    }
    setAtualizando(false)
  }

  if (!data.disponivel) {
    return (
      <div className="flex items-center justify-between px-3 text-xs text-muted-foreground">
        TipoBox {data.atual}
        {sessao?.usuario?.papel === "suporte" && (
          <Button variant="ghost" size="icon-sm" onClick={procurar} disabled={procurando} title="Procurar atualização" aria-label="Procurar atualização">
            <RefreshCwIcon className={procurando ? "animate-spin" : ""} />
          </Button>
        )}
      </div>
    )
  }
  return (
    <Dialog onOpenChange={() => setErro(null)}>
      <DialogTrigger render={<Button variant="outline" size="sm" className="w-full justify-start" />}>
        <DownloadIcon /> Atualizar para {data.ultima}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova versão: {data.ultima}</DialogTitle>
          <DialogDescription>Você está na {data.atual}. Atualiza o painel e o sistema; o visual, os textos e as fotos do site não mudam.</DialogDescription>
        </DialogHeader>
        <pre className="max-h-72 overflow-auto rounded-md bg-muted p-3 font-sans text-sm whitespace-pre-wrap">{data.changelog || "Sem notas."}</pre>
        {erro && <p className="text-sm text-destructive">{erro}</p>}
        <DialogFooter>
          <Button onClick={atualizar} disabled={atualizando}>
            {atualizando ? <Loader2Icon className="animate-spin" /> : <DownloadIcon />} {atualizando ? "Atualizando, não feche…" : "Atualizar agora"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
