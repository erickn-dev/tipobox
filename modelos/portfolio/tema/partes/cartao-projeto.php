<?php /** @var TipoBox\Entidade\Item $p @var int $n @var bool $grande */ ?>
<a class="projeto <?= !empty($grande) ? 'projeto-grande' : '' ?>" href="<?= tb_e(tb_url($p)) ?>" data-categoria="<?= tb_e($p->campo('categoria') ?? '') ?>">
    <span class="projeto-capa" <?= $p->campo('capa') ? '' : 'style="background:' . tema_papel($p->titulo) . '"' ?>>
        <?php if ($p->campo('capa')): ?><img src="<?= tb_e($p->campo('capa')) ?>" alt="" loading="lazy"><?php else: ?><span class="projeto-capa-nome"><?= tb_e($p->titulo) ?></span><?php endif; ?>
    </span>
    <span class="projeto-info">
        <span class="projeto-n num"><?= tema_n($n) ?></span>
        <b><?= tb_e($p->titulo) ?></b>
        <span class="projeto-meta"><?= tb_e(implode(' · ', array_filter([$p->campo('categoria'), $p->campo('ano')]))) ?></span>
    </span>
</a>
