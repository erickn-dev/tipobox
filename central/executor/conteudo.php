<?php
declare(strict_types=1);

// Lê e grava o conteúdo de um site local com as mesmas validações do /tb-admin. Usado pela IA (central/src/lib/ia.server.ts).
// Uso: echo '{"acao":"listar","tipo":"beneficio"}' | php conteudo.php <raiz-do-site>
if (PHP_SAPI !== 'cli' || !is_file(($argv[1] ?? '') . '/config.php')) {
    fwrite(STDERR, "Site não encontrado ou não instalado.\n");
    exit(1);
}
define('TB_RAIZ', realpath($argv[1]));
require TB_RAIZ . '/tipobox/bootstrap.php';

use TipoBox\{Arquivo, Cache, Conteudo, Db, ErroHttp, Pagina, Site, Uploads};
use TipoBox\Entidade\{Item, Midia};

/** Tipo com "_" é interno (página, arquivo): não passa por aqui. */
function achar(mixed $id): Item
{
    $i = Db::em()->find(Item::class, (int) $id);
    return $i && !str_starts_with($i->tipo, '_') ? $i : throw new ErroHttp(404, 'Item não encontrado.');
}

function salvarItem(array $d): array
{
    if (!empty($d['id'])) {
        $item = achar($d['id']);
    } else {
        $def = Conteudo::exigirTipo($d['tipo']);
        // Tipo único (ex.: "Topo do site") tem um item só: salvar de novo é editar
        $item = !empty($def['unico']) ? (Conteudo::itens($d['tipo'], false)[0] ?? null) : null;
        if (!$item) {
            $item = new Item($d['tipo']);
            $item->ordem = Conteudo::proximaOrdem($d['tipo']);
            $d += ['publicado' => true];
        }
    }
    Conteudo::preencher($item, $d);
    Db::em()->persist($item);
    Db::em()->flush();
    return $item->json();
}

function verPagina(string $id): array
{
    $p = Pagina::carregar($id);
    return ['pagina' => $p['pagina'], 'secoes' => $p['blocos'], 'secoes_disponiveis' => $p['catalogo']];
}

/** Muda só o que veio: textos, ocultar, seções novas e ordem. O resto da página fica como está. */
function salvarPagina(array $d): array
{
    $blocos = array_map(fn ($b) => ['id' => $b->id, 'tipo' => $b->tipo, 'campos' => $b->campos, 'oculto' => $b->oculto], Pagina::blocos($d['pagina']));
    $pos = fn (string $id) => array_search($id, array_column($blocos, 'id'), true);
    foreach ($d['mudar'] ?? [] as $m) {
        $n = $pos($m['id']);
        $n !== false || throw new ErroHttp(404, 'Seção não encontrada: ' . $m['id']);
        if ($sobra = array_diff(array_keys($m['campos'] ?? []), array_column(Pagina::defBloco($blocos[$n]['tipo'])['campos'], 'nome'))) {
            throw new ErroHttp(422, 'A seção ' . $m['id'] . ' não tem: ' . implode(', ', $sobra));
        }
        $blocos[$n]['campos'] = ($m['campos'] ?? []) + $blocos[$n]['campos'];
        $blocos[$n]['oculto'] = $m['oculto'] ?? $blocos[$n]['oculto'];
    }
    foreach ($d['adicionar'] ?? [] as $a) {
        $n = isset($a['depois_de']) ? $pos($a['depois_de']) : count($blocos) - 1;
        $n !== false || throw new ErroHttp(404, 'Seção não encontrada: ' . $a['depois_de']);
        array_splice($blocos, $n + 1, 0, [['id' => $a['tipo'] . '-' . bin2hex(random_bytes(3)), 'tipo' => $a['tipo'], 'campos' => $a['campos'] ?? [], 'oculto' => false]]);
    }
    if (isset($d['ordem'])) {
        $ids = array_column($blocos, 'id');
        if (count($d['ordem']) !== count($ids) || array_diff($ids, $d['ordem'])) {
            throw new ErroHttp(422, 'A ordem precisa ter todas as seções, uma vez cada: ' . implode(', ', $ids));
        }
        $por = array_column($blocos, null, 'id');
        $blocos = array_map(fn ($id) => $por[$id], $d['ordem']);
    }
    Pagina::salvar($d['pagina'], ['blocos' => $blocos]);
    return verPagina($d['pagina']);
}

/** Guarda uma imagem deste computador em uploads/, como o envio do painel faz. */
function guardarImagem(string $origem): array
{
    $ext = is_file($origem) ? (['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif', 'image/avif' => 'avif'][(new finfo(FILEINFO_MIME_TYPE))->file($origem)] ?? null) : null;
    $ext ?? throw new ErroHttp(415, 'Não achei uma imagem JPG, PNG, WEBP, GIF ou AVIF nesse caminho.');
    filesize($origem) <= 8 * 1024 * 1024 || throw new ErroHttp(413, 'Imagem maior que 8 MB.');
    $m = new Midia();
    $m->arquivo = date('Y/m') . '/' . bin2hex(random_bytes(12)) . '.' . $ext;
    $destino = TB_RAIZ . '/uploads/' . $m->arquivo;
    is_dir(dirname($destino)) || mkdir(dirname($destino), 0755, true);
    Uploads::protegerPasta();
    copy($origem, $destino) || throw new ErroHttp(500, 'Não consegui copiar a imagem.');
    $m->nomeOriginal = mb_substr(basename($origem), 0, 255);
    $m->mime = (string) (new finfo(FILEINFO_MIME_TYPE))->file($destino);
    $m->tamanho = (int) filesize($destino);
    [$m->largura, $m->altura] = @getimagesize($destino) ?: [null, null];
    Db::em()->persist($m);
    Db::em()->flush();
    return ['caminho' => '/uploads/' . $m->arquivo, 'largura' => $m->largura, 'altura' => $m->altura];
}

try {
    $d = json_decode((string) stream_get_contents(STDIN), true, 64, JSON_THROW_ON_ERROR);
    $r = match ($d['acao']) {
        'listar' => array_map(fn (Item $i) => $i->json(), Conteudo::exigirTipo($d['tipo']) ? Conteudo::itens($d['tipo'], false) : []),
        'salvar' => salvarItem($d),
        'arquivar' => [Arquivo::guardarItem(achar($d['id'])), ['ok' => true]][1],
        'ordenar' => [Conteudo::ordenar($d['tipo'], $d['ids']), ['ok' => true]][1],
        'paginas' => Pagina::lista(),
        'ver_pagina' => verPagina($d['pagina']),
        'salvar_pagina' => salvarPagina($d),
        'imagem' => guardarImagem($d['arquivo']),
    };
    Cache::limpar();
    echo json_encode($r, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
} catch (Throwable $e) {
    fwrite(STDERR, $e->getMessage() . ($e instanceof ErroHttp && $e->extra ? ' ' . json_encode($e->extra, JSON_UNESCAPED_UNICODE) : '') . "\n");
    exit(1);
}
