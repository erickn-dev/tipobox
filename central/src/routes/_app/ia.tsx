import { useState } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { useServerFn } from "@tanstack/react-start"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { CopyIcon } from "lucide-react"
import { toast } from "sonner"
import { ligarIa, verIa } from "@/lib/api"
import { EsqueletoLinhas } from "@/components/esqueleto"
import { Giro } from "@/components/giro"
import { Button } from "@/components/ui/button"

export const Route = createFileRoute("/_app/ia")({ component: Ia })

const EXEMPLOS = [
  "Crie um site no TipoBox para uma padaria chamada Pão da Vila, com cardápio e horário de funcionamento.",
  "Liste meus sites do TipoBox, escolha comigo um deles e reescreva os textos da página inicial para ficarem mais diretos.",
  "Adicione uma seção de depoimentos no site que estou fazendo, e deixe o cliente reordenar pelo painel.",
]
const ACOES: Record<string, string> = {
  guia: "Leu o guia", listar_sites: "Listou os sites", ver_site: "Consultou o site", listar_modelos: "Viu os modelos", criar_site: "Criou um site",
  ligar_site: "Ligou o site", desligar_site: "Desligou o site", listar_itens: "Leu o conteúdo", salvar_item: "Salvou um item", arquivar_item: "Arquivou um item",
  ordenar_itens: "Reordenou itens", ver_pagina: "Leu a página", salvar_pagina: "Mudou a página", enviar_imagem: "Enviou uma imagem",
}
const hora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" })
const copiar = (texto: string) => navigator.clipboard.writeText(texto).then(() => toast.success("Copiado."), () => toast.error("Não consegui copiar."))

function Ia() {
  const qc = useQueryClient()
  const ver = useServerFn(verIa)
  const ligar = useServerFn(ligarIa)
  const [mudando, setMudando] = useState<string | null>(null)
  const { data, error } = useQuery({ queryKey: ["ia"], queryFn: () => ver(), refetchInterval: 10_000, retry: false })

  async function mudar(programa: "claude" | "opencode" | "cursor", nome: string, sim: boolean) {
    setMudando(programa)
    try {
      qc.setQueryData(["ia"], await ligar({ data: { programa, ligar: sim } }))
      toast.success(sim ? nome + " conectado. Abra uma conversa nova nele para usar." : nome + " desconectado.")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falhou.")
    } finally {
      setMudando(null)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8 p-8">
      <div>
        <h1 className="text-2xl font-semibold">IA</h1>
        <p className="text-muted-foreground">Conecte a sua IA e peça sites conversando. Ela já recebe as regras do TipoBox. A central precisa estar aberta.</p>
      </div>

      {error ? <p role="alert" className="rounded-xl border border-destructive/50 p-6 text-destructive">{error.message}</p> : (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Programas</h2>
          {!data ? <EsqueletoLinhas linhas={3} className="h-16" /> : (
            <div className="divide-y rounded-xl border">
              {data.programas.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <p className="font-medium">{p.nome}</p>
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span className={"size-2 rounded-full " + (p.conectado ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                      {p.conectado ? "Conectado" : p.instalado ? "Não conectado" : "Não encontrei neste computador"}
                    </p>
                  </div>
                  {(p.instalado || p.conectado) && (
                    <Button size="sm" variant={p.conectado ? "outline" : "default"} disabled={!!mudando} onClick={() => mudar(p.id, p.nome, !p.conectado)}>
                      {mudando === p.id && <Giro />} {p.conectado ? "Desconectar" : "Conectar"}
                    </Button>
                  )}
                </div>
              ))}
              <div className="flex items-center justify-between gap-4 p-4">
                <div>
                  <p className="font-medium">Outra IA</p>
                  <p className="text-sm text-muted-foreground">Qualquer programa que aceite MCP por HTTP. A configuração leva uma chave: não publique.</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => copiar(data.outra)}><CopyIcon /> Copiar</Button>
              </div>
            </div>
          )}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">O que pedir</h2>
        <ul className="divide-y rounded-xl border text-sm">
          {EXEMPLOS.map((t) => (
            <li key={t} className="flex items-center justify-between gap-4 p-4">
              {t}
              <Button variant="ghost" size="icon-sm" aria-label="Copiar pedido" title="Copiar" onClick={() => copiar(t)}><CopyIcon /></Button>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">A IA cria sites, liga, desliga, troca textos e fotos e muda o visual. Publicar, apagar um site e guardar no GitHub continuam só com você.</p>
      </section>

      {!!data?.usos.length && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Últimas ações</h2>
          <ul className="divide-y rounded-xl border text-sm">
            {data.usos.map((u) => (
              <li key={u.quando + u.ferramenta} className="flex items-center justify-between gap-4 px-4 py-2.5">
                <span>{ACOES[u.ferramenta] ?? u.ferramenta}{u.site && <span className="text-muted-foreground"> · {u.site}</span>}{!u.ok && <span className="text-destructive"> · não deu certo</span>}</span>
                <time className="text-muted-foreground tabular-nums">{hora.format(u.quando)}</time>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
