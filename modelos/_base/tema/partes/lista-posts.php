<?php /** @var list<TipoBox\Entidade\Item> $posts */ ?>
<div class="posts" data-grupo>
    <?php foreach ($posts as $p): ?>
        <article class="post-cartao">
            <a href="<?= tb_e(tb_url($p)) ?>" class="post-link">
                <?php if ($p->campo('capa')): ?><img src="<?= tb_e($p->campo('capa')) ?>" alt="" loading="lazy"><?php endif; ?>
                <time datetime="<?= tb_data($p->publicadoEm, 'Y-m-d') ?>"><?= tb_data($p->publicadoEm) ?></time>
                <h3><?= tb_e($p->titulo) ?></h3>
                <?php if ($p->campo('resumo')): ?><p><?= tb_e($p->campo('resumo')) ?></p><?php endif; ?>
            </a>
        </article>
    <?php endforeach; ?>
</div>
