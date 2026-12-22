import { useQuery } from "@tanstack/react-query"
import { DownloadIcon } from "lucide-react"
import { qVersao } from "@/lib/consultas"
import { atualizar, useAtualizacao } from "@/lib/atualizacao"
import { Button } from "@/components/ui/button"
import { BarraAtualizacao } from "@/components/barra-atualizacao"

/** Alerta da tela inicial quando há versão nova (o servidor só avisa o suporte). */
export function AlertaAtualizacao() {
  const { data } = useQuery(qVersao)
  const { andando, erro } = useAtualizacao()
  if (!data?.disponivel || !data.ultima) return null
  const ultima = data.ultima
  return (
    <section aria-label="Atualização disponível" className="mb-8 rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="font-medium">{andando ? "Atualizando para a versão " : "Atualização disponível: "}{ultima}</h2>
          {data.changelog && <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">{data.changelog}</p>}
        </div>
        {!andando && <Button onClick={() => atualizar(ultima)}><DownloadIcon /> {erro ? "Tentar de novo" : "Atualizar agora"}</Button>}
      </div>
      {(andando || erro) && <div className="mt-4"><BarraAtualizacao /></div>}
    </section>
  )
}
