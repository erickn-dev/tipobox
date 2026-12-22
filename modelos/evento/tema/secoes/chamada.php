<?php $ev = tema_evento(); ?>
<section class="secao container">
    <div class="chamada" data-revelar>
        <div class="chamada-corpo">
            <p class="mono texto-3"><?= tb_e(tema_periodo($ev['inicio'], $ev['fim'])) ?><?= $ev['cidade'] ? ' · ' . tb_e($ev['cidade']) : '' ?></p>
            <h2><?= tb_e($ev['chamada_final']) ?></h2>
        </div>
        <div class="picote picote-vertical" aria-hidden="true"></div>
        <div class="chamada-canhoto">
            <a class="botao botao-destaque" href="<?= tb_e($ev['cta_link']) ?>"><?= tb_e($ev['cta_texto']) ?></a>
        </div>
    </div>
</section>
