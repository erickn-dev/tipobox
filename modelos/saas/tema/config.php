<?php
// Configuração do tema SaaS (lida por tema_config()).
$topo = tema_inicio();
return [
    'css' => ['css/fontes.css', 'css/base.css', 'css/saas.css'],
    'cor' => '#6b9bff',
    'tema_cor' => 'dark',
    'menu' => [['Benefícios', '#beneficios'], ['Como funciona', '#como-funciona'], ['Planos', '#planos'], ['Blog', '/blog']],
    'acao' => [$topo['cta_texto'], $topo['cta_link']],
    'rodape' => [
        'Produto' => [['Benefícios', '#beneficios'], ['Como funciona', '#como-funciona'], ['Planos', '#planos']],
        'Ajuda' => [['Perguntas frequentes', '#faq'], ['Blog', '/blog']],
    ],
];
