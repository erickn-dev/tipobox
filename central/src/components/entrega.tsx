import type { ReactNode } from "react"
import { CheckCircle2Icon, CopyIcon, ExternalLinkIcon, FolderIcon, LayoutDashboardIcon, TriangleAlertIcon } from "lucide-react"
import { toast } from "sonner"
import { noApp } from "@/lib/app"
import type { SiteEntregue, ZipEntregue } from "@/lib/sites.server"
import { Button } from "@/components/ui/button"

/** O que aparece quando uma tarefa termina: o que ficou pronto, o que copiar e o próximo passo. */
export function Feito({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <CheckCircle2Icon className="mt-0.5 size-5 shrink-0 text-emerald-500" />
      <div className="min-w-0"><p className="font-medium">{titulo}</p>{children && <div className="text-sm break-words text-muted-foreground">{children}</div>}</div>
    </div>
  )
}

/** Uma informação para copiar. */
export function Dado({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex items-center gap-3 px-3 py-2">
      <div className="min-w-0 flex-1"><p className="text-xs text-muted-foreground">{rotulo}</p><p className="truncate text-sm" title={valor}>{valor}</p></div>
      <Button type="button" size="icon-sm" variant="ghost" aria-label={"Copiar " + rotulo.toLowerCase()} title="Copiar" onClick={() => navigator.clipboard.writeText(valor).then(() => toast.success("Copiado."))}><CopyIcon /></Button>
    </div>
  )
}

export function Dados({ titulo, ajuda, children }: { titulo: string; ajuda?: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <div><h3 className="text-sm font-medium">{titulo}</h3>{ajuda && <p className="text-xs text-muted-foreground">{ajuda}</p>}</div>
      <div className="divide-y rounded-lg border">{children}</div>
    </section>
  )
}

/** Os dois acessos de um site publicado: o de quem cuida e o do cliente. */
export function Acessos({ email, senha, convite }: { email: string; senha: string; convite: string }) {
  return (
    <>
      <Dados titulo="Seu acesso ao painel" ajuda="Anote a senha agora: ela não fica guardada.">
        <Dado rotulo="E-mail" valor={email} />
        <Dado rotulo="Senha" valor={senha} />
      </Dados>
      {convite && <Dados titulo="Para o cliente" ajuda="Ele cria a própria senha por este link, que vale 60 dias."><Dado rotulo="Link de primeiro acesso" valor={convite} /></Dados>}
    </>
  )
}

/** Site criado, importado ou trazido do GitHub. */
export function SitePronto({ r }: { r: SiteEntregue }) {
  return (
    <div className="min-w-0 space-y-5">
      {r.erro ? (
        <div className="flex items-start gap-3">
          <TriangleAlertIcon className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div><p className="font-medium">{r.nome} foi criado, mas não ligou</p><p className="text-sm text-muted-foreground">{r.erro}</p></div>
        </div>
      ) : <Feito titulo={r.nome + " está pronto"}>Ligado em {r.url.replace("http://", "")}</Feito>}
      <div className="flex flex-wrap gap-2">
        {!r.erro && <Button render={<a href={r.url} target="_blank" rel="noopener" />}><ExternalLinkIcon /> Ver site</Button>}
        {!r.erro && <Button variant="outline" render={<a href={r.url + "/tb-admin"} target="_blank" rel="noopener" />}><LayoutDashboardIcon /> Abrir painel</Button>}
        {noApp && <Button variant="outline" onClick={() => noApp!.abrirPasta("site", r.slug)}><FolderIcon /> Abrir pasta</Button>}
      </div>
      {r.email && r.senha && (
        <Dados titulo="Acesso ao painel" ajuda="Só vale neste computador.">
          <Dado rotulo="E-mail" valor={r.email} />
          <Dado rotulo="Senha" valor={r.senha} />
        </Dados>
      )}
    </div>
  )
}

/** Zip de instalação: o que fazer com ele e os acessos. */
export function ZipPronto({ r, slug, url }: { r: ZipEntregue; slug: string; url: string }) {
  const passos = ["Na hospedagem, abra a pasta do site (public_html ou htdocs).", "Envie o zip e extraia ali mesmo.", "Abra o site: ele se instala sozinho."]
  return (
    <div className="min-w-0 space-y-5">
      <Feito titulo="Zip pronto"><span className="break-all">{r.nome}</span> ({r.mb} MB)</Feito>
      <div className="flex flex-wrap gap-2">
        {noApp && <Button onClick={() => noApp!.abrirPasta("zips", slug)}><FolderIcon /> Abrir pasta do zip</Button>}
        <Button variant="outline" render={<a href={url} target="_blank" rel="noopener" />}><ExternalLinkIcon /> Abrir o site</Button>
      </div>
      <ol className="space-y-2 text-sm">
        {passos.map((p, i) => <li key={p} className="flex gap-3"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-muted text-xs tabular-nums">{i + 1}</span>{p}</li>)}
      </ol>
      {!noApp && <Dados titulo="Arquivo"><Dado rotulo="Onde está" valor={r.arquivo} /></Dados>}
      <Acessos email={r.email} senha={r.senha} convite={r.convite} />
    </div>
  )
}
