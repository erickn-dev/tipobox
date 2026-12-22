import { CopyIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

/** O instalador faz perguntas e pede a senha da VPS, então roda no terminal: aqui só entrega o comando. */
export function InstalarVps({ slug, aberto, onAberto }: { slug: string; aberto: boolean; onAberto: (v: boolean) => void }) {
  const comando = "bin/tipobox vps " + slug
  return (
    <Dialog open={aberto} onOpenChange={onAberto}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Instalar numa VPS</DialogTitle>
          <DialogDescription>Para Ubuntu ou Debian. Rode no terminal, na pasta do TipoBox. Ele gera o zip, envia por SSH e pergunta banco, servidor web, HTTPS, firewall e backup.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2 rounded-lg bg-muted py-1.5 pr-1.5 pl-3">
          <code className="min-w-0 flex-1 truncate text-sm">{comando}</code>
          <Button variant="ghost" size="icon-sm" aria-label="Copiar comando" title="Copiar"
            onClick={() => navigator.clipboard.writeText(comando).then(() => toast.success("Copiado."), () => toast.error("Não consegui copiar."))}><CopyIcon /></Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
