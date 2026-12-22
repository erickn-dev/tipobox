import fs from "node:fs/promises"
import { existsSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { randomBytes } from "node:crypto"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { z } from "zod"
import { PHP, RAIZ, SLUG, desligarSite, dirSite, lerJson, ligarSite, listarLocais, noAr, novoSite, portaLocal } from "./sites.server"

/**
 * Servidor MCP da central (routes/mcp.ts): é por aqui que o Claude Code e outras IAs criam e editam sites.
 * Publicar, apagar site e mexer no GitHub ficam de fora de propósito: isso é a pessoa que faz na tela.
 */
const exec = promisify(execFile)
const DADOS = process.env.TIPOBOX_CENTRAL_DADOS || path.join(os.homedir(), ".tipobox-central")
const NOME = "tipobox"
const ENDERECO = "http://localhost:" + (process.env.TB_PORTA || "3333") + "/mcp"

/** Chave que a IA manda em cada pedido. Sem ela, qualquer programa ou página deste computador poderia usar a central. */
async function chave(): Promise<string> {
  const arq = path.join(DADOS, "ia.json")
  const lida = await fs.readFile(arq, "utf8").then((t) => JSON.parse(t).chave as string, () => null)
  if (lida) return lida
  const nova = randomBytes(32).toString("base64url")
  await fs.mkdir(DADOS, { recursive: true })
  await fs.writeFile(arq, JSON.stringify({ chave: nova }) + "\n", { mode: 0o600 })
  return nova
}

// ---------- Ferramentas ----------

const slug = z.string().regex(SLUG).describe("Pasta do site, ex.: padaria-do-ze (veja em listar_sites)")
const campos = z.record(z.string(), z.unknown())

async function conteudo(site: string, pedido: Record<string, unknown>): Promise<unknown> {
  const p = exec(PHP, [path.join(RAIZ, "central/executor/conteudo.php"), dirSite(site)], { timeout: 30_000, windowsHide: true, maxBuffer: 16 * 1024 * 1024 })
  p.child.stdin?.end(JSON.stringify(pedido))
  try {
    return JSON.parse((await p).stdout)
  } catch (e) {
    throw new Error((e as { stderr?: string }).stderr?.trim() || "O PHP não respondeu.")
  }
}

async function verSite(site: string) {
  const json = await lerJson(site)
  return {
    pasta: dirSite(site), url: json.site.url, painel: json.site.url.replace(/\/$/, "") + "/tb-admin", ligado: await noAr(site, portaLocal(json.site.url)),
    site: json.site, tipos: json.tipos, paginas_com_secoes: await conteudo(site, { acao: "paginas" }),
    rotas: await fs.readFile(path.join(dirSite(site), "tema/rotas.php"), "utf8").catch(() => ""),
  }
}

interface Ferramenta { descricao: string; entrada: z.ZodObject; leitura?: boolean; fazer: (d: any) => Promise<unknown> }
const f = <T extends z.ZodRawShape>(descricao: string, entrada: T, fazer: (d: z.infer<z.ZodObject<T>>) => Promise<unknown>, leitura = false): Ferramenta => ({ descricao, entrada: z.object(entrada), fazer, leitura })

const FERRAMENTAS: Record<string, Ferramenta> = {
  guia: f("Como um site TipoBox é feito: regras das listas, organização do tema e funções PHP. Leia antes de criar ou mudar arquivos de um site.", {}, async () => {
    const ler = (a: string) => fs.readFile(path.join(RAIZ, a), "utf8")
    return [await ler("modelos/ESPECIFICACAO.md"), await ler("modelos/_base/README.md"), "# Funções para usar no tema (nucleo/funcoes.php, não edite)\n\n```php\n" + (await ler("nucleo/funcoes.php")) + "\n```"].join("\n\n---\n\n")
  }, true),
  listar_sites: f("Sites neste computador, com endereço e se estão ligados.", {}, () => listarLocais(), true),
  ver_site: f("Tudo sobre um site: pasta no disco, endereço, tipos de conteúdo com os campos, páginas e rotas.", { site: slug }, (d) => verSite(d.site), true),
  listar_modelos: f("Modelos para criar um site novo.", {}, async () => {
    const dir = path.join(RAIZ, "modelos")
    const l = await Promise.all((await fs.readdir(dir)).map(async (id) => {
      const m = await fs.readFile(path.join(dir, id, "modelo.json"), "utf8").then(JSON.parse, () => null)
      return m && { id, nome: m.nome, descricao: m.descricao }
    }))
    return l.filter(Boolean)
  }, true),
  criar_site: f("Cria um site novo a partir de um modelo e já liga. Ele nasce com conteúdo de exemplo, que precisa ser trocado pelo do cliente.", {
    site: slug, nome: z.string().min(2).max(80), modelo: z.string().regex(/^[a-z0-9-]+$/).describe("id de listar_modelos"),
  }, async (d) => {
    const { email, senha, erro } = await novoSite({ slug: d.site, nome: d.nome, modelo: d.modelo })
    return { acesso_local_ao_painel: { email, senha }, ...(erro ? { nao_ligou: erro } : {}), ...(await verSite(d.site)) }
  }),
  ligar_site: f("Liga o site neste computador e devolve o endereço para abrir.", { site: slug }, async (d) => {
    const { porta, trocou } = await ligarSite(d.site)
    return { url: "http://localhost:" + porta, ...(trocou ? { aviso: "A porta " + trocou + " estava ocupada, o site mudou para a " + porta + "." } : {}) }
  }),
  desligar_site: f("Desliga o site neste computador.", { site: slug }, async (d) => { await desligarSite(d.site); return { ok: true } }),
  listar_itens: f("Itens de um tipo de conteúdo (ex.: benefícios, planos), na ordem do site, com os ocultos.", { site: slug, tipo: z.string() }, (d) => conteudo(d.site, { acao: "listar", tipo: d.tipo }), true),
  salvar_item: f("Cria um item (sem id) ou muda um que existe (com id). Ao mudar, mande só os campos que mudam. Os nomes dos campos estão em ver_site. Imagem é o caminho devolvido por enviar_imagem; lista é um array de textos.", {
    site: slug, tipo: z.string(), id: z.number().int().optional(), titulo: z.string().optional(), slug: z.string().optional().describe("Endereço do item, só para tipos com página"),
    campos: campos.optional(), publicado: z.boolean().optional().describe("false oculta do site"),
  }, ({ site, ...d }) => conteudo(site, { acao: "salvar", ...d })),
  arquivar_item: f("Tira um item do site. Ele fica no arquivo do /tb-admin e pode ser restaurado.", { site: slug, id: z.number().int() }, (d) => conteudo(d.site, { acao: "arquivar", id: d.id })),
  ordenar_itens: f("Muda a ordem dos itens de um tipo. Mande todos os ids, na ordem nova.", { site: slug, tipo: z.string(), ids: z.array(z.number().int()) }, (d) => conteudo(d.site, { acao: "ordenar", tipo: d.tipo, ids: d.ids })),
  ver_pagina: f("Seções de uma página, com os textos de cada uma, e as seções que o tema oferece.", { site: slug, pagina: z.string().default("inicio") }, (d) => conteudo(d.site, { acao: "ver_pagina", pagina: d.pagina }), true),
  salvar_pagina: f("Muda textos das seções, oculta, adiciona ou reordena. Só muda o que você mandar.", {
    site: slug, pagina: z.string().default("inicio"),
    mudar: z.array(z.object({ id: z.string(), campos: campos.optional(), oculto: z.boolean().optional() })).optional(),
    adicionar: z.array(z.object({ tipo: z.string(), campos: campos.optional(), depois_de: z.string().optional().describe("id da seção que fica antes; sem isso, vai para o fim") })).optional(),
    ordem: z.array(z.string()).optional().describe("Todos os ids das seções, na ordem nova"),
  }, ({ site, ...d }) => conteudo(site, { acao: "salvar_pagina", ...d })),
  enviar_imagem: f("Copia uma imagem deste computador para o site e devolve o caminho para usar em campos de imagem ou galeria.", { site: slug, arquivo: z.string().describe("Caminho completo do arquivo") }, (d) => conteudo(d.site, { acao: "imagem", arquivo: d.arquivo })),
}

const INSTRUCOES = `Central do TipoBox: cria e edita os sites PHP deste computador. O cliente final edita o próprio site em /tb-admin.

Como trabalhar:
1. Chame guia antes de mexer em arquivos de um site. A regra principal: tudo o que se repete no site é um tipo ou campo de lista, para o cliente poder adicionar, apagar e reordenar no /tb-admin. Nunca escreva listas fixas no PHP.
2. Site novo: listar_modelos, criar_site e depois trocar todo o conteúdo de exemplo. Site que existe: ver_site.
3. Textos, itens, ordem e fotos: use as ferramentas daqui (salvar_item, salvar_pagina, enviar_imagem). Ficam no banco, não nos arquivos.
4. Visual e estrutura: edite os arquivos em tema/ e o tipobox.json, dentro da "pasta" de ver_site, com as suas ferramentas de arquivo. As pastas tipobox/ e tb-admin/ do site são o sistema, compartilhado por todos os sites: nunca edite.
5. Confira o resultado abrindo o endereço do site (ligar_site). Mudança em tema/ aparece ao recarregar.

Não invente dados do cliente (telefone, preço, depoimento, números): pergunte ou avise o que falta.
Publicar, apagar um site e guardar no GitHub são feitos pela pessoa, na tela da central.`

// ---------- Protocolo (JSON-RPC por HTTP, sem sessão) ----------

type Uso = { quando: number; ferramenta: string; site: string | null; ok: boolean }
const g = globalThis as typeof globalThis & { __tbIa?: Uso[] }
const usos = (g.__tbIa ??= []) // só na memória, para mostrar na aba IA

const VERSOES = ["2025-11-25", "2025-06-18", "2025-03-26"]
const listar = () => Object.entries(FERRAMENTAS).map(([name, t]) => ({
  name, description: t.descricao, inputSchema: z.toJSONSchema(t.entrada, { io: "input" }), annotations: { readOnlyHint: !!t.leitura, openWorldHint: false },
}))

async function usar(nome: string, args: unknown) {
  const t = Object.hasOwn(FERRAMENTAS, nome) ? FERRAMENTAS[nome] : null
  let ok = false
  try {
    if (!t) throw new Error("Ferramenta desconhecida: " + nome)
    const d = t.entrada.safeParse(args ?? {})
    if (!d.success) throw new Error("Entrada inválida. " + z.prettifyError(d.error))
    const r = await t.fazer(d.data)
    ok = true
    return { content: [{ type: "text", text: typeof r === "string" ? r : JSON.stringify(r, null, 1) }] }
  } catch (e) {
    return { isError: true, content: [{ type: "text", text: e instanceof Error ? e.message : String(e) }] }
  } finally {
    const site = (args as { site?: unknown } | undefined)?.site
    usos.unshift({ quando: Date.now(), ferramenta: nome, site: typeof site === "string" ? site.slice(0, 60) : null, ok })
    usos.length = Math.min(usos.length, 8)
  }
}

export async function atenderMcp(req: Request): Promise<Response> {
  if (req.headers.get("authorization") !== "Bearer " + (await chave())) return Response.json({ error: "Chave inválida. Conecte de novo na aba IA da central." }, { status: 401 })
  const m = (await req.json().catch(() => null)) as { id?: string | number; method?: string; params?: any } | null
  if (!m || typeof m !== "object" || Array.isArray(m)) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido." } }, { status: 400 })
  if (m.id === undefined) return new Response(null, { status: 202 }) // aviso, não espera resposta
  const resposta = (r: object) => Response.json({ jsonrpc: "2.0", id: m.id, ...r })
  switch (m.method) {
    case "initialize": {
      const pedida = m.params?.protocolVersion
      return resposta({ result: { protocolVersion: VERSOES.includes(pedida) ? pedida : VERSOES[0], capabilities: { tools: {} }, serverInfo: { name: NOME, title: "TipoBox", version: "1.0.0" }, instructions: INSTRUCOES } })
    }
    case "ping": return resposta({ result: {} })
    case "tools/list": return resposta({ result: { tools: listar() } })
    case "tools/call": return resposta({ result: await usar(String(m.params?.name), m.params?.arguments) })
    default: return resposta({ error: { code: -32601, message: "Método não atendido: " + m.method } })
  }
}

// ---------- Conectar os programas ----------

type Programa = "claude" | "opencode" | "cursor"
const casa = (...p: string[]) => path.join(os.homedir(), ...p)
const lerJsonDe = (a: string) => fs.readFile(a, "utf8").then((t) => JSON.parse(t), () => null)
const versao = (prog: string) => exec(prog, ["--version"], { windowsHide: true, timeout: 15_000 }).then((r) => r.stdout.trim().split("\n")[0], () => null)

/** Programas que guardam a conexão num JSON próprio. */
const ARQUIVOS = {
  opencode: { arq: casa(".config/opencode/opencode.json"), grupo: "mcp", entrada: (h: object) => ({ type: "remote", url: ENDERECO, enabled: true, headers: h }) },
  cursor: { arq: casa(".cursor/mcp.json"), grupo: "mcpServers", entrada: (h: object) => ({ url: ENDERECO, headers: h }) },
}

export async function situacaoIa() {
  const auth = "Bearer " + (await chave())
  const certa = (e: any) => e?.url === ENDERECO && e?.headers?.Authorization === auth
  const [claude, opencode, cClaude, cOpen, cCursor] = await Promise.all([
    versao("claude"), versao("opencode").then((v) => v ?? (existsSync(casa(".opencode/bin/opencode")) ? "instalado" : null)),
    lerJsonDe(casa(".claude.json")), lerJsonDe(ARQUIVOS.opencode.arq), lerJsonDe(ARQUIVOS.cursor.arq),
  ])
  return {
    programas: [
      { id: "claude" as const, nome: "Claude Code", instalado: claude !== null, conectado: certa(cClaude?.mcpServers?.[NOME]) },
      { id: "opencode" as const, nome: "opencode", instalado: opencode !== null, conectado: certa(cOpen?.mcp?.[NOME]) },
      { id: "cursor" as const, nome: "Cursor", instalado: existsSync(casa(".cursor")), conectado: certa(cCursor?.mcpServers?.[NOME]) },
    ],
    outra: JSON.stringify({ mcpServers: { [NOME]: { type: "http", url: ENDERECO, headers: { Authorization: auth } } } }, null, 2),
    endereco: ENDERECO, usos,
  }
}

export async function conectarIa(programa: Programa, ligar: boolean) {
  const cabecalho = { Authorization: "Bearer " + (await chave()) }
  if (programa === "claude") {
    const claude = (...args: string[]) => exec("claude", args, { windowsHide: true, timeout: 30_000, cwd: os.homedir() })
    await claude("mcp", "remove", NOME, "--scope", "user").catch(() => {}) // endereço ou chave antigos
    // A mensagem de erro do Node traz o comando inteiro, com a chave: não mostra
    if (ligar) await claude("mcp", "add", "--transport", "http", "--scope", "user", NOME, ENDERECO, "--header", "Authorization: " + cabecalho.Authorization).catch(() => { throw new Error("O Claude Code não aceitou a conexão. Use a configuração de \"Outra IA\".") })
    return situacaoIa()
  }
  const { arq, grupo, entrada } = ARQUIVOS[programa]
  const texto = await fs.readFile(arq, "utf8").catch(() => null)
  let json: any = {}
  if (texto?.trim()) {
    try { json = JSON.parse(texto) } catch { throw new Error("Não mexi em " + arq + ": ele tem comentários ou está com erro. Cole a configuração de \"Outra IA\" à mão.") }
  }
  json[grupo] ??= {}
  if (ligar) json[grupo][NOME] = entrada(cabecalho)
  else delete json[grupo][NOME]
  await fs.mkdir(path.dirname(arq), { recursive: true })
  await fs.writeFile(arq, JSON.stringify(json, null, 2) + "\n")
  return situacaoIa()
}
