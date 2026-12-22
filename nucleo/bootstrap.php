<?php
declare(strict_types=1);

// Ponto de entrada do núcleo. A raiz do site é a pasta acima de tipobox/ (TB_RAIZ).
if (!defined('TB_RAIZ')) {
    define('TB_RAIZ', dirname(__DIR__));
}
define('TB_NUCLEO', __DIR__);
define('TB_VERSAO', trim((string) file_get_contents(__DIR__ . '/VERSION')));

require __DIR__ . '/vendor/autoload.php';
