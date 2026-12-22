<?php
// Blocos da página inicial. Cada um é desenhado por tema/secoes/<chave>.php, que recebe $bloco.
//   campos    textos do próprio bloco ('padrao' = o que aparece antes de o cliente mexer)
//   conteudo  tipos do tipobox.json editados dentro do bloco: true = todos os campos, ou a lista dos que interessam
//   ancora    id da seção no site (some do menu quando o bloco sai da página)
return [
    'paginas' => [
        'inicio' => [
            'nome' => 'Página inicial', 'rota' => '/',
            'blocos' => ['topo', 'parceiros', 'beneficios', 'passos', 'planos', 'depoimentos', 'faq', 'chamada'],
        ],
    ],
    'blocos' => [
        'topo' => [
            'nome' => 'Topo', 'icone' => 'layout', 'descricao' => 'Título, chamada e imagem do produto', 'unico' => true,
            'conteudo' => ['inicio' => ['titulo', 'selo', 'subtitulo', 'cta_texto', 'cta_link', 'cta2_texto', 'cta2_link', 'imagem', 'video']],
        ],
        'parceiros' => [
            'nome' => 'Parceiros', 'icone' => 'handshake', 'descricao' => 'Logos de quem usa', 'unico' => true,
            'campos' => [['nome' => 'titulo', 'rotulo' => 'Título', 'tipo' => 'texto', 'padrao' => 'Empresas que usam']],
            'conteudo' => ['parceiro' => true],
        ],
        'beneficios' => [
            'nome' => 'Benefícios', 'icone' => 'sparkles', 'descricao' => 'O que o cliente ganha', 'unico' => true, 'ancora' => 'beneficios',
            'campos' => tema_campos_cabeca('Benefícios', 'O que muda quando você usa'),
            'conteudo' => ['beneficio' => true],
        ],
        'passos' => [
            'nome' => 'Como funciona', 'icone' => 'list-ordered', 'descricao' => 'Passo a passo (até 4)', 'unico' => true, 'ancora' => 'como-funciona',
            'campos' => tema_campos_cabeca('Como funciona', 'Do cadastro ao resultado em {total} passos', null, '{total} vira o número de passos.'),
            'conteudo' => ['passo' => true],
        ],
        'planos' => [
            'nome' => 'Planos', 'icone' => 'tag', 'descricao' => 'Preços e o que cada plano inclui', 'unico' => true, 'ancora' => 'planos',
            'campos' => tema_campos_cabeca('Planos', 'Escolha o plano e comece hoje', 'Troque de plano ou cancele quando quiser.'),
            'conteudo' => ['plano' => true],
        ],
        'depoimentos' => [
            'nome' => 'Depoimentos', 'icone' => 'quote', 'descricao' => 'O que dizem os clientes', 'unico' => true, 'ancora' => 'depoimentos',
            'campos' => tema_campos_cabeca('Depoimentos', 'O que dizem os clientes'),
            'conteudo' => ['depoimento' => true],
        ],
        'faq' => [
            'nome' => 'Perguntas frequentes', 'icone' => 'circle-help', 'descricao' => 'Dúvidas e respostas', 'unico' => true, 'ancora' => 'faq',
            'campos' => tema_campos_cabeca('Dúvidas', 'Perguntas frequentes'),
            'conteudo' => ['faq' => true],
        ],
        'chamada' => [
            'nome' => 'Chamada final', 'icone' => 'megaphone', 'descricao' => 'Último convite, com o botão principal', 'unico' => true,
            'conteudo' => ['inicio' => ['chamada_final', 'cta_texto', 'cta_link']],
        ],
    ] + require __DIR__ . '/blocos-base.php',
];
