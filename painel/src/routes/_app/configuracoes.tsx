import { createFileRoute } from "@tanstack/react-router"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState, type FormEvent, type ReactNode } from "react"
import { ImageIcon } from "lucide-react"
import { toast } from "sonner"
import { api, ErroApi, type Configuracoes } from "@/lib/api"
import { qConfiguracoes, qSite } from "@/lib/consultas"
import { COMPARTILHAR, ICONE } from "@/lib/ajustar-imagem"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { CampoImagem } from "@/components/campo-imagem"

export const Route = createFileRoute("/_app/configuracoes")({ component: Tela })

type Valores = Configuracoes["valores"]

function Tela() {
  const { data, isLoading } = useQuery(qConfiguracoes)
  return (
    <div className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-semibold">Configurações</h1>
      <p className="mt-1 text-sm text-muted-foreground">Dados do site e como ele aparece no Google e nas redes sociais.</p>
      {isLoading ? (
        <div className="mt-8 space-y-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : !data ? (
        <p className="mt-8 text-sm text-destructive">Não foi possível abrir as configurações. Recarregue a página.</p>
      ) : <Formulario dados={data} />}
    </div>
  )
}

function Formulario({ dados }: { dados: Configuracoes }) {
  const qc = useQueryClient()
  const [v, setV] = useState<Valores>(dados.valores)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)
  const mudar = (parte: Partial<Valores>) => setV((a) => ({ ...a, ...parte }))
  const mudou = JSON.stringify(v) !== JSON.stringify(dados.valores)

  const titulo = v.seo_titulo.trim() || dados.padrao.titulo
  const descricao = v.seo_descricao.trim() || dados.padrao.descricao
  const dominio = new URL(dados.url, location.origin).host

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setSalvando(true)
    setErros({})
    try {
      const r = await api.salvarConfiguracoes(v)
      qc.setQueryData(qConfiguracoes.queryKey, r)
      setV(r.valores)
      qc.invalidateQueries({ queryKey: qSite.queryKey })
      toast.success("Configurações salvas.")
    } catch (err) {
      if (err instanceof ErroApi) setErros(err.erros)
      toast.error(err instanceof ErroApi ? err.message : "Não foi possível salvar.")
    } finally {
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={salvar} className="mt-8" noValidate>
      <div className="space-y-10">
        <Secao titulo="Site">
          <Campo id="nome" rotulo="Nome do site" erro={erros.nome}>
            <Input id="nome" value={v.nome} onChange={(e) => mudar({ nome: e.target.value })} maxLength={80} aria-invalid={!!erros.nome} />
          </Campo>
          {dados.tem.email && (
            <Campo id="email" rotulo="E-mail de contato" ajuda="Aparece no site para os visitantes." erro={erros.email}>
              <Input id="email" type="email" value={v.email} onChange={(e) => mudar({ email: e.target.value })} aria-invalid={!!erros.email} />
            </Campo>
          )}
          {dados.tem.cor && (
            <Campo id="cor" rotulo="Cor de destaque" ajuda="Usada nos botões e nos detalhes." erro={erros.cor}>
              <div className="flex items-center gap-2">
                <input type="color" aria-label="Escolher a cor" value={/^#[0-9a-f]{6}$/i.test(v.cor) ? v.cor : "#000000"} onChange={(e) => mudar({ cor: e.target.value })} className="h-8 w-12 cursor-pointer rounded-lg border bg-transparent p-1" />
                <Input id="cor" value={v.cor} onChange={(e) => mudar({ cor: e.target.value })} maxLength={7} spellCheck={false} className="w-28" aria-invalid={!!erros.cor} />
              </div>
            </Campo>
          )}
          <Campo rotulo="Ícone da aba do navegador" ajuda="Uma imagem quadrada, de preferência PNG com fundo transparente. Sem ela, vale o ícone original do site." erro={erros.icone}>
            <CampoImagem ajuste={ICONE} valor={v.icone} onChange={(icone) => mudar({ icone })} />
          </Campo>
        </Secao>

        <Secao titulo="Google" texto="Vale para a página inicial. Páginas e posts têm os próprios campos na tela de edição.">
          <Campo id="seo_titulo" rotulo="Título" contador={[v.seo_titulo.length, 60]}>
            <Input id="seo_titulo" value={v.seo_titulo} placeholder={dados.padrao.titulo} onChange={(e) => mudar({ seo_titulo: e.target.value })} maxLength={120} />
          </Campo>
          <Campo id="seo_descricao" rotulo="Descrição (meta description)" contador={[v.seo_descricao.length, 160]}>
            <Textarea id="seo_descricao" value={v.seo_descricao} placeholder={dados.padrao.descricao} onChange={(e) => mudar({ seo_descricao: e.target.value })} maxLength={300} rows={3} />
          </Campo>
          <Previa rotulo="Como pode aparecer no Google">
            <p className="truncate text-xs text-muted-foreground">{dominio}</p>
            <p className="mt-1 line-clamp-1 text-lg text-[#1a0dab] dark:text-[#8ab4f8]">{titulo}</p>
            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{descricao}</p>
          </Previa>
          <div className="flex items-center justify-between gap-4 rounded-lg border p-4">
            <div>
              <Label htmlFor="indexar">Aparecer no Google</Label>
              <p className="text-sm text-muted-foreground">Desligue enquanto o site não estiver pronto. Pode levar dias para o Google perceber a mudança.</p>
            </div>
            <Switch id="indexar" checked={v.indexar} onCheckedChange={(indexar) => mudar({ indexar })} />
          </div>
          <Campo id="google" rotulo="Verificação do Google Search Console" ajuda="Opcional. Cole a tag que o Google mostra em “Tag HTML”." erro={erros.google}>
            <Input id="google" value={v.google} onChange={(e) => mudar({ google: e.target.value })} spellCheck={false} aria-invalid={!!erros.google} />
          </Campo>
        </Secao>

        <Secao titulo="Redes sociais" texto="A imagem que aparece quando alguém manda o link no WhatsApp, Facebook, LinkedIn ou X.">
          <Campo rotulo="Imagem de compartilhamento" ajuda="Ela é ajustada para 1200 × 630, cortando as sobras. Deixe o importante no centro." erro={erros.imagem}>
            <CampoImagem ajuste={COMPARTILHAR} valor={v.imagem} onChange={(imagem) => mudar({ imagem })} />
          </Campo>
          <Previa rotulo="Como pode aparecer ao compartilhar" semMargem>
            {v.imagem
              ? <img src={v.imagem} alt="" className="aspect-[1200/630] w-full object-cover" />
              : <div className="grid aspect-[1200/630] w-full place-items-center bg-muted text-muted-foreground"><ImageIcon className="size-6" aria-label="Sem imagem" /></div>}
            <div className="border-t p-3">
              <p className="line-clamp-1 font-medium">{titulo}</p>
              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{descricao}</p>
              <p className="mt-1 truncate text-xs text-muted-foreground">{dominio}</p>
            </div>
          </Previa>
          <p className="text-sm text-muted-foreground">As redes guardam a imagem antiga por um tempo. Um link que você já mandou pode demorar para mudar.</p>
        </Secao>
      </div>

      <div className="sticky bottom-0 mt-8 flex items-center justify-end gap-3 border-t bg-background py-4">
        {mudou && <span className="text-sm text-muted-foreground">Alterações não salvas</span>}
        <Button type="submit" disabled={salvando || !mudou}>{salvando ? "Salvando…" : "Salvar"}</Button>
      </div>
    </form>
  )
}

