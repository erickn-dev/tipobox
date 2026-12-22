<?php
require_once __DIR__ . '/funcoes-base.php';

tb_parte('cabecalho', ['seo' => tb_seo(['descricao' => tema_inicio()['subtitulo']])]);

// Os blocos e os textos padrão estão em tema/blocos.php. A ordem é escolhida no painel ("Página inicial").
tb_pagina('inicio');

tb_parte('rodape');
