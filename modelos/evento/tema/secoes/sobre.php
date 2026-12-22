<?php $ev = tema_evento(); if (!$ev['sobre_texto']) return; $video = tema_youtube($ev['video']); ?>
<section id="sobre" class="secao container sobre">
    <div class="cabeca" data-revelar>
        <?php if ($bloco->campo('rotulo')): ?><p class="rotulo"><?= tb_e($bloco->campo('rotulo')) ?></p><?php endif; ?>
        <h2><?= tb_e($ev['sobre_titulo'] ?? 'Sobre') ?></h2>
    </div>
    <div class="sobre-texto" data-revelar>
        <p><?= nl2br(tb_e($ev['sobre_texto'])) ?></p>
        <?php if ($video): ?><div class="video"><iframe src="<?= tb_e($video) ?>" title="Vídeo do evento" loading="lazy" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe></div><?php endif; ?>
    </div>
</section>
