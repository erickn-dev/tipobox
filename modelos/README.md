# Modelos de site

**Antes de criar ou mudar um modelo, leia [ESPECIFICACAO.md](ESPECIFICACAO.md)** (o que precisa ser lista, e como).

Cada pasta é um modelo que a central oferece em "Novo site" (`bin/tipobox novo-site <slug> --modelo=<pasta>`).

| Pasta | Para quê |
|---|---|
| `saas/` | Produto/serviço (landing de conversão) |
| `evento/` | Evento: data, contagem regressiva, palestrantes, programação, ingressos, local |
| `portfolio/` | Portfólio pessoal: projetos com página própria, serviços, trajetória, contato |

Todos herdam de `_base/` (topo, rodapé, blog, páginas, botões, animações): o `novo-site` copia a base e depois o modelo por cima.
Cada modelo tem `modelo.json` (nome e descrição), `tipobox.json` (tipos), `conteudo-inicial.json` (exemplo) e `tema/`:
`config.php` (menu, botão do topo, rodapé, css/js), `inicio.php` (a ordem das seções), `secoes/*.php` (uma seção por arquivo)
e `assets/css/<modelo>.css` (tokens + o que é próprio). Veja `_base/README.md`.

Os previews da central ficam em `central/public/modelos/<id>.jpg` e `<id>-inteira.jpg`, gerados por `central/scripts/previews.mjs`.
