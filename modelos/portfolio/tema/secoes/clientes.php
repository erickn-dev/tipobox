<?php $clientes = tb_itens('cliente'); if (!$clientes) return; ?>
<section class="secao container" aria-label="Clientes">
    <div class="clientes" data-revelar>
        <?php if ($bloco->campo('titulo')): ?><p class="rotulo"><?= tb_e($bloco->campo('titulo')) ?></p><?php endif; ?>
        <ul>
            <?php foreach ($clientes as $c): ?>
                <li><a <?= $c->campo('link') ? 'href="' . tb_e($c->campo('link')) . '" target="_blank" rel="noopener"' : '' ?>>
                    <?php if ($c->campo('logo')): ?><img src="<?= tb_e($c->campo('logo')) ?>" alt="<?= tb_e($c->titulo) ?>" loading="lazy"><?php else: ?><?= tb_e($c->titulo) ?><?php endif; ?>
                </a></li>
            <?php endforeach; ?>
        </ul>
    </div>
</section>
