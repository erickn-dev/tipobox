<?php
declare(strict_types=1);

// Exporta o conteúdo (itens + mídias) de um site para JSON.
// Uso: php tipobox/bin/exportar.php <raiz-do-site> <saida.json>
if (PHP_SAPI !== 'cli') {
    exit(1);
}
[$_, $raiz, $saida] = $argv + [null, null, null];
if (!$raiz || !$saida) {
    fwrite(STDERR, "Uso: php exportar.php <raiz-do-site> <saida.json>\n");
    exit(1);
}
define('TB_RAIZ', realpath($raiz));
require __DIR__ . '/../bootstrap.php';

$dados = TipoBox\Transferencia::exportar();
file_put_contents($saida, json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
printf("Conteúdo exportado: %d itens, %d mídias.\n", count($dados['tabelas']['tb_itens']), count($dados['tabelas']['tb_midias']));
