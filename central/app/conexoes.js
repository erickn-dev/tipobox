/* global conexoes */
const $ = (s, em = document) => em.querySelector(s)
let atual = null
let editando = false

/** Cria um elemento. Texto sempre como texto: nada vira HTML. */
function el(tag, props = {}, ...filhos) {
  const e = Object.assign(document.createElement(tag), props)
  e.append(...filhos)
  return e
}
const botao = (texto, fn, forte) => el("button", { textContent: texto, className: forte ? "forte" : "", onclick: fn })
const abrir = (qual) => () => conexoes.chamar("abrir", qual)

function mostrar(id, estado, tipo, ...corpo) {
  const s = $("#" + id)
  const e = $(".estado", s)
  e.textContent = estado
  e.className = "estado " + tipo
  $(".corpo", s).replaceChildren(...corpo)
}
const erro = (texto) => el("p", { className: "erro", role: "alert", textContent: texto })
const acoes = (...b) => el("div", { className: "acoes" }, ...b)

/** Roda uma ação com os botões da seção travados e o erro aparecendo nela mesma. */
async function fazer(id, acao, dados) {
  const corpo = $("#" + id + " .corpo")
  $(".erro", corpo)?.remove()
  corpo.querySelectorAll("button,input").forEach((b) => (b.disabled = true))
  const r = await conexoes.chamar(acao, dados)
  if (r.erro) {
    corpo.querySelectorAll("button,input").forEach((b) => (b.disabled = false))
    $("progress", corpo)?.remove()
    corpo.append(erro(r.erro))
    return false
  }
  return true
}

async function baixar(id, acao) {
  $("#" + id + " .corpo").append(el("progress", { max: 100, ariaLabel: "Baixando" }))
  if (await fazer(id, acao)) await atualizar()
}

function pintarPhp(p) {
  if (p.exe) return mostrar("php", "PHP " + p.versao, "ok")
  if (p.motivo === "visualc") {
    return mostrar("php", "Falta uma peça", "falta", erro("O Windows precisa do Visual C++ da Microsoft para abrir o PHP."),
      acoes(botao("Baixar da Microsoft", abrir("visualc"), true), botao("Já instalei", atualizar)))
  }
  mostrar("php", "Falta instalar", "falta", ...(p.motivo ? [erro(p.motivo)] : []),
    acoes(botao("Baixar o PHP (cerca de 35 MB)", () => baixar("php", "baixarPhp"), true)),
    el("p", { className: "fraco", textContent: "Vem do site oficial, fica só dentro do app e não mexe em outro PHP que você tenha." }))
}

function formSupabase(s) {
  const campo = (id, rotulo, valor, dica, tipo = "text") => [el("label", { htmlFor: id, textContent: rotulo }), el("input", { id, type: tipo, value: valor ?? "", placeholder: dica, spellcheck: false, autocomplete: "off" })]
  const enviar = async () => {
    if (!(await fazer("supabase", "supabase", { url: $("#url").value, chave: $("#chave").value, email: $("#email").value }))) return
    editando = false
    await atualizar()
  }
  return [
    el("p", { className: "fraco", textContent: "No Supabase, abra o projeto e clique em Connect: a URL e a chave publicável estão lá." }),
    ...campo("url", "URL do projeto", s?.url, "https://abcd.supabase.co"),
    ...campo("chave", "Chave publicável", s?.chave, "sb_publishable_…"),
    ...campo("email", "Seu e-mail de login", s?.email, "voce@exemplo.com", "email"),
    acoes(botao("Conectar", enviar, true), botao("Abrir o Supabase", abrir("supabase")), ...(s ? [botao("Cancelar", () => { editando = false; pintarSupabase(s) })] : [])),
  ]
}

function pintarSupabase(s) {
  const mudar = botao("Trocar projeto", () => { editando = true; pintarSupabase(s) })
  if (!s || editando) return mostrar("supabase", s ? "" : "Não conectado", "", ...formSupabase(s))
  if (s.ok) return mostrar("supabase", "Conectado", "ok", el("p", { className: "fraco", textContent: s.url + ", " + s.email }), acoes(mudar))
  if (!s.tabelas) return mostrar("supabase", "Com problema", "falta", erro(s.erro), acoes(botao("Tentar de novo", atualizar, true), mudar))
  const copiar = botao("Copiar SQL e abrir o editor", async () => { if (await fazer("supabase", "copiarSql")) { await abrir("sql")(); pintarSupabase(s) } }, true)
  mostrar("supabase", "Falta preparar", "falta",
    el("ol", { className: "passos" },
      el("li", { textContent: "Crie as tabelas: copie o SQL, cole no editor do Supabase e clique em Run." }),
      el("li", { textContent: "Crie o seu login em Authentication, Users, Add user, com o e-mail " + s.email + "." }),
      el("li", { textContent: "Volte aqui e confira." })),
    acoes(copiar, botao("Criar o login", abrir("usuarios")), botao("Conferir", atualizar), mudar))
}

function pintarGithub(g, git) {
  const semGit = git ? [] : [erro("Falta o Git, que envia os arquivos."), acoes(botao("Baixar o Git", abrir("git")), botao("Já instalei", atualizar))]
  if (g.conta) return mostrar("github", git ? "Conectado como " + g.conta : "Falta o Git", git ? "ok" : "falta", ...semGit)
  if (!g.programa) return mostrar("github", "Não conectado", "", ...semGit, acoes(botao("Baixar o programa do GitHub (cerca de 15 MB)", () => baixar("github", "baixarGh"))))
  mostrar("github", "Não conectado", "", ...semGit, acoes(botao("Conectar GitHub", async () => { if (await fazer("github", "entrarGithub")) await atualizar() })))
}

conexoes.aoMudar((a) => {
  for (const [id, pct] of [["php", a.php], ["github", a.gh]]) if (pct !== undefined) { const p = $("#" + id + " progress"); if (p) p.value = pct }
  if (a.codigo) {
    $("#github .corpo").append(el("p", { className: "codigo", textContent: a.codigo }),
      el("p", { className: "fraco", textContent: "Já copiei este código. Cole na página do GitHub que abriu no navegador e confirme. Esta tela avisa quando terminar." }))
  }
})

async function atualizar() {
  const r = await conexoes.chamar("situacao")
  if (r.erro) { $("#erro-geral").hidden = false; $("#erro-geral").textContent = r.erro; return }
  atual = r.ok
  pintarPhp(atual.php)
  pintarSupabase(atual.supabase)
  pintarGithub(atual.github, atual.git)
  $("#continuar").disabled = !atual.php.exe
  $("#falta").textContent = atual.php.exe ? "Tudo certo." : "Para abrir a central falta o PHP."
}

$("#continuar").onclick = async () => {
  $("#continuar").disabled = true
  $("#erro-geral").hidden = true
  const r = await conexoes.chamar("continuar")
  if (r.erro) { $("#erro-geral").hidden = false; $("#erro-geral").textContent = r.erro; $("#continuar").disabled = false }
}
void atualizar()
