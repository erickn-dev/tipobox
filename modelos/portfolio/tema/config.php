<?php
// Configuração do tema Portfólio (lida por tema_config()).
$perfil = tema_perfil();
return [
    'css' => ['css/fontes.css', 'css/base.css', 'css/portfolio.css'],
    'js' => ['js/portfolio.js'],
    'cor' => '#2b4acb',
    'marca' => $perfil['nome'],
    'menu' => [['Trabalhos', '/projetos'], ['Serviços', '#servicos'], ['Sobre', '#sobre']],
    'acao' => ['Contato', '#contato'],
    'rodape' => [
        'Navegação' => [['Trabalhos', '/projetos'], ['Serviços', '#servicos'], ['Sobre', '#sobre'], ['Blog', '/blog']],
    ],
    'redes' => $perfil['redes'],
];
