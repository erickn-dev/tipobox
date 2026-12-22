import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import fs from "node:fs/promises"
import path from "node:path"
import { soLocal } from "./auth"
import { comTarefa, verAndamento } from "./tarefas.server"
import { RAIZ, SLUG, desligarSite, dirSite, entregarSite, gerarZip, gravarJson, ligarSite, lerJson, listarLocais, noAr, novoSite, portaLivre, portaLocal, secoesInicio, tipobox, type Secao, type Tipo } from "./sites.server"

const slug = z.string().regex(SLUG, "Use minúsculas, números e hífen.")

/** Id que a tela inventa para acompanhar uma ação demorada (components/progresso.tsx). */
const tarefa = z.uuid().optional()

export const verTarefa = createServerFn({ method: "GET" })
  .middleware([soLocal])
  .validator(z.object({ id: z.uuid() }))
  .handler(async ({ data }) => verAndamento(data.id))

export const listarSites = createServerFn({ method: "GET" })
  .middleware([soLocal])
  .handler(() => listarLocais())

export const verSite = createServerFn({ method: "GET" })
  .middleware([soLocal])
  .validator(z.object({ slug }))
  .handler(async ({ data }) => {
    const json = await lerJson(data.slug)
    const rotas = await fs.readFile(path.join(dirSite(data.slug), "tema/rotas.php"), "utf8").catch(() => "")
    const porta = portaLocal(json.site.url)
    const secoes = await secoesInicio(data.slug).then(
      (lista) => ({ lista, erro: null as string | null }),
      (e: Error) => ({ lista: null as Secao[] | null, erro: e.message as string | null }),
    )
    return { slug: data.slug, json, rotas, secoes, noAr: await noAr(data.slug, porta), local: porta !== null }
  })

/**
 * Status de um site em produção: só observa (nunca liga/desliga).
 * Lê /api/sessao, que é público e devolve a versão do TipoBox.
 */
export const statusProducao = createServerFn({ method: "GET" })
  .middleware([soLocal])
  .validator(z.object({ dominio: z.string().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i, "Domínio inválido, ex.: cliente.com.br") }))
  .handler(async ({ data }) => {
    const url = "https://" + data.dominio.toLowerCase()
    const inicio = Date.now()
    try {
      const r = await fetch(url + "/api/sessao", { signal: AbortSignal.timeout(6000), redirect: "follow" })
      const ms = Date.now() - inicio
      const json = (await r.json().catch(() => null)) as { versao?: string } | null
      return { url, online: r.ok, status: r.status, ms, versao: json?.versao ?? null, tipobox: !!json?.versao }
    } catch (e) {
      return { url, online: false, status: 0, ms: Date.now() - inicio, versao: null, tipobox: false, erro: e instanceof Error ? e.message : "falhou" }
    }
  })

// ---------- Hostinger (publicação automática) ----------

/** E-mail do suporte (você): ~/.tipobox-central/config.json → suporte_email (ou dev_email). */
export const emailSuporte = createServerFn({ method: "GET" })
  .middleware([soLocal])
  .handler(async () => {
    const os = await import("node:os")
    const dir = process.env.TIPOBOX_CENTRAL_DADOS || path.join(os.homedir(), ".tipobox-central")
    const cfg = JSON.parse(await fs.readFile(path.join(dir, "config.json"), "utf8").catch(() => "{}")) as { suporte_email?: string; dev_email?: string }
    return { email: cfg.suporte_email || cfg.dev_email || "" }
  })

export const hostingerConfig = createServerFn({ method: "GET" })
  .middleware([soLocal])
  .handler(async () => {
    const { temToken, listarPlanos } = await import("./hostinger.server")
    if (!(await temToken())) return { token: false as const, planos: [], erro: null }
    try {
      return { token: true as const, planos: await listarPlanos(), erro: null }
    } catch (e) {
      return { token: true as const, planos: [], erro: e instanceof Error ? e.message : "Falhou." }
    }
  })

export const salvarTokenHostinger = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({ token: z.string().min(20, "Token inválido.") }))
  .handler(async ({ data }) => {
    const { salvarToken } = await import("./hostinger.server")
    await salvarToken(data.token)
    return { ok: true }
  })

export const publicarHostinger = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({
    slug,
    planoId: z.number().int().positive(),
    dominio: z.string().trim().toLowerCase().regex(/^([a-z0-9-]+\.)+[a-z]{2,}$/, "Domínio inválido, ex.: cliente.com.br").optional().or(z.literal("")),
    emailAdmin: z.string().email("E-mail do admin inválido."),
  }))
  .handler(async ({ data }) => {
    const { iniciarPublicacao } = await import("./hostinger.server")
    iniciarPublicacao(data.slug, { planoId: data.planoId, dominio: data.dominio || undefined, emailAdmin: data.emailAdmin })
    return { ok: true }
  })

