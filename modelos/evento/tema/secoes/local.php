<?php $ev = tema_evento(); if (!$ev['local_nome'] && !$ev['endereco']) return; ?>
<section id="local" class="secao container local">
    <div class="cabeca" data-revelar>
        <?php if ($bloco->campo('rotulo')): ?><p class="rotulo"><?= tb_e($bloco->campo('rotulo')) ?></p><?php endif; ?>
        <h2><?= tb_e($ev['local_nome'] ?? 'Onde vai acontecer') ?></h2>
        <?php if ($ev['endereco']): ?><p class="local-endereco"><?= tema_icone('local') ?><?= tb_e($ev['endereco']) ?></p><?php endif; ?>
        <?php if ($ev['como_chegar']): ?><p><?= nl2br(tb_e($ev['como_chegar'])) ?></p><?php endif; ?>
        <?php if ($ev['endereco']): ?><p><a class="botao botao-secundario" href="https://www.google.com/maps/search/?api=1&amp;query=<?= rawurlencode($ev['endereco']) ?>" target="_blank" rel="noopener">Abrir no mapa<?= tema_icone('externo') ?></a></p><?php endif; ?>
    </div>
    <?php if ($ev['endereco']): ?>
        <div class="mapa" data-revelar>
            <iframe title="Mapa de <?= tb_e($ev['local_nome'] ?? 'local do evento') ?>" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=<?= rawurlencode($ev['endereco']) ?>&amp;output=embed"></iframe>
        </div>
    <?php endif; ?>
</section>
