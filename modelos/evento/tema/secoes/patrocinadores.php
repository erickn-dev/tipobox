<?php
$patrocinadores = tb_itens('patrocinador');
$cotas = [];
foreach (['Master', 'Ouro', 'Prata', 'Apoio'] as $cota) {
    $l = array_values(array_filter($patrocinadores, fn ($p) => ($p->campo('cota') ?: 'Apoio') === $cota));
    if ($l) {
        $cotas[$cota] = $l;
    }
}
if (!$cotas) return;
?>
<section class="secao container">
    <?php tema_cabeca($bloco); ?>
    <div class="cotas">
        <?php foreach ($cotas as $cota => $lista): ?>
            <div class="cota cota-<?= strtolower($cota) ?>" data-revelar>
                <p class="rotulo"><?= tb_e($cota) ?></p>
                <ul class="cota-logos">
                    <?php foreach ($lista as $p): ?>
                        <li><a <?= $p->campo('link') ? 'href="' . tb_e($p->campo('link')) . '" target="_blank" rel="noopener"' : '' ?> title="<?= tb_e($p->titulo) ?>">
                            <?php if ($p->campo('logo')): ?><img src="<?= tb_e($p->campo('logo')) ?>" alt="<?= tb_e($p->titulo) ?>" loading="lazy"><?php else: ?><?= tb_e($p->titulo) ?><?php endif; ?>
                        </a></li>
                    <?php endforeach; ?>
                </ul>
            </div>
        <?php endforeach; ?>
    </div>
</section>