export const statusPublicacao = createServerFn({ method: "GET" })
  .middleware([soLocal])
  .validator(z.object({ slug }))
  .handler(async ({ data }) => {
    const { verPublicacao } = await import("./hostinger.server")
    return verPublicacao(data.slug)
  })

/** Apaga a cópia local do site (pasta + banco local). Produção não é tocada. */
export const apagarSiteLocal = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({ slug, confirmar: z.string() }))
  .handler(async ({ data }) => {
    if (data.confirmar !== data.slug) throw new Error("Digite o slug do site para confirmar.")
    await desligarSite(data.slug)
    return { saida: await tipobox(["apagar-site", data.slug, "--confirmar=" + data.confirmar]) }
  })

/** Liga (ou desliga) o servidor PHP local do site. Ele fica no ar enquanto a central estiver rodando. */
export const ligarDesligar = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({ slug, ligar: z.boolean() }))
  .handler(async ({ data }) => {
    if (data.ligar) return { noAr: true, ...(await ligarSite(data.slug)) }
    await desligarSite(data.slug)
    const porta = portaLocal((await lerJson(data.slug)).site.url)
    for (let i = 0; porta && i < 20 && (await noAr(data.slug, porta)); i++) await new Promise((r) => setTimeout(r, 150))
    if (await noAr(data.slug, porta)) throw new Error("O PHP deste site não desligou. Tente de novo.")
    return { noAr: false }
  })

/** Modelos disponíveis em modelos/<id>/modelo.json (preview em public/modelos/<id>.jpg). */
export const listarModelos = createServerFn({ method: "GET" })
  .middleware([soLocal])
  .handler(async () => {
    const dir = path.join(RAIZ, "modelos")
    const ids = (await fs.readdir(dir, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name)
    const modelos = await Promise.all(ids.map(async (id) => {
      const m = JSON.parse(await fs.readFile(path.join(dir, id, "modelo.json"), "utf8").catch(() => "null")) as { nome?: string; descricao?: string; ordem?: number } | null
      if (!m) return null
      const temPreview = await fs.access(path.join(RAIZ, "central/public/modelos", id + ".jpg")).then(() => true, () => false)
      return { id, nome: m.nome ?? id, descricao: m.descricao ?? "", ordem: m.ordem ?? 99, preview: temPreview ? "/modelos/" + id + ".jpg" : null, inteira: temPreview ? "/modelos/" + id + "-inteira.jpg" : null }
    }))
    return modelos.filter((m) => m !== null).sort((a, b) => a.ordem - b.ordem)
  })

export const criarSite = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({ slug, nome: z.string().min(2).max(80), porta: z.number().int().min(1024).max(65535).optional(), modelo: z.string().regex(/^[a-z0-9-]+$/).default("saas"), tarefa }))
  .handler(async ({ data }) => {
    return comTarefa(data.tarefa, () => novoSite(data))
  })

/** Traz um site a partir do zip de "Gerar zip" (feito em outro computador). O caminho vem da janela de escolher arquivo do app. */
export const importarSite = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({ slug, zip: z.string().regex(/\.zip$/i, "Escolha um arquivo .zip"), tarefa }))
  .handler(({ data }) => comTarefa(data.tarefa, async () => {
    const saida = await tipobox(["importar", data.slug, "--zip=" + data.zip, "--porta=" + (await portaLivre())])
    return entregarSite(data.slug, saida)
  }))

// ---------- IA (aba IA; o servidor que ela usa é routes/mcp.ts) ----------

export const verIa = createServerFn({ method: "GET" })
  .middleware([soLocal])
  .handler(async () => (await import("./ia.server")).situacaoIa())

export const ligarIa = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({ programa: z.enum(["claude", "opencode", "cursor"]), ligar: z.boolean() }))
  .handler(async ({ data }) => (await import("./ia.server")).conectarIa(data.programa, data.ligar))

/** Tela Configurações: Git, conta do GitHub, PHP e Supabase deste computador. */
export const verContas = createServerFn({ method: "GET" })
  .middleware([soLocal])
  .handler(async () => (await import("./contas.server")).situacaoContas())

export const mudarSupabase = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({ url: z.string().max(200), chave: z.string().max(2000), email: z.string().max(200), senha: z.string().min(1).max(200) }))
  .handler(async ({ data }) => (await import("./trocar.server")).trocarSupabase(data))

