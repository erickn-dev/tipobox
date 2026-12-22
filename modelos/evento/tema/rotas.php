<?php
// Rotas públicas: caminho => template (em tema/). A rota '/{slug}' (páginas) fica sempre por último.
return [
    '/' => 'inicio.php',
    '/blog' => 'blog.php',
    '/blog/{slug}' => 'post.php',
    '/{slug}' => 'pagina.php',
];
