import { useState } from "react"
import { Link } from "@tanstack/react-router"
import { ArrowLeftIcon, ChevronDownIcon, CloudUploadIcon, EllipsisIcon, ExternalLinkIcon, FileArchiveIcon, FolderIcon, LayoutDashboardIcon, PlayIcon, RocketIcon, ServerIcon, SquareIcon, Trash2Icon } from "lucide-react"
import { useServerFn } from "@tanstack/react-start"
import { toast } from "sonner"
import { guardarGithub } from "@/lib/api"
import { useNoAr } from "@/components/botao-no-ar"
import { ApagarSite } from "@/components/apagar-site"
import { GerarZip } from "@/components/gerar-zip"
import { InstalarVps } from "@/components/instalar-vps"
import { PublicarHostinger } from "@/components/publicar-hostinger"
import { noApp } from "@/lib/app"
import { Giro } from "@/components/giro"
import { Progresso, useTarefa } from "@/components/progresso"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

interface Props { slug: string; nome: string; url: string; noAr: boolean; local: boolean; dominio: string | null }

/** Topo da página do site: abrir à esquerda da ação principal (Publicar); o que é raro fica nos três pontos. */
export function CabecalhoSite({ slug, nome, url, noAr, local, dominio }: Props) {
  const [janela, setJanela] = useState<"hostinger" | "zip" | "vps" | "apagar" | null>(null)
  const { ocupado, alternar } = useNoAr(slug, noAr)
  const controle = (qual: NonNullable<typeof janela>) => ({ aberto: janela === qual, onAberto: (v: boolean) => setJanela(v ? qual : null) })
  const guardarFn = useServerFn(guardarGithub)
  const { andamento, rodar } = useTarefa("guardar")
  const [verGuardar, setVerGuardar] = useState(false)
  const [guardando, setGuardando] = useState(false)
  async function guardar() {
    setGuardando(true)
    setVerGuardar(true)
    try {
      const r = await rodar((tarefa) => guardarFn({ data: { slug, tarefa } }))
      toast.success(r.mudou ? "Site guardado no GitHub." : "O GitHub já estava com a última versão.", { action: { label: "Ver", onClick: () => window.open(r.url, "_blank") } })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falhou.")
    } finally {
      setGuardando(false)
      setVerGuardar(false)
    }
  }
  const base = url.replace(/\/$/, "")

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
      <div className="flex min-w-0 items-center gap-2">
        <Button variant="ghost" size="icon" render={<Link to="/" />} aria-label="Voltar"><ArrowLeftIcon /></Button>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold">{nome}</h1>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            {local && (
              <span className="flex shrink-0 items-center gap-1.5 text-foreground">
                <span className={"size-2 rounded-full " + (noAr ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                {noAr ? "Ligado" : "Desligado"}
              </span>
            )}
            <span className="truncate">{slug}</span>
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {local && !noAr ? (
          <Button variant="outline" onClick={alternar} disabled={ocupado}>{ocupado ? <Giro /> : <PlayIcon />} Ligar</Button>
        ) : (
          <>
            <Button variant="outline" render={<a href={base} target="_blank" rel="noopener" />}><ExternalLinkIcon /> Ver site</Button>
            <Button variant="outline" render={<a href={base + "/tb-admin"} target="_blank" rel="noopener" />}><LayoutDashboardIcon /> Painel</Button>
          </>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button />}><RocketIcon /> Publicar <ChevronDownIcon /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onClick={() => setJanela("hostinger")}><RocketIcon /> Publicar na Hostinger</DropdownMenuItem>
            {/* Precisa do terminal do Linux: no app do Windows ainda não */}
            {!noApp && <DropdownMenuItem onClick={() => setJanela("vps")}><ServerIcon /> Instalar numa VPS</DropdownMenuItem>}
            <DropdownMenuItem onClick={() => setJanela("zip")}><FileArchiveIcon /> Gerar zip</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="Mais opções" title="Mais opções" />}>{guardando || (ocupado && noAr) ? <Giro /> : <EllipsisIcon />}</DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {local && noAr && (
              <>
                <DropdownMenuItem onClick={alternar} disabled={ocupado}><SquareIcon /> Desligar site local</DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem onClick={guardar} disabled={guardando}><CloudUploadIcon /> Guardar no GitHub</DropdownMenuItem>
            <DropdownMenuSeparator />
            {noApp && (
              <>
                <DropdownMenuItem onClick={() => noApp!.abrirPasta("site", slug)}><FolderIcon /> Abrir pasta do site</DropdownMenuItem>
                <DropdownMenuItem onClick={() => noApp!.abrirPasta("zips", slug)}><FileArchiveIcon /> Abrir pasta dos zips</DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem variant="destructive" onClick={() => setJanela("apagar")}><Trash2Icon /> Apagar site local</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Fechar não cancela: o envio continua e o aviso aparece no fim */}
      <Dialog open={verGuardar} onOpenChange={setVerGuardar}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Guardar no GitHub</DialogTitle>
            <DialogDescription>Pode fechar esta janela, o envio continua.</DialogDescription>
          </DialogHeader>
          {andamento && <Progresso tipo="guardar" andamento={andamento} />}
        </DialogContent>
      </Dialog>
      <PublicarHostinger slug={slug} nome={nome} dominioAtual={dominio} {...controle("hostinger")} />
      <GerarZip slug={slug} nome={nome} {...controle("zip")} />
      <InstalarVps slug={slug} {...controle("vps")} />
      <ApagarSite slug={slug} temProducao={!!dominio} {...controle("apagar")} />
    </header>
  )
}
