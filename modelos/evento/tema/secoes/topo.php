<?php
$ev = tema_evento();
$data = tema_data_partes($ev['inicio'], $ev['fim']);
$futuro = $ev['inicio'] && $ev['inicio'] > new DateTimeImmutable();
$falta = $futuro ? (new DateTimeImmutable())->diff($ev['inicio']) : null;
?>
<section class="hero <?= $ev['imagem'] ? 'hero-com-foto' : '' ?>">
    <?php if ($ev['imagem']): ?><img class="hero-foto" src="<?= tb_e($ev['imagem']) ?>" alt=""><?php endif; ?>
    <div class="container hero-grade">
        <div class="hero-texto" data-hero>
            <?php if ($ev['edicao']): ?><p class="hero-edicao"><i></i><?= tb_e($ev['edicao']) ?></p><?php endif; ?>
            <h1><?= tb_e($ev['titulo']) ?></h1>
            <p class="hero-sub"><?= nl2br(tb_e($ev['subtitulo'])) ?></p>
            <div class="botoes">
                <a class="botao botao-destaque" href="<?= tb_e($ev['cta_link']) ?>"><?= tb_e($ev['cta_texto']) ?></a>
                <a class="botao botao-secundario" href="#programacao">Ver programação</a>
            </div>
        </div>
        <aside class="passe" aria-label="Quando e onde" data-revelar>
            <div class="passe-corpo">
                <p class="passe-rotulo mono">Quando</p>
                <?php if ($data): ?>
                    <p class="passe-dias num"><?= tb_e($data['dias']) ?></p>
                    <p class="passe-mes"><?= tb_e($data['mes']) ?></p>
                <?php else: ?>
                    <p class="passe-mes">Data em breve</p>
                <?php endif; ?>
                <dl class="passe-info">
                    <?php if ($ev['local_nome']): ?><div><dt>Local</dt><dd><?= tb_e($ev['local_nome']) ?></dd></div><?php endif; ?>
                    <?php if ($ev['cidade']): ?><div><dt>Cidade</dt><dd><?= tb_e($ev['cidade']) ?></dd></div><?php endif; ?>
                    <?php if ($ev['horario']): ?><div><dt>Abertura</dt><dd class="num"><?= tb_e($ev['horario']) ?></dd></div><?php endif; ?>
                </dl>
            </div>
            <?php if ($futuro): ?>
                <div class="picote" aria-hidden="true"></div>
                <div class="passe-canhoto contagem" data-contagem="<?= tb_e($ev['inicio']->format(DATE_ATOM)) ?>" aria-label="Contagem regressiva">
                    <div><b class="mono" data-u="d"><?= $falta->days ?></b><span>dias</span></div>
                    <div><b class="mono" data-u="h"><?= $falta->format('%H') ?></b><span>horas</span></div>
                    <div><b class="mono" data-u="m"><?= $falta->format('%I') ?></b><span>min</span></div>
                    <div><b class="mono" data-u="s"><?= $falta->format('%S') ?></b><span>seg</span></div>
                </div>
            <?php endif; ?>
        </aside>
    </div>
</section>
