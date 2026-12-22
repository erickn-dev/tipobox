<?php /** @var TipoBox\Bloco $bloco */ ?>
<section class="secao container bloco-lado <?= $bloco->campo('lado') === 'esquerda' ? 'bloco-lado-esquerda' : '' ?>">
    <div data-revelar>
        <?php if ($bloco->campo('titulo')): ?><h2><?= tb_e($bloco->campo('titulo')) ?></h2><?php endif; ?>
        <?php if ($bloco->campo('texto')): ?><div class="prosa bloco-prosa"><?= tb_markdown($bloco->campo('texto')) ?></div><?php endif; ?>
        <?= tema_botao($bloco) ?>
    </div>
    <div class="bloco-imagem" data-revelar>
        <?php if ($bloco->campo('imagem')): ?><img src="<?= tb_e($bloco->campo('imagem')) ?>" alt="<?= tb_e($bloco->campo('titulo')) ?>" loading="lazy"><?php endif; ?>
    </div>
</section>
