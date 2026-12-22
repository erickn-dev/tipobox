<?php
// Ajudantes comuns a todos os modelos (só apresentação).
// O modelo põe os dele em tema/funcoes-tema.php e a configuração em tema/config.php.

if (is_file(__DIR__ . '/funcoes-tema.php')) {
    require_once __DIR__ . '/funcoes-tema.php';
}

/**
 * Configuração do tema (tema/config.php): css, js, cor padrão, marca, menu, ação do topo, colunas do rodapé.
 * Lida uma vez por requisição.
 */
function tema_config(): array
{
    static $cfg = null;
    if ($cfg === null) {
        $cfg = array_replace([
        'css' => ['css/base.css'],
        'js' => [],
        'cor' => '#2f5bff',
        'marca' => tb_site('nome'),
        'menu' => [],
        'acao' => null,
        'rodape' => [],
        'redes' => [],
        'blog' => 'Blog',
        'tema_cor' => 'light',
    ], require __DIR__ . '/config.php');
        $cfg['menu'] = tema_so_visiveis($cfg['menu']);
        $cfg['rodape'] = array_filter(array_map('tema_so_visiveis', $cfg['rodape']));
    }
    return $cfg;
}

/** Tira do menu os links para seções (#planos) que não estão na página inicial. */
function tema_so_visiveis(array $links): array
{
    static $ancoras = null;
    $ancoras ??= TipoBox\Pagina::ancoras('inicio');
    return array_values(array_filter($links, fn ($l) => !str_starts_with($l[1], '#') || ($ancoras[substr($l[1], 1)] ?? true)));
}

/** Campos de cabeçalho de um bloco (tema/blocos.php): rótulo, título e texto, com os padrões do tema. */
function tema_campos_cabeca(?string $rotulo, string $titulo, ?string $texto = null, ?string $ajuda = null): array
{
    return array_values(array_filter([
        $rotulo === null ? null : ['nome' => 'rotulo', 'rotulo' => 'Texto pequeno acima do título', 'tipo' => 'texto', 'padrao' => $rotulo],
        ['nome' => 'titulo', 'rotulo' => 'Título', 'tipo' => 'texto', 'padrao' => $titulo] + ($ajuda ? ['ajuda' => $ajuda] : []),
        ['nome' => 'texto', 'rotulo' => 'Texto abaixo do título', 'tipo' => 'texto_longo', 'padrao' => $texto],
    ]));
}

/** Rótulo, título e texto do bloco (só o que estiver preenchido). $trocas: ['{total}' => 3] */
function tema_textos(TipoBox\Bloco $b, array $trocas = []): string
{
    $v = fn (string $c) => tb_e(strtr((string) $b->campo($c), $trocas));
    return ($b->campo('rotulo') ? '<p class="rotulo">' . $v('rotulo') . '</p>' : '')
        . ($b->campo('titulo') ? '<h2>' . $v('titulo') . '</h2>' : '')
        . ($b->campo('texto') ? '<p>' . nl2br($v('texto')) . '</p>' : '');
}

/** Cabeçalho padrão de uma seção. $extra: HTML já pronto que vai no fim. */
function tema_cabeca(TipoBox\Bloco $b, array $trocas = [], string $extra = ''): void
{
    $html = tema_textos($b, $trocas) . $extra;
    if ($html !== '') {
        echo '<div class="cabeca" data-revelar>' . $html . '</div>';
    }
}

/** Botão opcional do bloco (campos botao_texto e botao_link). */
function tema_botao(TipoBox\Bloco $b, string $classe = 'botao-primario'): string
{
    return $b->campo('botao_texto') && $b->campo('botao_link')
        ? '<p class="bloco-botao"><a class="botao ' . $classe . '" href="' . tb_e(tema_link($b->campo('botao_link'))) . '">' . tb_e($b->campo('botao_texto')) . '</a></p>'
        : '';
}

/** Link de menu: âncoras (#secao) apontam para a página inicial quando você está em outra página. */
function tema_link(string $href): string
{
    $naInicio = strtok($_SERVER['REQUEST_URI'] ?? '/', '?') === '/';
    return str_starts_with($href, '#') && !$naInicio ? '/' . $href : $href;
}

/** Texto com um item por linha → lista. */
function tema_linhas(?string $texto): array
{
    return array_values(array_filter(array_map('trim', explode("\n", (string) $texto))));
}

/** "valor|rótulo" por linha → [[valor, rótulo], ...] */
function tema_pares(?string $texto): array
{
    $saida = [];
    foreach (tema_linhas($texto) as $l) {
        [$v, $r] = array_pad(explode('|', $l, 2), 2, '');
        $saida[] = [trim($v), trim($r)];
    }
    return $saida;
}

function tema_iniciais(string $nome): string
{
    $p = preg_split('/\s+/', trim($nome)) ?: [];
    $ultima = count($p) > 1 ? $p[count($p) - 1] : '';
    return mb_strtoupper(mb_substr($p[0] ?? '', 0, 1) . mb_substr($ultima, 0, 1));
}

/** Link comum do YouTube → endereço de embed (sem cookies). */
function tema_youtube(?string $url): ?string
{
    if (!$url || !preg_match('#(?:youtu\.be/|v=|embed/|shorts/)([A-Za-z0-9_-]{11})#', $url, $m)) {
        return null;
    }
    return 'https://www.youtube-nocookie.com/embed/' . $m[1];
}

/** Cor de destaque (tipobox.json → site.cor), só se for um hex válido. */
function tema_cor(): string
{
    $padrao = tema_config()['cor'];
    $c = (string) tb_site('cor', $padrao);
    return preg_match('/^#[0-9a-f]{3,8}$/i', $c) ? $c : $padrao;
}

/** Ícones de linha (Lucide, ISC), 18px, traço 1.5, na cor do texto. */
function tema_icone(string $nome, string $classe = 'icone'): string
{
    static $p = [
        'seta' => '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
        'seta-volta' => '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
        'externo' => '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
        'mais' => '<path d="M5 12h14"/><path d="M12 5v14"/>',
        'check' => '<path d="M20 6 9 17l-5-5"/>',
        'fechar' => '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
        'menu' => '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>',
        'local' => '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
        'relogio' => '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        'calendario' => '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
        'email' => '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    ];
    return '<svg class="' . $classe . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . ($p[$nome] ?? '') . '</svg>';
}
