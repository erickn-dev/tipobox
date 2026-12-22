<?php
// Blocos da página inicial. Cada um é desenhado por tema/secoes/<chave>.php, que recebe $bloco.
//   campos    textos do próprio bloco ('padrao' = o que aparece antes de o cliente mexer)
//   conteudo  tipos do tipobox.json editados dentro do bloco: true = todos os campos, ou a lista dos que interessam
//   ancora    id da seção no site (some do menu quando o bloco sai da página)
$rotulo = fn (string $padrao) => [['nome' => 'rotulo', 'rotulo' => 'Texto pequeno acima do título', 'tipo' => 'texto', 'padrao' => $padrao]];
return [
    'paginas' => [
        'inicio' => [
            'nome' => 'Página inicial', 'rota' => '/',
            'blocos' => ['topo', 'numeros', 'sobre', 'palestrantes', 'programacao', 'ingressos', 'local', 'patrocinadores', 'galeria', 'faq', 'chamada'],
        ],
    ],
    'blocos' => [
        'topo' => [
            'nome' => 'Topo', 'icone' => 'layout', 'descricao' => 'Nome, data, local e contagem', 'unico' => true,
            'conteudo' => ['evento' => ['titulo', 'edicao', 'subtitulo', 'data_inicio', 'data_fim', 'horario', 'cidade', 'local_nome', 'imagem', 'cta_texto', 'cta_link']],
        ],
        'numeros' => [
            'nome' => 'Números', 'icone' => 'hash', 'descricao' => 'O evento em números', 'unico' => true,
            'conteudo' => ['evento' => ['numeros']],
        ],
        'sobre' => [
            'nome' => 'Sobre', 'icone' => 'file-text', 'descricao' => 'O que é o evento, com vídeo', 'unico' => true, 'ancora' => 'sobre',
            'campos' => $rotulo('Sobre o evento'),
            'conteudo' => ['evento' => ['sobre_titulo', 'sobre_texto', 'video']],
        ],
        'palestrantes' => [
            'nome' => 'Palestrantes', 'icone' => 'mic', 'descricao' => 'Quem sobe ao palco', 'unico' => true, 'ancora' => 'palestrantes',
            'campos' => tema_campos_cabeca('Palestrantes', 'Quem sobe ao palco'),
            'conteudo' => ['palestrante' => true],
        ],
        'programacao' => [
            'nome' => 'Programação', 'icone' => 'calendar', 'descricao' => 'Agenda por dia', 'unico' => true, 'ancora' => 'programacao',
            'campos' => tema_campos_cabeca('Programação', 'Dia a dia'),
            'conteudo' => ['atividade' => true],
        ],
        'ingressos' => [
            'nome' => 'Ingressos', 'icone' => 'ticket', 'descricao' => 'Tipos e preços', 'unico' => true, 'ancora' => 'ingressos',
            'campos' => tema_campos_cabeca('Ingressos', 'Escolha o seu passe'),
            'conteudo' => ['ingresso' => true],
        ],
        'local' => [
            'nome' => 'Local', 'icone' => 'map-pin', 'descricao' => 'Endereço e mapa', 'unico' => true, 'ancora' => 'local',
            'campos' => $rotulo('Local'),
            'conteudo' => ['evento' => ['local_nome', 'endereco', 'como_chegar']],
        ],
        'patrocinadores' => [
            'nome' => 'Patrocinadores', 'icone' => 'handshake', 'descricao' => 'Logos por cota', 'unico' => true,
            'campos' => tema_campos_cabeca('Patrocínio', 'Quem faz acontecer'),
            'conteudo' => ['patrocinador' => true],
        ],
        'galeria' => [
            'nome' => 'Galeria', 'icone' => 'image', 'descricao' => 'Fotos de edições anteriores', 'unico' => true,
            'campos' => tema_campos_cabeca('Edições anteriores', 'Como foi'),
            'conteudo' => ['foto' => true],
        ],
        'faq' => [
            'nome' => 'Perguntas frequentes', 'icone' => 'circle-help', 'descricao' => 'Dúvidas e respostas', 'unico' => true, 'ancora' => 'faq',
            'campos' => tema_campos_cabeca('Dúvidas', 'Perguntas frequentes'),
            'conteudo' => ['faq' => true],
        ],
        'chamada' => [
            'nome' => 'Chamada final', 'icone' => 'megaphone', 'descricao' => 'Último convite, com o botão de ingresso', 'unico' => true,
            'conteudo' => ['evento' => ['chamada_final', 'cta_texto', 'cta_link']],
        ],
    ] + require __DIR__ . '/blocos-base.php',
];
