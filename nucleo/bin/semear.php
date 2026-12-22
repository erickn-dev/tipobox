<?php
declare(strict_types=1);

// Grava o conteúdo inicial (exemplo) de um site recém-criado.
// Uso: php tipobox/bin/semear.php <raiz-do-site> <conteudo-inicial.json>
// Só grava num tipo que ainda está vazio, então rodar de novo não duplica nada.

if (PHP_SAPI !== 'cli') {
    exit(1);
}
[$_, $raiz, $arquivo] = $argv + [null, null, null];
if (!$raiz || !$arquivo || !is_file($arquivo)) {
    fwrite(STDERR, "Uso: php semear.php <raiz-do-site> <conteudo-inicial.json>\n");
    exit(1);
}
define('TB_RAIZ', realpath($raiz));
require __DIR__ . '/../bootstrap.php';

use TipoBox\Db;
use TipoBox\Entidade\Item;
use TipoBox\Site;

$dados = json_decode((string) file_get_contents($arquivo), true, 64, JSON_THROW_ON_ERROR);
$em = Db::em();
$total = 0;
foreach ($dados as $tipo => $itens) {
    if (!Site::tipo($tipo)) {
        echo "  pulei {$tipo} (não existe no tipobox.json)\n";
        continue;
    }
    if ($em->getRepository(Item::class)->count(['tipo' => $tipo]) > 0) {
        continue;
    }
    foreach (array_values($itens) as $ordem => $d) {
        $item = new Item($tipo);
        $item->titulo = (string) $d['titulo'];
        $item->slug = $d['slug'] ?? \TipoBox\Conteudo::slugify($item->titulo);
        $item->campos = $d['campos'] ?? [];
        $item->publicado = true;
        $item->ordem = $ordem;
        $item->publicadoEm = new DateTimeImmutable();
        $em->persist($item);
        $total++;
    }
}
$em->flush();
echo "Conteúdo de exemplo: {$total} itens.\n";
