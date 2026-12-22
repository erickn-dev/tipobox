<?php
declare(strict_types=1);

// Põe o conteudo.json (textos e fotos) num site local recém-instalado e confere se entrou tudo.
// Uso: php importar-conteudo.php <raiz-do-site>
if (PHP_SAPI !== 'cli' || !is_dir($argv[1] ?? '')) {
    exit(1);
}
define('TB_RAIZ', realpath($argv[1]));
require TB_RAIZ . '/tipobox/bootstrap.php';

try {
    $arq = TB_RAIZ . '/conteudo.json';
    $dados = json_decode((string) file_get_contents($arq), true, 512, JSON_THROW_ON_ERROR);
    TipoBox\Transferencia::importar($dados);
    foreach (TipoBox\Transferencia::exportar()['tabelas'] as $t => $linhas) {
        if (count($linhas) !== count($dados['tabelas'][$t] ?? [])) {
            throw new RuntimeException("Conteúdo incompleto em {$t}.");
        }
    }
    unlink($arq);
    printf("Conteúdo: %d itens e %d mídias.\n", count($dados['tabelas']['tb_itens'] ?? []), count($dados['tabelas']['tb_midias'] ?? []));
} catch (Throwable $e) {
    fwrite(STDERR, $e->getMessage() . "\n");
    exit(1);
}
