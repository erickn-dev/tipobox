<?php
// Blocos que todo modelo tem. O modelo soma os dele em tema/blocos.php.
$botao = [
    ['nome' => 'botao_texto', 'rotulo' => 'Botão (texto)', 'tipo' => 'texto', 'ajuda' => 'Opcional.'],
    ['nome' => 'botao_link', 'rotulo' => 'Botão (link)', 'tipo' => 'link'],
];
return [
    'texto' => [
        'nome' => 'Texto', 'icone' => 'file-text', 'descricao' => 'Título e texto formatado',
        'campos' => [
            ['nome' => 'titulo', 'rotulo' => 'Título', 'tipo' => 'texto', 'padrao' => 'Um título'],
            ['nome' => 'texto', 'rotulo' => 'Texto', 'tipo' => 'markdown', 'padrao' => 'Escreva aqui.'],
            ['nome' => 'alinhamento', 'rotulo' => 'Alinhamento', 'tipo' => 'opcao', 'opcoes' => ['esquerda', 'centro'], 'padrao' => 'esquerda'],
            ...$botao,
        ],
    ],
    'imagem_texto' => [
        'nome' => 'Imagem e texto', 'icone' => 'image-text', 'descricao' => 'Imagem de um lado, texto do outro',
        'campos' => [
            ['nome' => 'titulo', 'rotulo' => 'Título', 'tipo' => 'texto', 'padrao' => 'Um título'],
            ['nome' => 'texto', 'rotulo' => 'Texto', 'tipo' => 'markdown', 'padrao' => 'Escreva aqui.'],
            ['nome' => 'imagem', 'rotulo' => 'Imagem', 'tipo' => 'imagem'],
            ['nome' => 'lado', 'rotulo' => 'Lado da imagem', 'tipo' => 'opcao', 'opcoes' => ['direita', 'esquerda'], 'padrao' => 'direita'],
            ...$botao,
        ],
    ],
    'video' => [
        'nome' => 'Vídeo', 'icone' => 'video', 'descricao' => 'YouTube ou Vimeo',
        'campos' => [
            ['nome' => 'titulo', 'rotulo' => 'Título', 'tipo' => 'texto'],
            ['nome' => 'link', 'rotulo' => 'Link do vídeo', 'tipo' => 'link', 'ajuda' => 'YouTube ou Vimeo.'],
        ],
    ],
    'fotos' => [
        'nome' => 'Fotos', 'icone' => 'image', 'descricao' => 'Grade de imagens',
        'campos' => [
            ['nome' => 'titulo', 'rotulo' => 'Título', 'tipo' => 'texto'],
            ['nome' => 'fotos', 'rotulo' => 'Fotos', 'tipo' => 'galeria'],
        ],
    ],
];