export const mudarPhp = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({ programa: z.string().max(400) }))
  .handler(async ({ data }) => (await import("./trocar.server")).trocarPhp(data.programa))

export const conectarGithub = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .handler(async () => (await import("./contas.server")).entrarGithub())

export const loginGithub = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({ cancelar: z.boolean().optional() }))
  .handler(async ({ data }) => {
    const c = await import("./contas.server")
    if (data.cancelar) c.cancelarLogin()
    return c.andamentoLogin()
  })

export const guardarGithub = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({ slug, tarefa }))
  .handler(async ({ data }) => comTarefa(data.tarefa, async () => (await import("./github.server")).guardarNoGithub(data.slug)))

/** Sites guardados no GitHub que ainda não estão neste computador. */
export const listarGithub = createServerFn({ method: "GET" })
  .middleware([soLocal])
  .handler(async () => {
    const [la, aqui] = await Promise.all([(await import("./github.server")).sitesNoGithub(), listarLocais()])
    return la.filter((s) => SLUG.test(s.slug) && !aqui.some((a) => a.slug === s.slug))
  })

export const trazerGithub = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({ slug, tarefa }))
  .handler(async ({ data }) => comTarefa(data.tarefa, async () => (await import("./github.server")).trazerDoGithub(data.slug)))

export const gerarPacote = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({ slug, url: z.url({ protocol: /^https?$/ }), emailAdmin: z.string().email("E-mail do admin inválido."), tarefa }))
  .handler(({ data }) => comTarefa(data.tarefa, () => gerarZip(data.slug, data.url, data.emailAdmin)))

/** Zip só com o código novo, para subir por cima do site que já está no ar. Volta em base64 para o navegador baixar. */
export const gerarAtualizacao = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({ slug, url: z.url({ protocol: /^https?$/ }), tarefa }))
  .handler(async ({ data }) => {
    const saida = await comTarefa(data.tarefa, () => tipobox(["pacote", data.slug, "--url=" + data.url, "--atualizacao"]))
    const arquivo = saida.match(/^Pacote gerado: (.+\.zip)$/m)?.[1]
    if (!arquivo) throw new Error("Não achei o zip gerado: " + saida)
    return { nome: path.basename(arquivo), base64: await fs.readFile(arquivo, "base64") }
  })

// loose: propriedades que a tela não conhece passam direto, em vez de sumir do tipobox.json
const campo = z.looseObject({
  nome: z.string().regex(/^[a-z][a-z0-9_]{0,40}$/, "Nome do campo: minúsculas, números e _"),
  rotulo: z.string().max(80).optional(),
  tipo: z.enum(["texto", "texto_longo", "markdown", "imagem", "galeria", "link", "numero", "data", "sim_nao", "opcao", "lista"]),
  obrigatorio: z.boolean().optional(),
  ajuda: z.string().max(400).optional(),
  opcoes: z.array(z.string().min(1).max(60)).optional(),
})
const tipo = z.object({
  nome: z.string().min(1).max(60),
  singular: z.string().max(60).optional(),
  icone: z.string().max(30).optional(),
  pagina: z.boolean().optional(),
  rota: z.string().regex(/^\/[a-z0-9\-\/]*\{slug\}$/, "A rota precisa terminar em {slug}, ex.: /produtos/{slug}").optional(),
  campos: z.array(campo).max(40),
})

export const salvarTipo = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({ slug, id: z.string().regex(/^[a-z][a-z0-9_]{0,40}$/), tipo, apagar: z.boolean().optional() }))
  .handler(async ({ data }) => {
    const json = await lerJson(data.slug)
    if (data.apagar) delete json.tipos[data.id]
    else {
      // Por cima do que já existe: "unico" e outras opções que a tela não edita continuam lá
      const novo = { ...json.tipos[data.id], ...data.tipo } as Tipo
      if (!data.tipo.singular) delete novo.singular
      if (!data.tipo.pagina) delete novo.rota
      json.tipos[data.id] = novo
    }
    await gravarJson(data.slug, json)
    return { ok: true }
  })

/** Muda a ordem das seções da página inicial e quais aparecem (vale no site na hora). */
export const ordenarSecoes = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({ slug, ordem: z.array(z.object({ id: z.string(), oculto: z.boolean() })).max(80) }))
  .handler(({ data }) => secoesInicio(data.slug, data.ordem))

/** Muda a ordem dos tipos (é a ordem do menu do /tb-admin). */
export const ordenarTipos = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({ slug, ordem: z.array(z.string()) }))
  .handler(async ({ data }) => {
    const json = await lerJson(data.slug)
    const ids = Object.keys(json.tipos)
    if (data.ordem.length !== ids.length || !ids.every((id) => data.ordem.includes(id))) {
      throw new Error("A lista de tipos mudou. Recarregue a página.")
    }
    json.tipos = Object.fromEntries(data.ordem.map((id) => [id, json.tipos[id]]))
    await gravarJson(data.slug, json)
    return { ok: true }
  })

