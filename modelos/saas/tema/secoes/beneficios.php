<?php $beneficios = tb_itens('beneficio'); if (!$beneficios) return; ?>
<section id="beneficios" class="secao container">
    <?php tema_cabeca($bloco); ?>
    <div class="beneficios" data-grupo>
        <?php foreach ($beneficios as $b): ?>
            <article class="beneficio <?= $b->campo('tamanho') === 'largo' ? 'beneficio-largo' : '' ?>">
                <?php if ($b->campo('imagem')): ?><img src="<?= tb_e($b->campo('imagem')) ?>" alt="" loading="lazy"><?php endif; ?>
                <h3><?= tb_e($b->titulo) ?></h3>
                <p><?= nl2br(tb_e($b->campo('texto'))) ?></p>
            </article>
        <?php endforeach; ?>
    </div>
</section>
