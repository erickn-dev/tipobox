<?php
/** Páginas de conteúdo (Sobre, Privacidade…), editadas no /tb-admin em "Páginas". */
/** @var string $slug */
require_once __DIR__ . '/funcoes-base.php';
$pagina = tb_item('pagina', $slug) ?? tb_404();
tb_parte('cabecalho', ['seo' => tb_seo($pagina), 'semMenu' => (bool) $pagina->campo('sem_menu')]);
?>
<article class="container estreito pagina-topo">
    <h1 class="titulo-pagina"><?= tb_e($pagina->titulo) ?></h1>
    <?php if ($pagina->campo('capa')): ?><img class="capa" src="<?= tb_e($pagina->campo('capa')) ?>" alt=""><?php endif; ?>
    <div class="prosa"><?= tb_markdown($pagina->campo('conteudo')) ?></div>
</article>
<?php tb_parte('rodape', ['semRodape' => (bool) $pagina->campo('sem_rodape')]); ?>
