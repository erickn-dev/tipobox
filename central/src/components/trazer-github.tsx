import { useState } from "react"
import { useRouter } from "@tanstack/react-router"
import { useServerFn } from "@tanstack/react-start"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { CloudDownloadIcon } from "lucide-react"
import { toast } from "sonner"
import { listarGithub, trazerGithub } from "@/lib/api"
import type { SiteEntregue } from "@/lib/sites.server"
import { registrarSite, sitesDb } from "@/lib/sites-db"
import { EsqueletoLinhas } from "@/components/esqueleto"
import { Giro } from "@/components/giro"
import { SitePronto } from "@/components/entrega"
import { Progresso, useTarefa } from "@/components/progresso"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

const quando = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeStyle: "short" })

/** Traz para este computador um site guardado no GitHub. */
export function TrazerGithub() {
  const router = useRouter()
  const qc = useQueryClient()
  const listar = useServerFn(listarGithub)
  const trazer = useServerFn(trazerGithub)
  const { andamento, rodar } = useTarefa("trazer")
  const [aberto, setAberto] = useState(false)
  const [trazendo, setTrazendo] = useState<string | null>(null)
  const [pronto, setPronto] = useState<SiteEntregue | null>(null)
  const { data, error, isFetching } = useQuery({ queryKey: ["github-sites"], queryFn: () => listar(), enabled: aberto && !pronto, retry: false, staleTime: 0 })

  async function um(slug: string) {
    setTrazendo(slug)
    try {
      const r = await rodar((tarefa) => trazer({ data: { slug, tarefa } }))
      if (!(await sitesDb().catch(() => [])).some((s) => s.slug === slug)) {
        await registrarSite(slug, r.nome, null).catch((err: Error) => toast.warning("O site veio, mas não foi registrado no Supabase: " + err.message))
      }
      setPronto(r)
      qc.removeQueries({ queryKey: ["github-sites"] })
      router.invalidate()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falhou.")
    } finally {
      setTrazendo(null)
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => { if (trazendo) return; setAberto(v); if (!v) setPronto(null) }}>
      <DialogTrigger render={<Button variant="outline" />}><CloudDownloadIcon /> Trazer do GitHub</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Trazer do GitHub</DialogTitle>
          <DialogDescription>Sites que você guardou e ainda não estão neste computador.</DialogDescription>
        </DialogHeader>
        {pronto ? <SitePronto r={pronto} />
          : andamento ? <Progresso tipo="trazer" andamento={andamento} />
          : error ? <p role="alert" className="text-sm text-destructive">{error.message}</p>
          : !data || (isFetching && !data.length) ? <EsqueletoLinhas linhas={3} className="h-12" />
          : data.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum site novo para trazer. Para guardar um, abra o site e use "Guardar no GitHub".</p>
          : (
            <ul className="max-h-80 divide-y overflow-auto rounded-xl border">
              {data.map((s) => (
                <li key={s.slug} className="flex items-center justify-between gap-3 p-3">
                  <span className="min-w-0"><span className="block truncate font-medium">{s.slug}</span><span className="text-xs text-muted-foreground">{quando.format(new Date(s.em))}</span></span>
                  <Button size="sm" variant="outline" disabled={!!trazendo} onClick={() => um(s.slug)}>{trazendo === s.slug && <Giro />} Trazer</Button>
                </li>
              ))}
            </ul>
          )}
      </DialogContent>
    </Dialog>
  )
}
