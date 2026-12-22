<?php
declare(strict_types=1);

// Front controller do site. Copiado para a raiz (public_html/) do cliente.
define('TB_RAIZ', __DIR__);
require __DIR__ . '/tipobox/bootstrap.php';

TipoBox\App::rodar();
