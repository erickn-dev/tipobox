<?php
$projetos = tb_itens('projeto');
$destaques = array_values(array_filter($projetos, fn ($p) => $p->campo('destaque'))) ?: array_slice($projetos, 0, 4);
if (!$destaques) return;
?>
<section id="trabalhos" class="secao container">
    <div class="cabeca-linha" data-revelar>
        <h2><?= tb_e($bloco->campo('titulo')) ?></h2>
        <a class="link" href="/projetos"><?= tb_e($bloco->campo('link_texto') ?: 'Todos os projetos') ?><?= tema_icone('seta') ?></a>
    </div>
    <div class="projetos" data-grupo>
        <?php foreach ($destaques as $n => $p): tb_parte('cartao-projeto', ['p' => $p, 'n' => $n + 1, 'grande' => $n % 3 === 0]); endforeach; ?>
    </div>
</section>
