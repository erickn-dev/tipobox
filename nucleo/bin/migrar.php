<?php
declare(strict_types=1);

// Aplica as migrations pendentes de um site já instalado.
// Uso: php tipobox/bin/migrar.php <raiz-do-site>
if (PHP_SAPI !== 'cli') {
    exit(1);
}
$raiz = $argv[1] ?? null;
if (!$raiz || !is_file($raiz . '/config.php')) {
    fwrite(STDERR, "Uso: php migrar.php <raiz-do-site instalado>\n");
    exit(1);
}
define('TB_RAIZ', realpath($raiz));
require __DIR__ . '/../bootstrap.php';

$aplicadas = (new TipoBox\Migrador(TipoBox\Db::em()))->migrar();
echo $aplicadas ? 'Migrations aplicadas: ' . implode(', ', $aplicadas) . PHP_EOL : "Banco em dia.\n";
