<?php
// Roteador para "php -S" em desenvolvimento (imita o .htaccess).
declare(strict_types=1);

$raiz = $_SERVER['DOCUMENT_ROOT'];
$c = '/' . ltrim(rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/'), '/');

if (preg_match('#^/(config\.php|tipobox\.json|instalacao\.json|conteudo\.json|conteudo-inicial\.json|\.instalando|cache/|dados/|tipobox/|tema/.*\.php$|backup/)#', $c)) {
    http_response_code(403);
    exit('Proibido');
}
foreach (['/instalar.php', '/tb-implantar.php'] as $script) {
    if ($c === $script && is_file($raiz . $script)) {
        require $raiz . $script;
        return true;
    }
}
if ($c !== '/' && is_file($raiz . $c) && !str_ends_with($c, '.php')) {
    return false;
}
if ($c === '/tb-admin' || str_starts_with($c, '/tb-admin/')) {
    $index = $raiz . '/tb-admin/index.html';
    if (is_file($index)) {
        header('Content-Type: text/html; charset=utf-8');
        readfile($index);
        return true;
    }
    http_response_code(503);
    exit('Painel não compilado: rode o build em painel/.');
}
require $raiz . '/index.php';
