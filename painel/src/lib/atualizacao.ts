import { useSyncExternalStore } from "react"
import { api, ErroApi, type Versao } from "./api"

/**
 * Cópia da última versão que o navegador consegue ler. Serve quando a hospedagem não alcança o GitHub:
 * o navegador baixa e entrega ao site, que confere a assinatura do mesmo jeito.
 */
const ESPELHO = "https://raw.githubusercontent.com/erickn-dev/tipobox/lancamento/"

class FalhaAoBaixar extends Error {
  message = "Nem o site nem o navegador conseguiram baixar a versão nova. Nada mudou. Tente de novo em alguns minutos."
}

async function doEspelho(arquivo: string) {
  const r = await fetch(ESPELHO + arquivo, { cache: "no-store" }).catch(() => null)
  if (!r?.ok) throw new FalhaAoBaixar()
  return r
}

/** Versão mais nova: pelo servidor ou, se ele não conseguir, pelo navegador. */
export async function consultarVersao(agora = false): Promise<Versao> {
  const v = await (agora ? api.versaoAgora() : api.versao())
  if (!v.erro) return v
  try {
    return await api.informarVersao(await (await doEspelho("versao.json")).text())
  } catch {
    return v
  }
}

async function pelaMaoDoNavegador(): Promise<string> {
  const json = await (await doEspelho("versao.json")).text()
  const { versao, tamanho } = JSON.parse(json) as { versao: string; tamanho: number }
  const leitor = (await doEspelho("tipobox-" + versao + ".zip")).body!.getReader()
  const partes: Uint8Array<ArrayBuffer>[] = []
  let lidos = 0
  for (;;) {
    const { done, value } = await leitor.read().catch(() => { throw new FalhaAoBaixar() })
    if (done) break
    partes.push(value)
    lidos += value.length
    avancar(5 + Math.round(40 * Math.min(1, lidos / tamanho)), "Baixando pelo navegador")
  }
  avancar(48, "Enviando ao site")
  await api.enviarVersao(json, new Blob(partes, { type: "application/zip" }))
  return versao
}

/** Andamento da atualização. Fica fora dos componentes: continua se a pessoa trocar de tela. */
interface Estado { andando: boolean; pct: number; etapa: string; erro: string | null }

let estado: Estado = { andando: false, pct: 0, etapa: "", erro: null }
const ouvintes = new Set<() => void>()

function mudar(parte: Partial<Estado>) {
  estado = { ...estado, ...parte }
  ouvintes.forEach((f) => f())
}

/** A barra nunca volta */
function avancar(pct: number, etapa: string) {
  if (pct >= estado.pct) mudar({ pct, etapa })
}

export function useAtualizacao() {
  return useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => estado)
}

const CHAVE = "tipobox-atualizado"
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))
const segurar = (e: BeforeUnloadEvent) => e.preventDefault()

/** Depois de recarregar: a versão que acabou de entrar, uma vez só. */
export function acabouDeAtualizar(): string | null {
  const v = sessionStorage.getItem(CHAVE)
  sessionStorage.removeItem(CHAVE)
  return v
}

export async function atualizar({ ultima, via }: Versao) {
  let versao = ultima ?? ""
  if (estado.andando) return
  mudar({ andando: true, pct: 0, etapa: "Começando", erro: null })
  window.addEventListener("beforeunload", segurar)
  let baixando = true
  const acompanhar = async () => {
    while (baixando) {
      await esperar(700)
      // No meio da troca o site pode falhar por um instante: tenta de novo na próxima
      const r = await api.progressoAtualizacao().catch(() => null)
      if (baixando && r?.progresso) avancar(r.progresso.pct, r.progresso.etapa)
    }
  }
  void acompanhar()
  try {
    try {
      if (via === "navegador") versao = await pelaMaoDoNavegador()
      else {
        try {
          await api.atualizar()
        } catch (e) {
          if (!(e instanceof ErroApi && e.semConexao)) throw e
          versao = await pelaMaoDoNavegador()
        }
      }
    } catch (e) {
      // Recusa do servidor é erro. Conexão que caiu não: ele pode ter continuado sozinho
      if (e instanceof FalhaAoBaixar || (e instanceof ErroApi && e.status < 500)) throw e
    }
    baixando = false
    mudar({ pct: Math.max(estado.pct, 95), etapa: "Concluindo" })
    for (let i = 0; i < 40; i++) {
      await esperar(1500)
      const s = await api.sessao().catch(() => null)
      if (s?.versao !== versao) continue
      mudar({ pct: 100, etapa: "Pronto" })
      sessionStorage.setItem(CHAVE, versao)
      await esperar(700)
      window.removeEventListener("beforeunload", segurar)
      return location.reload()
    }
    mudar({ andando: false, erro: "O site ainda não respondeu com a versão nova. Recarregue a página em um minuto." })
  } catch (e) {
    mudar({ andando: false, erro: (e as Error).message })
  } finally {
    baixando = false
    window.removeEventListener("beforeunload", segurar)
  }
}
