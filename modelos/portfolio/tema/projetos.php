<?php
require_once __DIR__ . '/funcoes-base.php';
$projetos = tb_itens('projeto');
$categorias = array_values(array_unique(array_filter(array_map(fn ($p) => $p->campo('categoria'), $projetos))));
tb_parte('cabecalho', ['seo' => tb_seo(['titulo' => 'Projetos', 'caminho' => '/projetos'])]);
?>
<section class="container pagina-topo">
    <div class="cabeca-linha" data-hero>
        <h1 class="titulo-pagina">Projetos</h1>
        <?php if (count($categorias) > 1): ?>
            <div class="filtros" role="group" aria-label="Filtrar por categoria">
                <button type="button" class="filtro" aria-pressed="true" data-filtro="">Todos</button>
                <?php foreach ($categorias as $c): ?><button type="button" class="filtro" aria-pressed="false" data-filtro="<?= tb_e($c) ?>"><?= tb_e($c) ?></button><?php endforeach; ?>
            </div>
        <?php endif; ?>
    </div>
    <div class="projetos projetos-todos" data-grupo>
        <?php foreach ($projetos as $n => $p): tb_parte('cartao-projeto', ['p' => $p, 'n' => $n + 1, 'grande' => false]); endforeach; ?>
    </div>
</section>
<?php tb_parte('rodape'); ?>
