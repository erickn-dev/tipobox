<?php $depoimentos = tb_itens('depoimento'); if (!$depoimentos) return; ?>
<section id="depoimentos" class="secao container">
    <?php tema_cabeca($bloco); ?>
    <div class="depoimentos" data-grupo>
        <?php foreach ($depoimentos as $d): $nota = max(0, min(5, (int) ($d->campo('nota') ?? 0))); ?>
            <figure class="depoimento">
                <?php if ($nota): ?><p class="estrelas" aria-label="<?= $nota ?> de 5"><?= str_repeat('★', $nota) ?><span><?= str_repeat('★', 5 - $nota) ?></span></p><?php endif; ?>
                <blockquote><?= nl2br(tb_e($d->campo('texto'))) ?></blockquote>
                <figcaption>
                    <?php if ($d->campo('foto')): ?><img src="<?= tb_e($d->campo('foto')) ?>" alt="" loading="lazy"><?php else: ?><span class="avatar"><?= tb_e(tema_iniciais($d->titulo)) ?></span><?php endif; ?>
                    <span><b><?= tb_e($d->titulo) ?></b><?php if ($d->campo('cargo')): ?><small><?= tb_e($d->campo('cargo')) ?></small><?php endif; ?></span>
                </figcaption>
            </figure>
        <?php endforeach; ?>
    </div>
</section>
