/** Vão direto no <head>: a abertura aparece certa antes de o CSS e o JS da central chegarem. Mesmo visual do painel/index.html. */
export const TEMA_INICIAL = `try {
  var t = localStorage.getItem("tipobox-tema") || "system";
  var escuro = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", escuro);
  document.documentElement.style.colorScheme = escuro ? "dark" : "light";
} catch (e) {}`

export const CSS_ABERTURA = `
#carregando{position:fixed;inset:0;display:grid;place-items:center;background:#fafafa;font:14px/1.4 system-ui,sans-serif;color:#737373}
#carregando .caixa{display:flex;flex-direction:column;align-items:center;gap:24px}
#carregando svg{width:48px;height:48px;display:block}
#carregando rect{fill:#171717}#carregando path{stroke:#fff}
#carregando .linha{width:120px;height:2px;border-radius:2px;background:#e5e5e5;overflow:hidden}
#carregando .linha i{display:block;width:40%;height:100%;border-radius:2px;background:#171717;animation:tb-linha 1.2s cubic-bezier(.4,0,.2,1) infinite}
.dark #carregando{background:#0a0a0a}
.dark #carregando rect{fill:#fafafa}.dark #carregando path{stroke:#171717}
.dark #carregando .linha{background:#262626}.dark #carregando .linha i{background:#fafafa}
@keyframes tb-linha{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
@media (prefers-reduced-motion:reduce){#carregando .linha i{animation-duration:3s}}
`
