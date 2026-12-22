<?php
/** @var TipoBox\Bloco $bloco */
$v = TipoBox\Markdown::video((string) $bloco->campo('link'));
if (!$v) return;
?>
<section class="secao container">
    <?php if ($bloco->campo('titulo')): ?><div class="cabeca" data-revelar><h2><?= tb_e($bloco->campo('titulo')) ?></h2></div><?php endif; ?>
    <div class="bloco-video" data-revelar>
        <?php if ($v[0] === 'video'): ?><video src="<?= tb_e($v[1]) ?>" controls preload="metadata" playsinline></video>
        <?php else: ?><iframe src="<?= tb_e($v[1]) ?>" title="<?= tb_e($bloco->campo('titulo') ?: 'Vídeo') ?>" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe><?php endif; ?>
    </div>
</section>
