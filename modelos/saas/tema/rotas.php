<?php
// Rotas públicas do site: caminho => template (em tema/). {slug} vira a variável $slug no template.
// A rota genérica '/{slug}' (páginas de conteúdo) precisa ser sempre a última.
return [
    '/' => 'inicio.php',
    '/blog' => 'blog.php',
    '/blog/{slug}' => 'post.php',
    '/{slug}' => 'pagina.php',
];
