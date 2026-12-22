import { useSyncExternalStore } from "react"
import { api, ErroApi } from "./api"

/** Andamento da atualização. Fica fora dos componentes: continua se a pessoa trocar de tela. */
interface Estado { andando: boolean; pct: number; etapa: string; erro: string | null }

let estado: Estado = { andando: false, pct: 0, etapa: "", erro: null }
const ouvintes = new Set<() => void>()

function mudar(parte: Partial<Estado>) {
  estado = { ...estado, ...parte }
  ouvintes.forEach((f) => f())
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

export async function atualizar(versao: string) {
  if (estado.andando) return
  mudar({ andando: true, pct: 0, etapa: "Começando", erro: null })
  window.addEventListener("beforeunload", segurar)
  let baixando = true
  const acompanhar = async () => {
    while (baixando) {
      await esperar(700)
      // No meio da troca o site pode falhar por um instante: tenta de novo na próxima
      const r = await api.progressoAtualizacao().catch(() => null)
      if (baixando && r?.progresso && r.progresso.pct >= estado.pct) mudar(r.progresso)
    }
  }
  void acompanhar()
  try {
    try {
      await api.atualizar()
    } catch (e) {
      // Recusa do servidor é erro. Conexão que caiu não: ele pode ter continuado sozinho
      if (e instanceof ErroApi && e.status < 500) throw e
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
