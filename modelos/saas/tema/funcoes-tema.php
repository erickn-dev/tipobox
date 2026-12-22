<?php
// Ajudantes do tema SaaS. Os comuns estão em funcoes-base.php.

/** O item único "Topo do site", com valores padrão se ainda não foi cadastrado. */
function tema_inicio(): array
{
    static $t = null;
    if ($t !== null) {
        return $t;
    }
    $i = tb_itens('inicio', ['limite' => 1])[0] ?? null;
    $c = fn (string $k, $p = null) => $i?->campo($k) ?: $p;
    return $t = [
        'titulo' => $i?->titulo ?? tb_site('nome'),
        'selo' => $c('selo'),
        'subtitulo' => $c('subtitulo', tb_site('descricao')),
        'cta_texto' => $c('cta_texto', 'Começar'),
        'cta_link' => $c('cta_link', '#planos'),
        'cta2_texto' => $c('cta2_texto'),
        'cta2_link' => $c('cta2_link', '#como-funciona'),
        'imagem' => $c('imagem'),
        'video' => $c('video'),
        'chamada_final' => $c('chamada_final', 'Pronto para começar?'),
    ];
}
