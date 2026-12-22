<?php
declare(strict_types=1);

// Lê ou reordena as seções de uma página montada com blocos. Usado pela central.
// Uso: php tipobox/bin/pagina.php <raiz-do-site> ler <pagina>
//      php tipobox/bin/pagina.php <raiz-do-site> ordenar <pagina> '[{"id":"topo","oculto":false}, ...]'
if (PHP_SAPI !== 'cli') {
    exit(1);
}
[, $raiz, $acao, $pagina, $ordem] = $argv + [null, null, null, null, '[]'];
if (!$raiz || !is_file($raiz . '/config.php') || !in_array($acao, ['ler', 'ordenar'], true) || !$pagina) {
    fwrite(STDERR, "Uso: php pagina.php <raiz-do-site instalado> ler|ordenar <pagina> [json]\n");
    exit(1);
}
define('TB_RAIZ', realpath($raiz));
require __DIR__ . '/../bootstrap.php';

use TipoBox\Pagina;

try {
    if (!in_array($pagina, array_column(Pagina::lista(), 'id'), true)) {
        echo 'null'; // tema sem blocos
        exit(0);
    }
    if ($acao === 'ordenar') {
        Pagina::reordenar($pagina, json_decode($ordem, true, 8, JSON_THROW_ON_ERROR));
    }
    echo json_encode(array_map(
        fn ($b) => ['id' => $b->id, 'nome' => $b->def['nome'], 'titulo' => (string) $b->campo('titulo', ''), 'oculto' => $b->oculto],
        Pagina::blocos($pagina),
    ), JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    fwrite(STDERR, $e->getMessage() . PHP_EOL);
    exit(1);
}
