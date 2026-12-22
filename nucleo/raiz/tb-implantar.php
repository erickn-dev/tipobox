<?php
declare(strict_types=1);

// Usado pela central do TipoBox na publicação pela API da Hostinger.
// A API só sobe arquivos soltos; este script extrai o tipobox-pacote.zip ao lado dele e se apaga.
// A instalação em si acontece sozinha na primeira visita ao site (instalacao.json + SQLite).
// Sem o token certo, ou depois de expirar, não faz nada.

const TB_TOKEN_HASH = '__TOKEN_HASH__';
const TB_EXPIRA = __EXPIRA__;

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

function tb_fim(int $codigo, array $dados): never
{
    http_response_code($codigo);
    echo json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

if (time() > TB_EXPIRA) {
    @unlink(__FILE__);
    tb_fim(410, ['erro' => 'Link de implantação expirado.']);
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    tb_fim(405, ['erro' => 'Use POST.']);
}
if (!hash_equals(TB_TOKEN_HASH, hash('sha256', (string) ($_SERVER['HTTP_X_TB_TOKEN'] ?? '')))) {
    tb_fim(403, ['erro' => 'Token inválido.']);
}

$zip = __DIR__ . '/tipobox-pacote.zip';
if (!is_file($zip)) {
    tb_fim(404, ['erro' => 'tipobox-pacote.zip não encontrado.']);
}
@set_time_limit(300);
try {
    if (class_exists(ZipArchive::class)) {
        $z = new ZipArchive();
        if ($z->open($zip) !== true || !$z->extractTo(__DIR__)) {
            throw new RuntimeException('ZipArchive falhou.');
        }
        $z->close();
    } else {
        // Sem a extensão zip: o Phar (nativo do PHP) também lê .zip
        (new PharData($zip))->extractTo(__DIR__, null, true);
    }
} catch (Throwable $e) {
    tb_fim(500, ['erro' => 'Não consegui extrair o pacote: ' . $e->getMessage()]);
}
@unlink($zip);
@unlink(__DIR__ . '/default.php'); // página padrão da Hostinger
@unlink(__FILE__);
tb_fim(200, ['ok' => true]);
