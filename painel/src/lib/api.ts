// Cliente da API do TipoBox (PHP, mesmo domínio). Sessão por cookie + token CSRF.

export type TipoCampo =
  | "texto" | "texto_longo" | "markdown" | "imagem" | "galeria"
  | "link" | "numero" | "data" | "sim_nao" | "opcao" | "lista"

export interface Campo {
  nome: string
  rotulo?: string
  tipo: TipoCampo
  obrigatorio?: boolean
  ajuda?: string
  opcoes?: string[]
}

export interface Tipo {
  id: string
  nome: string
  singular?: string
  icone?: string
  pagina?: boolean
  rota?: string
  /** Tipo com um item só (ex.: "Topo do site") */
  unico?: boolean
  /** Quem decide a ordem no site: arrastada aqui, por data, ou uma regra do tema */
  ordem: "manual" | "recentes" | "automatica"
  /** Explica a ordem automática (ex.: "Aparece por dia e horário.") */
  ordem_ajuda?: string
  campos: Campo[]
}

export interface Item {
  id: number
  tipo: string
  slug: string
  titulo: string
  campos: Record<string, unknown>
  publicado: boolean
  ordem: number
  seo: { titulo: string | null; descricao: string | null; imagem: string | null }
  criado_em: string
  atualizado_em: string
  publicado_em: string | null
}

export interface Usuario { id: number; email: string; nome: string; papel: "suporte" | "cliente" }
/** Conta com acesso ao painel; os "pode_" já vêm decididos para quem está logado */
export interface Conta extends Usuario { criado_em: string; ultimo_login: string | null; pode_editar: boolean; pode_remover: boolean }
export interface DadosConta { nome: string; email: string; senha: string; papel?: Usuario["papel"]; senha_atual?: string }
export interface Sessao {
  logado: boolean
  usuario: Usuario | null
  csrf: string
  versao: string
  /** Sem conta de cliente ainda: mostra o "Primeiro acesso" (com ou sem código de convite) */
  primeiro_acesso: { pede_codigo: boolean } | null
}
/** Seção da página (tema/blocos.php) */
export interface DefBloco {
  tipo: string
  nome: string
  icone: string
  descricao: string
  unico: boolean
  campos: Campo[]
  /** Tipos de conteúdo que a seção mostra. Único: edita ali mesmo. Lista: vai para a tela do tipo. */
  conteudo: Array<{ tipo: string; unico: boolean; campos: string[] | null }>
}
export interface Bloco { id: string; tipo: string; oculto: boolean; campos: Record<string, unknown> }
export interface Unico { titulo: string; campos: Record<string, unknown> }
export interface PaginaBlocos {
  pagina: { id: string; nome: string; rota: string }
  versao: string
  catalogo: DefBloco[]
  blocos: Bloco[]
  unicos: Record<string, Unico>
  /** Itens dos tipos que as seções listam, na ordem do site */
  listas: Record<string, ItemLista[]>
  arquivadas: SecaoArquivada[]
}
/** Seção apagada, com o lugar que ocupava na página */
export interface SecaoArquivada { posicao: number; bloco: Bloco }
/** O que foi apagado e pode voltar */
export interface Arquivado { id: number; origem: "item" | "secao"; titulo: string; onde: string; icone: string | null; arquivado_em: string }
export interface ItemLista { id: number; titulo: string; publicado: boolean }
/** ordens: só as listas que foram arrastadas, com os ids na ordem nova */
export interface RascunhoPagina { blocos: Bloco[]; unicos: Record<string, Unico>; ordens: Record<string, number[]> }

export interface InfoSite {
  site: { nome: string; url: string; descricao?: string }
  tipos: Tipo[]
  /** Páginas com seções editáveis (vazio quando o tema não tem tema/blocos.php) */
  paginas: Array<{ id: string; nome: string; rota: string }>
  versao: string
}
export interface Versao { atual: string; ultima: string | null; changelog: string | null; disponivel: boolean; erro: string | null; via?: "navegador" }
export interface Configuracoes {
  valores: {
    nome: string; email: string; cor: string; icone: string | null; imagem: string | null
    seo_titulo: string; seo_descricao: string; indexar: boolean; google: string
  }
  /** O que aparece quando título e descrição ficam vazios */
  padrao: { titulo: string; descricao: string }
  /** Campos que o visual deste site usa */
  tem: { email: boolean; cor: boolean }
  url: string
}
export interface Midia { id: number; url: string; nome: string }

export class ErroApi extends Error {
  constructor(public status: number, message: string, public erros: Record<string, string> = {}, public semConexao = false) {
    super(message)
  }
}

let csrf = ""

/**
 * Hospedagem grátis (InfinityFree) às vezes responde, no lugar da API, uma página que grava um cookie e recarrega.
 * O fetch não roda essa página; um iframe escondido roda, e o pedido pode ser repetido (ele nem chegou ao site).
 */
