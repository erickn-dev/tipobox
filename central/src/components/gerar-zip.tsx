import { useEffect, useState, type FormEvent } from "react"
import { useServerFn } from "@tanstack/react-start"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { emailSuporte, gerarPacote } from "@/lib/api"
import type { ZipEntregue } from "@/lib/sites.server"
import { registrarSite } from "@/lib/sites-db"
import { ZipPronto } from "@/components/entrega"
import { Progresso, useTarefa } from "@/components/progresso"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

/** Gera o zip de instalação para subir à mão. */
export function GerarZip({ slug, nome, aberto, onAberto }: { slug: string; nome: string; aberto: boolean; onAberto: (v: boolean) => void }) {
  const qc = useQueryClient()
  const gerar = useServerFn(gerarPacote)
  const { andamento, rodar } = useTarefa("zip")
  const [dominio, setDominio] = useState("")
  const url = (/^https?:\/\//i.test(dominio.trim()) ? "" : "https://") + dominio.trim().replace(/\/+$/, "")
  const [emailAdmin, setEmailAdmin] = useState("")
  const suporteFn = useServerFn(emailSuporte)
  const { data: suporte } = useQuery({ queryKey: ["email-suporte"], queryFn: () => suporteFn(), staleTime: Infinity })
  useEffect(() => {
    if (!emailAdmin && suporte?.email) setEmailAdmin(suporte.email)
  }, [suporte])
  const [pronto, setPronto] = useState<ZipEntregue | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    try {
      setPronto(await rodar((tarefa) => gerar({ data: { slug, url, emailAdmin, tarefa } })))
      // Já aparece em Produção, sem precisar cadastrar o domínio à mão
      await registrarSite(slug, nome, new URL(url).hostname).then(
        () => qc.invalidateQueries({ queryKey: ["sites-db"] }),
        (e: Error) => toast.warning("Zip gerado, mas não registrei em Produção: " + e.message),
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falhou.")
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => { if (enviando) return; onAberto(v); if (!v) setPronto(null) }}>
      <DialogContent className="max-h-[92svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Gerar zip</DialogTitle>
          <DialogDescription>{pronto ? "Agora é só enviar para a hospedagem." : "Para colocar um site novo em qualquer hospedagem."}</DialogDescription>
        </DialogHeader>
        {pronto ? (
          <ZipPronto r={pronto} slug={slug} url={url} />
        ) : andamento ? <Progresso tipo="zip" andamento={andamento} /> : (
          <form id="pacote" onSubmit={enviar} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="url">Domínio do site</Label>
              <Input id="url" value={dominio} onChange={(e) => setDominio(e.target.value)} placeholder="cliente.com.br" pattern="(https?://)?[A-Za-z0-9.\-]+(:[0-9]+)?(/.*)?" required autoFocus />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email-admin">Seu e-mail</Label>
              <Input id="email-admin" type="email" value={emailAdmin} onChange={(e) => setEmailAdmin(e.target.value)} required />
              <p className="text-xs text-muted-foreground">É a sua conta no painel do site. A senha aparece no fim.</p>
            </div>
          </form>
        )}
        {!pronto && (
          <DialogFooter>
            <Button type="submit" form="pacote" disabled={enviando}>{enviando ? "Gerando…" : "Gerar"}</Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
