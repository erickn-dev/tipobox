import { useEffect, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { DownloadIcon, RefreshCwIcon } from "lucide-react"
import { toast } from "sonner"
import { api } from "@/lib/api"
import { qSessao, qVersao } from "@/lib/consultas"
import { acabouDeAtualizar, atualizar, useAtualizacao } from "@/lib/atualizacao"
import { Giro } from "@/components/giro"
import { BarraAtualizacao } from "@/components/barra-atualizacao"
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
  const { andando } = useAtualizacao()
  useEffect(() => {
    const v = acabouDeAtualizar()
    if (v) setTimeout(() => toast.success("TipoBox atualizado para a versão " + v + "."), 300)
  }, [])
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

  if (!data.disponivel || !data.ultima) {
    return (
      <div className="flex items-center justify-between px-3 text-xs text-muted-foreground">
        TipoBox {data.atual}
        {sessao?.usuario?.papel === "suporte" && (
          <Button variant="ghost" size="icon-sm" onClick={procurar} disabled={procurando} title="Procurar atualização" aria-label="Procurar atualização">
            {procurando ? <Giro /> : <RefreshCwIcon />}
          </Button>
        )}
      </div>
    )
  }
  const ultima = data.ultima
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" size="sm" className="w-full justify-start" />}>
        <DownloadIcon /> Atualizar para {data.ultima}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova versão: {data.ultima}</DialogTitle>
          <DialogDescription>Você está na {data.atual}. Atualiza o painel e o sistema; o visual, os textos e as fotos do site não mudam.</DialogDescription>
        </DialogHeader>
        <pre className="max-h-72 overflow-auto rounded-md bg-muted p-3 font-sans text-sm whitespace-pre-wrap">{data.changelog || "Sem notas."}</pre>
        <BarraAtualizacao />
        <DialogFooter>
          <Button onClick={() => atualizar(ultima)} disabled={andando}><DownloadIcon /> {andando ? "Atualizando…" : "Atualizar agora"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
