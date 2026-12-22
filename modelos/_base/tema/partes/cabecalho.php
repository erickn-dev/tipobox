<?php
/** @var string $seo */
require_once __DIR__ . '/../funcoes-base.php';
$cfg = tema_config();
?><!doctype html>
<html lang="<?= tb_e(tb_site('idioma')) ?>" class="tema-<?= tb_e($cfg['tema_cor']) ?>">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <?= $seo ?>
    <link rel="stylesheet" href="<?= tb_asset('vendor/lenis.css') ?>">
    <?php foreach ($cfg['css'] as $css): ?><link rel="stylesheet" href="<?= tb_asset($css) ?>">
    <?php endforeach; ?>
<style>:root{--destaque:<?= tb_e(tema_cor()) ?>}</style>
    <script>
        // Esconde o que vai animar só até o js/animacoes.js assumir (nunca por mais de 2,5 s)
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            document.documentElement.classList.add('anima');
            setTimeout(() => window.__tbAnimou || document.documentElement.classList.remove('anima'), 2500);
        }
    </script>
</head>
<body<?= empty($semMenu) ? '' : ' class="sem-menu"' ?>>
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<?php if (empty($semMenu)): ?>
<header class="topo">
    <nav class="nav container" aria-label="Principal">
        <a class="marca" href="/"><?= tb_e($cfg['marca']) ?></a>
        <input type="checkbox" id="menu" class="menu-check" aria-label="Abrir menu">
        <label for="menu" class="menu-botao" aria-hidden="true"><?= tema_icone('menu') ?></label>
        <div class="nav-links">
            <?php foreach ($cfg['menu'] as [$texto, $href]): ?><a href="<?= tb_e(tema_link($href)) ?>"><?= tb_e($texto) ?></a><?php endforeach; ?>
            <?php if ($cfg['acao']): ?><a class="botao botao-primario botao-p" href="<?= tb_e(tema_link($cfg['acao'][1])) ?>"><?= tb_e($cfg['acao'][0]) ?></a><?php endif; ?>
        </div>
    </nav>
</header>
<?php endif; ?>
<main id="conteudo">