/**
 * Página nova no site:
 * - "conteudo": o cliente edita pelo /tb-admin (tipo "pagina" + template pagina.php + rota /{slug}).
 * - "especial": cria tema/<arquivo>.php com cabeçalho e rodapé e registra a rota, para o Erick desenhar.
 */
export const criarPagina = createServerFn({ method: "POST" })
  .middleware([soLocal])
  .validator(z.object({
    slug,
    modo: z.enum(["conteudo", "especial"]),
    caminho: z.string().regex(/^\/[a-z0-9-]+(\/[a-z0-9-]+)*$/, "Endereço como /sobre ou /servicos/design"),
    titulo: z.string().min(1).max(120),
  }))
  .handler(async ({ data }) => {
    const dir = dirSite(data.slug)
    if (data.modo === "conteudo" && data.caminho.split("/").length > 2) {
      throw new Error("Página de conteúdo usa um endereço de um nível só, como /sobre.")
    }
    const rotasArq = path.join(dir, "tema/rotas.php")
    let rotas = await fs.readFile(rotasArq, "utf8")
    if (rotas.includes("'" + data.caminho + "'")) throw new Error("Já existe uma rota " + data.caminho + ".")

    if (data.modo === "especial") {
      const arquivo = data.caminho.slice(1).replaceAll("/", "-") + ".php"
      const destino = path.join(dir, "tema", arquivo)
      await fs.access(destino).then(() => { throw new Error("Já existe tema/" + arquivo) }, () => {})
      const tituloPhp = data.titulo.replaceAll("\\", "\\\\").replaceAll("'", "\\'")
      await fs.writeFile(destino, [
        "<?php",
        "// Página especial: desenhe o layout aqui. Funções disponíveis em nucleo/funcoes.php.",
        "tb_parte('cabecalho', ['seo' => tb_seo(['titulo' => '" + tituloPhp + "', 'caminho' => '" + data.caminho + "'])]);",
        "?>",
        '<section class="pagina">',
        "    <h1>" + data.titulo.replace(/[<>&"]/g, "") + "</h1>",
        "</section>",
        "<?php tb_parte('rodape'); ?>",
        "",
      ].join("\n"))
      rotas = adicionarRota(rotas, data.caminho, arquivo)
      await fs.writeFile(rotasArq, rotas)
      await adicionarAoSitemap(data.slug, data.caminho)
      return { arquivo: "tema/" + arquivo }
    }

    // Página de conteúdo: garante o tipo "pagina" e a rota genérica, depois cria o item no banco pelo CLI do site
    const json = await lerJson(data.slug)
    if (!json.tipos.pagina) {
      json.tipos.pagina = {
        nome: "Páginas", singular: "Página", icone: "file-text", pagina: true, rota: "/{slug}",
        campos: [
          { nome: "capa", rotulo: "Imagem de topo", tipo: "imagem" },
          { nome: "conteudo", rotulo: "Conteúdo", tipo: "markdown", obrigatorio: true },
        ],
      }
      await gravarJson(data.slug, json)
    }
    if (!rotas.includes("'/{slug}'")) {
      rotas = adicionarRota(rotas, "/{slug}", "pagina.php", true)
      await fs.writeFile(rotasArq, rotas)
    }
    const tpl = path.join(dir, "tema/pagina.php")
    await fs.access(tpl).catch(() => fs.copyFile(path.join(RAIZ, "modelos/_base/tema/pagina.php"), tpl))
    return { aviso: "Tipo “Páginas” pronto. Crie a página " + data.caminho + " no /tb-admin do site, em Páginas, com o endereço " + data.caminho.slice(1) + "." }
  })

function adicionarRota(rotas: string, caminho: string, arquivo: string, noFim = false): string {
  const linha = "    '" + caminho + "' => '" + arquivo + "',\n"
  // Rotas específicas antes da genérica '/{slug}', que precisa ser a última
  if (!noFim && rotas.includes("'/{slug}'")) return rotas.replace(/(\s*'\/\{slug\}')/, "\n" + linha.trimEnd() + "$1")
  return rotas.replace(/\];\s*$/, linha + "];\n")
}

async function adicionarAoSitemap(slug: string, caminho: string) {
  const json = await lerJson(slug)
  json.site.paginas = Array.from(new Set([...(json.site.paginas ?? []), caminho]))
  await gravarJson(slug, json)
}
