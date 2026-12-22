<?php
$atividades = tb_itens('atividade');
if (!$atividades) return;
$ev = tema_evento();
$dias = [];
foreach ($atividades as $a) {
    $dias[$a->campo('dia') ?? 'Dia 1'][] = $a;
}
ksort($dias, SORT_NATURAL);
foreach ($dias as &$lista) {
    usort($lista, fn ($a, $b) => strcmp((string) $a->campo('horario'), (string) $b->campo('horario')));
}
unset($lista);
?>
<section id="programacao" class="secao container">
    <div class="cabeca-linha" data-revelar>
        <div class="cabeca" style="margin:0">
            <?= tema_textos($bloco) ?>
        </div>
        <?php if (count($dias) > 1): ?>
            <div class="abas" role="tablist" aria-label="Dias do evento">
                <?php $n = 0; foreach ($dias as $dia => $lista): $d = $ev['inicio']?->modify('+' . $n . ' day'); ?>
                    <button type="button" role="tab" class="aba" aria-selected="<?= $n === 0 ? 'true' : 'false' ?>" aria-controls="dia-<?= $n ?>" data-aba="dia-<?= $n ?>">
                        <?= tb_e($dia) ?><?php if ($d): ?><small class="mono"><?= TEMA_SEMANA[(int) $d->format('w')] ?> <?= $d->format('d/m') ?></small><?php endif; ?>
                    </button>
                <?php $n++; endforeach; ?>
            </div>
        <?php endif; ?>
    </div>
    <?php $n = 0; foreach ($dias as $dia => $lista): ?>
        <ol class="agenda" id="dia-<?= $n ?>" role="tabpanel" <?= $n > 0 ? 'hidden' : '' ?>>
            <?php foreach ($lista as $a): ?>
                <li>
                    <time class="mono"><?= tb_e($a->campo('horario')) ?></time>
                    <div>
                        <h3><?= tb_e($a->titulo) ?></h3>
                        <?php if ($a->campo('palestrante')): ?><p class="agenda-quem"><?= tb_e($a->campo('palestrante')) ?></p><?php endif; ?>
                        <?php if ($a->campo('descricao')): ?><p class="agenda-desc"><?= nl2br(tb_e($a->campo('descricao'))) ?></p><?php endif; ?>
                    </div>
                    <?php if ($a->campo('palco')): ?><span class="agenda-palco"><?= tema_icone('local') ?><?= tb_e($a->campo('palco')) ?></span><?php endif; ?>
                </li>
            <?php endforeach; ?>
        </ol>
    <?php $n++; endforeach; ?>
</section>
