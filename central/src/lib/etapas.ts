/** Etapas das tarefas demoradas, na ordem. O id é o que o servidor avisa (tarefas.server.ts e executor/tipobox.php). */
export const ETAPAS = {
  criar: [["modelo", "Copiar o modelo"], ["arquivos", "Preparar os arquivos"], ["banco", "Criar o banco de dados"], ["conteudo", "Colocar o conteúdo de exemplo"], ["ligar", "Ligar o site"]],
  importar: [["arquivos", "Copiar o tema e as fotos"], ["banco", "Criar o banco de dados"], ["conteudo", "Trazer os textos"], ["ligar", "Ligar o site"]],
  zip: [["reunir", "Reunir textos e configurações"], ["compactar", "Compactar os arquivos"]],
  guardar: [["conta", "Conferir a conta do GitHub"], ["reunir", "Reunir textos e fotos"], ["registrar", "Registrar o que mudou"], ["repositorio", "Preparar o repositório privado"], ["enviar", "Enviar para o GitHub"]],
  trazer: [["conta", "Conferir a conta do GitHub"], ["baixar", "Baixar do GitHub"], ["arquivos", "Copiar o tema e as fotos"], ["banco", "Criar o banco de dados"], ["conteudo", "Trazer os textos"], ["ligar", "Ligar o site"]],
} as const satisfies Record<string, ReadonlyArray<readonly [string, string]>>

export type TipoTarefa = keyof typeof ETAPAS
/** pct só existe quando dá para medir a etapa (envio, download, compactação). */
export interface Andamento { atual: string; pct: number | null; detalhe: string | null }
