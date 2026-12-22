<?php
/** @var string $slug */
require_once __DIR__ . '/funcoes-base.php';
$p = tb_item('projeto', $slug) ?? tb_404();
$todos = tb_itens('projeto');
$i = (int) array_search($p->id, array_map(fn ($x) => $x->id, $todos), true);
$proximo = count($todos) > 1 ? $todos[($i + 1) % count($todos)] : null;
tb_parte('cabecalho', ['seo' => tb_seo($p)]);
?>
<article class="container pagina-topo projeto-pagina">
    <header data-hero>
        <a class="voltar" href="/projetos"><?= tema_icone('seta-volta') ?>Projetos</a>
        <h1 class="titulo-pagina"><?= tb_e($p->titulo) ?></h1>
        <?php if ($p->campo('resumo')): ?><p class="projeto-resumo"><?= tb_e($p->campo('resumo')) ?></p><?php endif; ?>
        <dl class="ficha">
            <div><dt>Nº</dt><dd class="num"><?= tema_n($i + 1) ?></dd></div>
            <?php foreach (['Cliente' => 'cliente', 'Categoria' => 'categoria', 'Ano' => 'ano'] as $r => $k): if ($p->campo($k)): ?>
                <div><dt><?= $r ?></dt><dd><?= tb_e($p->campo($k)) ?></dd></div>
            <?php endif; endforeach; ?>
            <?php if ($p->campo('link')): ?><div><dt>No ar</dt><dd><a class="link" href="<?= tb_e($p->campo('link')) ?>" target="_blank" rel="noopener">Visitar<?= tema_icone('externo') ?></a></dd></div><?php endif; ?>
        </dl>
    </header>
    <div class="projeto-capa-grande" <?= $p->campo('capa') ? '' : 'style="background:' . tema_papel($p->titulo) . '"' ?> data-revelar>
        <?php if ($p->campo('capa')): ?><img src="<?= tb_e($p->campo('capa')) ?>" alt=""><?php else: ?><span><?= tb_e($p->titulo) ?></span><?php endif; ?>
    </div>
    <?php if ($p->campo('conteudo')): ?><div class="prosa estreito" data-revelar><?= tb_markdown($p->campo('conteudo')) ?></div><?php endif; ?>
    <?php if ($p->campo('galeria')): ?>
        <div class="galeria" data-grupo>
            <?php foreach ((array) $p->campo('galeria') as $img): ?><img src="<?= tb_e($img) ?>" alt="" loading="lazy"><?php endforeach; ?>
        </div>
    <?php endif; ?>
    <?php if ($proximo): ?>
        <a class="proximo" href="<?= tb_e(tb_url($proximo)) ?>" data-revelar><span>Próximo projeto</span><b><?= tb_e($proximo->titulo) ?></b></a>
    <?php endif; ?>
</article>
<?php tb_parte('rodape'); ?>
