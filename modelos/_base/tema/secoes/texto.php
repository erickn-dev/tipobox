<?php /** @var TipoBox\Bloco $bloco */ if (!$bloco->campo('titulo') && !$bloco->campo('texto')) return; ?>
<section class="secao container estreito <?= $bloco->campo('alinhamento') === 'centro' ? 'bloco-centro' : '' ?>">
    <div data-revelar>
        <?php if ($bloco->campo('titulo')): ?><h2><?= tb_e($bloco->campo('titulo')) ?></h2><?php endif; ?>
        <?php if ($bloco->campo('texto')): ?><div class="prosa bloco-prosa"><?= tb_markdown($bloco->campo('texto')) ?></div><?php endif; ?>
        <?= tema_botao($bloco) ?>
    </div>
</section>
