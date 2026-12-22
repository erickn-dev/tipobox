import { useState, type FormEvent } from "react"
import { useNavigate, useRouter } from "@tanstack/react-router"
import { useServerFn } from "@tanstack/react-start"
import { useQueryClient } from "@tanstack/react-query"
import { Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { apagarSiteLocal } from "@/lib/api"
import { esquecerSeSemProducao } from "@/lib/sites-db"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

/** Sem "aberto", mostra o próprio botão. Apaga a cópia local (pasta central/clientes/<slug> + banco local). O site em produção continua no ar. */
export function ApagarSite({ slug, temProducao, aberto, onAberto }: { slug: string; temProducao: boolean; aberto?: boolean; onAberto?: (v: boolean) => void }) {
  const fn = useServerFn(apagarSiteLocal)
  const navigate = useNavigate()
  const router = useRouter()
  const qc = useQueryClient()
  const [confirmar, setConfirmar] = useState("")
  const [enviando, setEnviando] = useState(false)

  async function apagar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    try {
      await fn({ data: { slug, confirmar } })
      await esquecerSeSemProducao(slug).catch(() => false)
      qc.invalidateQueries({ queryKey: ["sites-db"] })
      toast.success("Site local apagado.")
      router.invalidate()
      navigate({ to: "/" })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falhou.")
      setEnviando(false)
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => { setConfirmar(""); onAberto?.(v) }}>
      {aberto === undefined && (
        <DialogTrigger render={<Button variant="ghost" size="icon-xs" className="text-destructive" aria-label="Apagar site local" title="Apagar site local" />}><Trash2Icon /></DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Apagar o site local?</DialogTitle>
          <DialogDescription>
            Apaga a pasta <code>{slug}</code> e o banco local, com todo o conteúdo de desenvolvimento. Não dá para desfazer.
            {temProducao ? " O site em produção não é tocado e continua sendo acompanhado aqui." : ""}
          </DialogDescription>
        </DialogHeader>
        <form id="apagar" onSubmit={apagar} className="space-y-2">
          <Label htmlFor="confirmar">Digite <strong>{slug}</strong> para confirmar</Label>
          <Input id="confirmar" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} autoComplete="off" />
        </form>
        <DialogFooter>
          <Button type="submit" form="apagar" variant="destructive" disabled={enviando || confirmar !== slug}>{enviando ? "Apagando…" : "Apagar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