function Secao({ titulo, texto, children }: { titulo: string; texto?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-medium">{titulo}</h2>
      {texto && <p className="mt-1 text-sm text-muted-foreground">{texto}</p>}
      <div className="mt-4 space-y-6">{children}</div>
    </section>
  )
}

function Campo({ id, rotulo, ajuda, erro, contador, children }: { id?: string; rotulo: string; ajuda?: string; erro?: string; contador?: [number, number]; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-4">
        <Label htmlFor={id}>{rotulo}</Label>
        {contador && contador[0] > 0 && (
          <span className={"text-xs tabular-nums " + (contador[0] > contador[1] ? "text-destructive" : "text-muted-foreground")}>
            {contador[0]}/{contador[1]}{contador[0] > contador[1] && ", pode ser cortado"}
          </span>
        )}
      </div>
      {children}
      {ajuda && <p className="text-sm text-muted-foreground">{ajuda}</p>}
      {erro && <p className="text-sm text-destructive">{erro}</p>}
    </div>
  )
}

function Previa({ rotulo, semMargem, children }: { rotulo: string; semMargem?: boolean; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-sm text-muted-foreground">{rotulo}</p>
      <div className={"overflow-hidden rounded-xl border " + (semMargem ? "max-w-sm" : "p-4")}>{children}</div>
    </div>
  )
}
