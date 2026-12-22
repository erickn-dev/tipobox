<?php $planos = tb_itens('plano'); if (!$planos) return; ?>
<section id="planos" class="secao container">
    <?php tema_cabeca($bloco); ?>
    <div class="planos" data-grupo>
        <?php foreach ($planos as $p): $destaque = (bool) $p->campo('destaque'); ?>
            <article class="plano <?= $destaque ? 'plano-destaque' : '' ?>">
                <header class="plano-topo">
                    <h3><?= tb_e($p->titulo) ?></h3>
                    <?php if ($destaque): ?><span class="plano-marca">Recomendado</span><?php endif; ?>
                </header>
                <?php if ($p->campo('descricao')): ?><p class="plano-para"><?= tb_e($p->campo('descricao')) ?></p><?php endif; ?>
                <p class="plano-preco"><b class="num"><?= tb_e($p->campo('preco')) ?></b><?php if ($p->campo('periodo')): ?><span><?= tb_e($p->campo('periodo')) ?></span><?php endif; ?></p>
                <a class="botao botao-bloco <?= $destaque ? 'botao-primario' : 'botao-secundario' ?>" href="<?= tb_e($p->campo('cta_link') ?: '#') ?>"><?= tb_e($p->campo('cta_texto') ?: 'Escolher plano') ?></a>
                <ul class="plano-itens">
                    <?php foreach (tema_linhas($p->campo('recursos')) as $r): ?><li><?= tema_icone('check') ?><?= tb_e($r) ?></li><?php endforeach; ?>
                </ul>
            </article>
        <?php endforeach; ?>
    </div>
</section>
