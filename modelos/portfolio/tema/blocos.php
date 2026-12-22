<?php
// Blocos da página inicial. Cada um é desenhado por tema/secoes/<chave>.php, que recebe $bloco.
//   campos    textos do próprio bloco ('padrao' = o que aparece antes de o cliente mexer)
//   conteudo  tipos do tipobox.json editados dentro do bloco: true = todos os campos, ou a lista dos que interessam
//   ancora    id da seção no site (some do menu quando o bloco sai da página)
$titulo = fn (string $padrao) => ['nome' => 'titulo', 'rotulo' => 'Título', 'tipo' => 'texto', 'padrao' => $padrao];
return [
    'paginas' => [
        'inicio' => [
            'nome' => 'Página inicial', 'rota' => '/',
            'blocos' => ['topo', 'trabalhos', 'servicos', 'clientes', 'sobre', 'depoimentos', 'contato'],
        ],
    ],
    'blocos' => [
        'topo' => [
            'nome' => 'Topo', 'icone' => 'layout', 'descricao' => 'Apresentação e foto', 'unico' => true,
            'conteudo' => ['perfil' => ['titulo', 'apresentacao', 'funcao', 'cidade', 'foto', 'disponivel']],
        ],
        'trabalhos' => [
            'nome' => 'Trabalhos', 'icone' => 'image', 'descricao' => 'Projetos em destaque', 'unico' => true, 'ancora' => 'trabalhos',
            'campos' => [$titulo('Trabalhos selecionados'), ['nome' => 'link_texto', 'rotulo' => 'Texto do link para todos', 'tipo' => 'texto', 'padrao' => 'Todos os projetos']],
            'conteudo' => ['projeto' => true],
        ],
        'servicos' => [
            'nome' => 'Serviços', 'icone' => 'briefcase', 'descricao' => 'O que você faz', 'unico' => true, 'ancora' => 'servicos',
            'campos' => tema_campos_cabeca(null, 'O que eu faço'),
            'conteudo' => ['servico' => true],
        ],
        'clientes' => [
            'nome' => 'Clientes', 'icone' => 'handshake', 'descricao' => 'Logos ou nomes', 'unico' => true,
            'campos' => [$titulo('Clientes')],
            'conteudo' => ['cliente' => true],
        ],
        'sobre' => [
            'nome' => 'Sobre', 'icone' => 'user', 'descricao' => 'Quem é você e a trajetória', 'unico' => true, 'ancora' => 'sobre',
            'campos' => [$titulo('Sobre'), ['nome' => 'trajetoria', 'rotulo' => 'Título da trajetória', 'tipo' => 'texto', 'padrao' => 'Trajetória']],
            'conteudo' => ['perfil' => ['sobre'], 'experiencia' => true],
        ],
        'depoimentos' => [
            'nome' => 'Depoimentos', 'icone' => 'quote', 'descricao' => 'O que dizem os clientes', 'unico' => true,
            'campos' => tema_campos_cabeca(null, ''),
            'conteudo' => ['depoimento' => true],
        ],
        'contato' => [
            'nome' => 'Contato', 'icone' => 'megaphone', 'descricao' => 'Chamada, e-mail e redes', 'unico' => true, 'ancora' => 'contato',
            'conteudo' => ['perfil' => ['chamada_contato', 'whatsapp', 'instagram', 'linkedin', 'behance', 'cv']],
        ],
    ] + require __DIR__ . '/blocos-base.php',
];
