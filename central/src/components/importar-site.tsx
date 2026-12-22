import { useState, type FormEvent } from "react"
import { useRouter } from "@tanstack/react-router"
import { useServerFn } from "@tanstack/react-start"
import { FolderInputIcon } from "lucide-react"
import { toast } from "sonner"
import { importarSite } from "@/lib/api"
import type { SiteEntregue } from "@/lib/sites.server"
import { noApp } from "@/lib/app"
import { registrarSite, sitesDb } from "@/lib/sites-db"
import { SitePronto } from "@/components/entrega"
import { Progresso, useTarefa } from "@/components/progresso"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

/** Traz um site de outro computador, com tema, conteúdo e fotos. Só no app. */
export function ImportarSite() {
  const router = useRouter()
  const importar = useServerFn(importarSite)
  const { andamento, rodar } = useTarefa("importar")
  const [zip, setZip] = useState<string | null>(null)
  const [slug, setSlug] = useState("")
  const [pronto, setPronto] = useState<SiteEntregue | null>(null)
  const [enviando, setEnviando] = useState(false)
  if (!noApp) return null

  async function escolher() {
    const caminho = await noApp!.escolherZip()
    if (!caminho) return
    // padaria-tipobox-v0.1.7-20261222-….zip → padaria
    setSlug(/([^\\/]+?)-tipobox-v[\d.]+-/.exec(caminho)?.[1] ?? "")
    setPronto(null)
    setZip(caminho)
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    try {
      const r = await rodar((tarefa) => importar({ data: { slug, zip: zip!, tarefa } }))
      // Já pode estar cadastrado com o domínio de produção: aí não mexe
      if (!(await sitesDb().catch(() => [])).some((s) => s.slug === slug)) {
        await registrarSite(slug, r.nome, null).catch((err: Error) => toast.warning("Importado, mas não foi registrado no Supabase: " + err.message))
      }
      setPronto(r)
      router.invalidate()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falhou.")
    } finally {
      setEnviando(false)
    }
  }

  return (
    <>
      <Button variant="outline" onClick={escolher}><FolderInputIcon /> Importar zip</Button>
      <Dialog open={!!zip} onOpenChange={(v) => { if (!v && !enviando) setZip(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Importar site</DialogTitle>
            <DialogDescription className="break-all">{zip?.split(/[\\/]/).pop()}</DialogDescription>
          </DialogHeader>
          {pronto ? (
            <SitePronto r={pronto} />
          ) : andamento ? <Progresso tipo="importar" andamento={andamento} /> : (
            <form id="importar" onSubmit={enviar} className="space-y-2">
              <Label htmlFor="islug">Pasta (slug)</Label>
              <Input id="islug" value={slug} onChange={(e) => setSlug(e.target.value)} pattern="[a-z0-9][a-z0-9\-]{1,40}" required autoFocus />
              <p className="text-xs text-muted-foreground">Vêm o tema, os textos e as fotos. As contas do site não vêm: uma nova é criada aqui.</p>
            </form>
          )}
          <DialogFooter>
            {pronto ? <Button variant="outline" onClick={() => setZip(null)}>Fechar</Button> : <Button type="submit" form="importar" disabled={enviando}>{enviando ? "Importando…" : "Importar"}</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
