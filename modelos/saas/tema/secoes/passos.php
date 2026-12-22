<?php $passos = tb_itens('passo', ['limite' => 4]); if (!$passos) return; ?>
<section id="como-funciona" class="secao container">
    <?php tema_cabeca($bloco, ['{total}' => (string) count($passos)]); ?>
    <ol class="passos" data-grupo>
        <?php foreach ($passos as $n => $p): ?>
            <li class="passo">
                <span class="passo-n mono"><?= str_pad((string) ($n + 1), 2, '0', STR_PAD_LEFT) ?></span>
                <h3><?= tb_e($p->titulo) ?></h3>
                <p><?= nl2br(tb_e($p->campo('texto'))) ?></p>
            </li>
        <?php endforeach; ?>
    </ol>
</section>
