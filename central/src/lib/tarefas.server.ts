import { AsyncLocalStorage } from "node:async_hooks"
import type { Andamento } from "./etapas"

/** Em que etapa está cada tarefa demorada. A tela inventa o id, manda junto com o pedido e vai perguntando. */
const g = globalThis as typeof globalThis & { __tbTarefas?: Map<string, Andamento>; __tbTarefaAtual?: AsyncLocalStorage<string> }
const tarefas = (g.__tbTarefas ??= new Map())
const atual = (g.__tbTarefaAtual ??= new AsyncLocalStorage())

export const verAndamento = (id: string): Andamento | null => tarefas.get(id) ?? null

export async function comTarefa<T>(id: string | undefined, fazer: () => Promise<T>): Promise<T> {
  if (!id) return fazer()
  try {
    return await atual.run(id, fazer)
  } finally {
    tarefas.delete(id)
  }
}

/** Para avisar etapas de dentro de um evento (saída de um programa): guarda qual é a tarefa agora. */
export function avisador(): (etapa: string, pct?: number | null, detalhe?: string | null) => void {
  const id = atual.getStore()
  return (etapa, pct = null, detalhe = null) => { if (id) tarefas.set(id, { atual: etapa, pct, detalhe }) }
}

/** Sem tarefa em andamento (pedido da IA, por exemplo), não faz nada. */
export const etapa = (nome: string) => avisador()(nome)