const ehVerificacao = (html: string) => html.includes("/aes.js") || html.includes("__test=")
let verificando: Promise<void> | null = null
function passarVerificacao(): Promise<void> {
  return (verificando ??= new Promise<void>((pronto) => {
    const q = document.createElement("iframe")
    const fim = () => { clearTimeout(limite); q.remove(); verificando = null; pronto() }
    const limite = setTimeout(fim, 8000)
    q.hidden = true
    q.onload = () => {
      try {
        if (ehVerificacao(q.contentDocument!.documentElement.innerHTML)) return // vai recarregar já com o cookie
      } catch { /* a página final não deixa ler: já passou */ }
      fim()
    }
    q.src = "/api/sessao"
    document.body.append(q)
  }))
}

async function req<T>(metodo: string, caminho: string, corpo?: unknown, repetido = false): Promise<T> {
  const ehForm = corpo instanceof FormData
  const r = await fetch("/api" + caminho, {
    method: metodo,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(corpo && !ehForm ? { "Content-Type": "application/json" } : {}),
      ...(metodo !== "GET" ? { "X-CSRF-Token": csrf } : {}),
    },
    body: corpo === undefined ? undefined : ehForm ? corpo : JSON.stringify(corpo),
  })
  const texto = await r.text()
  let dados
  try {
    dados = JSON.parse(texto)
  } catch {
    if (!repetido && ehVerificacao(texto)) {
      await passarVerificacao()
      return req(metodo, caminho, corpo, true)
    }
    // Página da hospedagem no lugar dos dados: seguir em frente quebraria a tela mais adiante
    if (r.ok) throw new ErroApi(502, "A hospedagem não entregou os dados do site. Espere um instante e tente de novo.")
  }
  if (typeof dados?.csrf === "string") csrf = dados.csrf
  if (!r.ok) throw new ErroApi(r.status, dados?.erro ?? "Erro " + r.status, dados?.erros ?? {}, dados?.sem_conexao === true)
  return dados as T
}

export const api = {
  sessao: () => req<Sessao>("GET", "/sessao"),
  login: (email: string, senha: string) => req<Sessao>("POST", "/login", { email, senha }),
  logout: () => req<Sessao>("POST", "/logout"),
  primeiroAcesso: (dados: { nome: string; email: string; senha: string; codigo: string }) => req<Sessao>("POST", "/primeiro-acesso", dados),
  site: () => req<InfoSite>("GET", "/site"),
  itens: (tipo: string) => req<{ itens: Item[] }>("GET", "/itens?tipo=" + encodeURIComponent(tipo)),
  item: (id: number) => req<{ item: Item }>("GET", "/itens/" + id),
  criar: (dados: Partial<Item> & { tipo: string }) => req<{ item: Item }>("POST", "/itens", dados),
  salvar: (id: number, dados: Partial<Item>) => req<{ item: Item }>("PUT", "/itens/" + id, dados),
  /** Sai do site e vai para o arquivo */
  apagar: (id: number) => req<{ ok: true }>("DELETE", "/itens/" + id),
  usuarios: () => req<{ usuarios: Conta[] }>("GET", "/usuarios"),
  criarUsuario: (dados: DadosConta) => req<{ usuarios: Conta[] }>("POST", "/usuarios", dados),
  salvarUsuario: (id: number, dados: DadosConta) => req<{ usuarios: Conta[] }>("PUT", "/usuarios/" + id, dados),
  removerUsuario: (id: number) => req<{ usuarios: Conta[] }>("DELETE", "/usuarios/" + id),
  configuracoes: () => req<Configuracoes>("GET", "/configuracoes"),
  salvarConfiguracoes: (dados: Configuracoes["valores"]) => req<Configuracoes>("PUT", "/configuracoes", dados),
  ordenar: (tipo: string, ids: number[]) => req<{ ok: true }>("PUT", "/itens/ordem", { tipo, ids }),
  arquivo: () => req<{ arquivo: Arquivado[] }>("GET", "/arquivo"),
  restaurar: (id: number) => req<{ ok: true }>("POST", "/arquivo/" + id + "/restaurar"),
  apagarDeVez: (id: number) => req<{ ok: true }>("DELETE", "/arquivo/" + id),
  pagina: (id: string) => req<PaginaBlocos>("GET", "/paginas/" + id),
  publicarPagina: (id: string, dados: RascunhoPagina & { versao: string }) => req<PaginaBlocos>("PUT", "/paginas/" + id, dados),
  previaPagina: (id: string, dados: RascunhoPagina) => req<{ html: string }>("POST", "/paginas/" + id + "/previa", dados),
  enviarMidia: (arquivo: File) => {
    const f = new FormData()
    f.append("arquivo", arquivo)
    return req<{ midia: Midia }>("POST", "/midias", f)
  },
  versao: () => req<Versao>("GET", "/versao"),
  versaoAgora: () => req<Versao>("GET", "/versao?agora=1"),
  /** Entrega ao site o versao.json que o navegador baixou */
  informarVersao: (json: string) => req<Versao>("POST", "/versao", { versao: json }),
  enviarVersao: (json: string, zip: Blob) => {
    const f = new FormData()
    f.append("versao", json)
    f.append("zip", zip, "versao.zip")
    return req<{ versao: string; trocados: number }>("POST", "/atualizar", f)
  },
  progressoAtualizacao: () => req<{ progresso: { pct: number; etapa: string } | null }>("GET", "/atualizar"),
  atualizar: () => req<{ versao: string; trocados: number }>("POST", "/atualizar"),
}
