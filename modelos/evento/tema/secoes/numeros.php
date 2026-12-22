<?php $numeros = tema_evento()['numeros']; if (!$numeros) return; ?>
<section class="container numeros" data-grupo>
    <?php foreach ($numeros as [$valor, $rotulo]): ?>
        <div><b class="num"><?= tb_e($valor) ?></b><span><?= tb_e($rotulo) ?></span></div>
    <?php endforeach; ?>
</section>
