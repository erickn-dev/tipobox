<?php
declare(strict_types=1);

// Funções que os temas usam. Mantidas estáveis entre versões: só acrescentar, nunca mudar a assinatura.

use TipoBox\Conteudo;
use TipoBox\Db;
use TipoBox\Entidade\Item;
use TipoBox\Markdown;
use TipoBox\NaoEncontrado;
use TipoBox\Pagina;
use TipoBox\Seo;
use TipoBox\Site;
use TipoBox\Tema;

/** Escapa texto para HTML. */
function tb_e(mixed $texto): string
{
    return htmlspecialchars((string) $texto, ENT_QUOTES | ENT_HTML5, 'UTF-8');
}

/** Dado do site (tipobox.json → site). */
function tb_site(string $chave, mixed $padrao = null): mixed
{
    return Site::info($chave, $padrao);
}

/**
 * Itens publicados de um tipo.
 * @param array{limite?:int, ordem?:'ordem'|'recentes', onde?:array<string,mixed>} $opcoes  onde: filtra por campo (ex.: ['formato' => 'curto'])
 * @return list<Item>
 */
function tb_itens(string $tipo, array $opcoes = []): array
{
    // Sem "ordem", vale a do tipo no tipobox.json (a que o cliente arrasta no painel, se for manual)
    $ordem = isset($opcoes['ordem']) ? ($opcoes['ordem'] === 'recentes' ? 'recentes' : 'manual') : null;
    $itens = ($ordem === 'recentes' ? null : Pagina::itensPrevia($tipo)) ?? Conteudo::itens($tipo, true, $ordem);
    foreach ($opcoes['onde'] ?? [] as $campo => $valor) {
        $itens = array_values(array_filter($itens, fn (Item $i) => ($i->campos[$campo] ?? null) === $valor));
    }
    return isset($opcoes['limite']) ? array_slice($itens, 0, (int) $opcoes['limite']) : $itens;
}

/** Um item publicado pelo slug, ou null. */
function tb_item(string $tipo, string $slug): ?Item
{
    return Db::em()->getRepository(Item::class)->findOneBy(['tipo' => $tipo, 'slug' => $slug, 'publicado' => true]);
}

/** Interrompe o template e responde 404 de verdade. */
function tb_404(): never
{
    throw new NaoEncontrado();
}

/** Tags de SEO do <head>. Passe um Item ou um array (titulo, descricao, imagem, caminho, tipo, jsonld). */
function tb_seo(Item|array $dados = []): string
{
    return Seo::head($dados instanceof Item ? Seo::doItem($dados) : $dados);
}

/** URL pública de um item (para tipos com página própria). */
function tb_url(Item $item): string
{
    return (string) Site::urlItem($item->tipo, $item->slug);
}

/** Markdown → HTML seguro. */
function tb_markdown(?string $md): string
{
    return $md ? Markdown::html($md) : '';
}

/** Inclui um pedaço do tema (tema/partes/<nome>.php), passando variáveis. */
function tb_parte(string $nome, array $vars = []): void
{
    echo Tema::render('partes/' . $nome . '.php', $vars);
}

/** Desenha os blocos de uma página (tema/blocos.php), na ordem escolhida no painel. */
function tb_pagina(string $id): void
{
    echo Pagina::render($id);
}

/** Endereço de um arquivo do tema (css, js, imagens em tema/assets/). */
function tb_asset(string $caminho): string
{
    $arq = Tema::dir() . '/assets/' . ltrim($caminho, '/');
    $v = is_file($arq) ? '?v=' . filemtime($arq) : '';
    return '/tema/assets/' . ltrim($caminho, '/') . $v;
}

/** Data formatada em português. */
function tb_data(?\DateTimeInterface $d, string $formato = 'd/m/Y'): string
{
    return $d ? $d->format($formato) : '';
}
