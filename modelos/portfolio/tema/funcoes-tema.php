<?php
// Ajudantes do tema Portfólio. Os comuns estão em funcoes-base.php.

function tema_perfil(): array
{
    static $p = null;
    if ($p !== null) {
        return $p;
    }
    $i = tb_itens('perfil', ['limite' => 1])[0] ?? null;
    $c = fn (string $k, $padrao = null) => $i?->campo($k) ?: $padrao;
    return $p = [
        'nome' => $i?->titulo ?? tb_site('nome'),
        'funcao' => $c('funcao'),
        'apresentacao' => $c('apresentacao', tb_site('descricao')),
        'foto' => $c('foto'),
        'disponivel' => (bool) $c('disponivel', false),
        'cidade' => $c('cidade'),
        'sobre' => $c('sobre'),
        'chamada_contato' => $c('chamada_contato', 'Vamos conversar?'),
        'redes' => array_filter([
            'WhatsApp' => $c('whatsapp'),
            'Instagram' => $c('instagram'),
            'LinkedIn' => $c('linkedin'),
            'Behance' => $c('behance'),
            'Currículo' => $c('cv'),
        ]),
    ];
}

/** Número de catálogo: 1 → "01". */
function tema_n(int $n): string
{
    return str_pad((string) $n, 2, '0', STR_PAD_LEFT);
}

/** Tom de papel para a capa de projeto sem imagem (varia pelo nome, sempre neutro). */
function tema_papel(string $nome): string
{
    return ['#ece5d8', '#e6ddcd', '#efe9df', '#e2d9c8'][crc32($nome) % 4];
}
