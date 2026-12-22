<?php
$topo = tema_inicio();
$video = tema_youtube($topo['video']);
?>
<section class="hero">
    <div class="container hero-texto" data-hero>
        <div>
            <?php if ($topo['selo']): ?><p class="hero-selo"><?= tb_e($topo['selo']) ?></p><?php endif; ?>
            <h1><?= tb_e($topo['titulo']) ?></h1>
        </div>
        <div class="hero-lado">
            <p class="hero-sub"><?= nl2br(tb_e($topo['subtitulo'])) ?></p>
            <div class="botoes">
                <a class="botao botao-primario" href="<?= tb_e($topo['cta_link']) ?>"><?= tb_e($topo['cta_texto']) ?></a>
                <?php if ($topo['cta2_texto']): ?><a class="botao botao-secundario" href="<?= tb_e($topo['cta2_link']) ?>"><?= tb_e($topo['cta2_texto']) ?></a><?php endif; ?>
            </div>
        </div>
    </div>
    <div class="container hero-visual" data-revelar>
        <?php if ($video): ?>
            <div class="janela janela-midia"><iframe src="<?= tb_e($video) ?>" title="Vídeo" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>
        <?php elseif ($topo['imagem']): ?>
            <div class="janela janela-midia"><img src="<?= tb_e($topo['imagem']) ?>" alt="<?= tb_e($topo['titulo']) ?>"></div>
        <?php else: tb_parte('janela-exemplo'); endif; ?>
    </div>
</section>
