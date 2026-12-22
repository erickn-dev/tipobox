# Base dos modelos

O `novo-site` copia esta pasta primeiro e depois o modelo escolhido por cima (o que o modelo tiver com o mesmo nome substitui o da base).

- `tema/funcoes-base.php`: ajudantes comuns (`tema_config`, `tema_cabeca`, `tema_icone`, `tema_linhas`…)
- `tema/partes/`: cabeçalho, rodapé e lista de posts, lidos de `tema/config.php` do modelo (menu, ação, colunas do rodapé, css e js)
- `tema/blog.php`, `post.php`, `pagina.php`, `404.php`
- `tema/assets/css/base.css`: reset, tokens padrão, botões, topo, rodapé, FAQ, blog, prosa
- `tema/assets/js/animacoes.js`: Lenis + entrada do topo + revelar ao rolar (`data-hero`, `data-revelar`, `data-grupo`)
- `tema/assets/vendor/`: GSAP, ScrollTrigger, Lenis, Motion

## Como um modelo se organiza

```
tema/config.php          css, js, cor padrão, menu, botão do topo, rodapé
tema/funcoes-tema.php    ajudantes só do modelo
tema/inicio.php          cabeçalho + tb_pagina('inicio') + rodapé
tema/blocos.php          as seções da página inicial: ordem padrão, textos padrão e o que o painel deixa editar
tema/blocos-base.php     seções comuns a todo modelo (texto, imagem e texto, vídeo, fotos)
tema/secoes/*.php        uma seção por arquivo; recebe $bloco ($bloco->campo('titulo')) e busca os próprios itens
tema/assets/css/         fontes.css + <modelo>.css (tokens no :root + o que é próprio)
tema/assets/fontes/      woff2 servidos pelo próprio site
```
