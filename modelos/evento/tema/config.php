<?php
// Configuração do tema Evento (lida por tema_config()).
$ev = tema_evento();
return [
    'css' => ['css/fontes.css', 'css/base.css', 'css/evento.css'],
    'js' => ['js/evento.js'],
    'cor' => '#ff5a1f',
    'tema_cor' => 'dark',
    'menu' => [['Sobre', '#sobre'], ['Palestrantes', '#palestrantes'], ['Programação', '#programacao'], ['Local', '#local']],
    'acao' => [$ev['cta_texto'], $ev['cta_link']],
    'rodape' => [
        'Evento' => [['Sobre', '#sobre'], ['Palestrantes', '#palestrantes'], ['Programação', '#programacao'], ['Ingressos', '#ingressos']],
        'Informações' => [['Local', '#local'], ['Dúvidas', '#faq'], ['Notícias', '/blog']],
    ],
    'blog' => 'Notícias',
];
