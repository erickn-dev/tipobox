<?php /** @var TipoBox\Bloco $bloco */ $fotos = $bloco->campo('fotos') ?: []; if (!$fotos) return; ?>
<section class="secao container">
    <?php if ($bloco->campo('titulo')): ?><div class="cabeca" data-revelar><h2><?= tb_e($bloco->campo('titulo')) ?></h2></div><?php endif; ?>
    <div class="bloco-fotos" data-grupo>
        <?php foreach ($fotos as $f): ?><img src="<?= tb_e($f) ?>" alt="" loading="lazy"><?php endforeach; ?>
    </div>
</section>
