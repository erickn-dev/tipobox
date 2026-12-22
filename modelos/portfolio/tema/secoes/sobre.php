<?php $perfil = tema_perfil(); $trajetoria = tb_itens('experiencia'); if (!$perfil['sobre'] && !$trajetoria) return; ?>
<section id="sobre" class="secao container sobre">
    <div data-revelar>
        <h2><?= tb_e($bloco->campo('titulo')) ?></h2>
        <?php if ($perfil['sobre']): ?><div class="prosa"><?= tb_markdown($perfil['sobre']) ?></div><?php endif; ?>
    </div>
    <?php if ($trajetoria): ?>
        <div data-revelar>
            <p class="rotulo"><?= tb_e($bloco->campo('trajetoria')) ?></p>
            <ol class="trajetoria">
                <?php foreach ($trajetoria as $t): ?>
                    <li>
                        <span class="trajetoria-periodo num"><?= tb_e($t->campo('periodo')) ?></span>
                        <div>
                            <b><?= tb_e($t->titulo) ?></b><?php if ($t->campo('empresa')): ?><span class="texto-2"> · <?= tb_e($t->campo('empresa')) ?></span><?php endif; ?>
                            <?php if ($t->campo('descricao')): ?><p><?= tb_e($t->campo('descricao')) ?></p><?php endif; ?>
                        </div>
                    </li>
                <?php endforeach; ?>
            </ol>
        </div>
    <?php endif; ?>
</section>
