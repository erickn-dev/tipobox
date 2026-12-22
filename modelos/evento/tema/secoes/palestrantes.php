<?php $palestrantes = tb_itens('palestrante'); if (!$palestrantes) return; ?>
<section id="palestrantes" class="secao container">
    <div class="cabeca-linha" data-revelar>
        <div class="cabeca" style="margin:0">
            <?= tema_textos($bloco) ?>
        </div>
        <p class="texto-3">Toque no nome para ler a minibio</p>
    </div>
    <div class="palestrantes" data-grupo>
        <?php foreach ($palestrantes as $p): ?>
            <button type="button" class="palestrante" data-abrir="bio-<?= (int) $p->id ?>">
                <span class="palestrante-foto">
                    <?php if ($p->campo('foto')): ?><img src="<?= tb_e($p->campo('foto')) ?>" alt="" loading="lazy"><?php else: ?><span class="iniciais"><?= tb_e(tema_iniciais($p->titulo)) ?></span><?php endif; ?>
                    <?php if ($p->campo('destaque')): ?><span class="palestrante-marca">Destaque</span><?php endif; ?>
                </span>
                <b><?= tb_e($p->titulo) ?></b>
                <small><?= tb_e($p->campo('cargo')) ?></small>
            </button>
            <dialog id="bio-<?= (int) $p->id ?>" class="modal">
                <div class="modal-corpo">
                    <button type="button" class="modal-fechar" data-fechar aria-label="Fechar"><?= tema_icone('fechar') ?></button>
                    <h3><?= tb_e($p->titulo) ?></h3>
                    <p class="texto-3"><?= tb_e($p->campo('cargo')) ?></p>
                    <?php if ($p->campo('tema')): ?><p class="modal-tema">Palestra: <?= tb_e($p->campo('tema')) ?></p><?php endif; ?>
                    <?php if ($p->campo('bio')): ?><p class="texto-2"><?= nl2br(tb_e($p->campo('bio'))) ?></p><?php endif; ?>
                    <?php if ($p->campo('instagram')): ?><a class="link" href="<?= tb_e($p->campo('instagram')) ?>" target="_blank" rel="noopener">Instagram<?= tema_icone('externo') ?></a><?php endif; ?>
                </div>
            </dialog>
        <?php endforeach; ?>
    </div>
</section>
