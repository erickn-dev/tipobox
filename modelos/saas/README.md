# Modelo SaaS / produto

Modelo que a central copia ao criar um site novo. Landing page escura no formato "anatomia de landing page":
navbar fixa → topo (selo, título, subtítulo, 2 botões, imagem/vídeo) → parceiros → benefícios (bento) →
como funciona (3 passos) → planos (o do meio em destaque) → depoimentos → perguntas frequentes → chamada final → rodapé.

- `tipobox.json`: dados do site e tipos editáveis no /tb-admin (cada seção é um tipo).
- `conteudo-inicial.json`: conteúdo de exemplo que o `novo-site` grava no banco, para o site já nascer completo.
- `tema/`: templates PHP. Use só as funções `tb_*` do núcleo (`nucleo/funcoes.php`); ajudantes do tema em `tema/funcoes-tema.php`.

Tipos com `"unico": true` (o "Topo do site") têm um item só.

## Animações (padrão em todo site novo)

GSAP + ScrollTrigger, Lenis (rolagem suave) e Motion, servidos de `tema/assets/vendor/` (sem CDN).
O código fica em `tema/assets/animacoes.js`. Para um elemento novo aparecer animado ao rolar, ponha `data-revelar` nele.
Quem usa "reduzir movimento" no sistema vê o site sem animação.
