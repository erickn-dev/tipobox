<?php $topo = tema_inicio(); ?>
<section class="secao container">
    <div class="chamada" data-revelar>
        <div>
            <h2><?= tb_e($topo['chamada_final']) ?></h2>
            <?php if (tb_site('descricao')): ?><p><?= tb_e(tb_site('descricao')) ?></p><?php endif; ?>
        </div>
        <a class="botao botao-primario" href="<?= tb_e($topo['cta_link']) ?>"><?= tb_e($topo['cta_texto']) ?><?= tema_icone('seta') ?></a>
    </div>
</section>
