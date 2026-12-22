interface AppWindows {
  abrirPasta(qual: "site" | "zips", slug: string): Promise<void>
  escolherZip(): Promise<string | null>
  tema(tema: string): Promise<void>
  /** "Desligar" no ícone perto do relógio. Devolve como parar de ouvir. */
  aoPedirDesligar?(fn: (slugs: string[]) => void): () => void
  abrirConexoes(): Promise<void>
  atualizacao?: {
    ver(): Promise<Atualizacao | null>
    instalar(): Promise<void>
    aoMudar(fn: (e: Atualizacao) => void): () => void
  }
}

/** Versão nova da central (app/atualizar.mjs). */
export interface Atualizacao { fase: "nada" | "baixando" | "pronta"; versao: string | null; pct: number }

/** Só existe dentro do app (app/preload.cjs). No navegador é undefined. */
export const noApp = (globalThis as { tipobox?: AppWindows }).tipobox
