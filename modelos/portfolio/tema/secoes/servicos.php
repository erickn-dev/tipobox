<?php $servicos = tb_itens('servico'); if (!$servicos) return; ?>
<section id="servicos" class="secao container">
    <?php tema_cabeca($bloco); ?>
    <ol class="servicos" data-grupo>
        <?php foreach ($servicos as $n => $s): ?>
            <li class="servico">
                <span class="servico-n num"><?= tema_n($n + 1) ?></span>
                <h3><?= tb_e($s->titulo) ?></h3>
                <p><?= nl2br(tb_e($s->campo('descricao'))) ?></p>
                <ul><?php foreach (tema_linhas($s->campo('entregas')) as $e): ?><li><?= tb_e($e) ?></li><?php endforeach; ?></ul>
            </li>
        <?php endforeach; ?>
    </ol>
</section>
