<?php $ingressos = tb_itens('ingresso'); if (!$ingressos) return; $ev = tema_evento(); ?>
<section id="ingressos" class="secao container">
    <?php tema_cabeca($bloco, [], '<p>' . tb_e(tema_periodo($ev['inicio'], $ev['fim']) . ($ev['cidade'] ? ' · ' . $ev['cidade'] : '')) . '</p>'); ?>
    <div class="ingressos" data-grupo>
        <?php foreach ($ingressos as $i): $esgotado = (bool) $i->campo('esgotado'); $destaque = (bool) $i->campo('destaque'); ?>
            <article class="ingresso <?= $destaque ? 'ingresso-destaque' : '' ?> <?= $esgotado ? 'ingresso-esgotado' : '' ?>">
                <div class="ingresso-corpo">
                    <header>
                        <p class="ingresso-lote mono"><?= tb_e($i->campo('lote') ?: 'Ingresso') ?></p>
                        <?php if ($destaque && !$esgotado): ?><span class="ingresso-marca">Recomendado</span><?php endif; ?>
                    </header>
                    <h3><?= tb_e($i->titulo) ?></h3>
                    <p class="ingresso-preco num"><?= tb_e($i->campo('preco')) ?></p>
                    <ul>
                        <?php foreach (tema_linhas($i->campo('recursos')) as $r): ?><li><?= tema_icone('check') ?><?= tb_e($r) ?></li><?php endforeach; ?>
                    </ul>
                </div>
                <div class="picote" aria-hidden="true"></div>
                <div class="ingresso-canhoto">
                    <?php if ($esgotado): ?>
                        <span class="botao botao-secundario botao-bloco" aria-disabled="true">Esgotado</span>
                    <?php else: ?>
                        <a class="botao botao-bloco <?= $destaque ? 'botao-destaque' : 'botao-secundario' ?>" href="<?= tb_e($i->campo('cta_link') ?: $ev['cta_link']) ?>">Comprar</a>
                    <?php endif; ?>
                </div>
            </article>
        <?php endforeach; ?>
    </div>
</section>
