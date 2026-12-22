<?php $parceiros = tb_itens('parceiro'); if (!$parceiros) return; ?>
<section class="container parceiros" data-revelar>
    <?php if ($bloco->campo('titulo')): ?><p class="rotulo"><?= tb_e($bloco->campo('titulo')) ?></p><?php endif; ?>
    <ul class="parceiros-lista">
        <?php foreach ($parceiros as $p): ?>
            <li>
                <a <?= $p->campo('link') ? 'href="' . tb_e($p->campo('link')) . '" target="_blank" rel="noopener"' : '' ?> title="<?= tb_e($p->titulo) ?>">
                    <?php if ($p->campo('logo')): ?><img src="<?= tb_e($p->campo('logo')) ?>" alt="<?= tb_e($p->titulo) ?>" loading="lazy"><?php else: ?><?= tb_e($p->titulo) ?><?php endif; ?>
                </a>
            </li>
        <?php endforeach; ?>
    </ul>
</section>
