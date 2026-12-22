<?php
/** @var string $slug */
require_once __DIR__ . '/funcoes-base.php';
$post = tb_item('post', $slug) ?? tb_404();
tb_parte('cabecalho', ['seo' => tb_seo($post), 'semMenu' => (bool) $post->campo('sem_menu')]);
?>
<article class="container estreito pagina-topo">
    <a class="voltar" href="/blog"><?= tema_icone('seta-volta') ?><?= tb_e(tema_config()['blog']) ?></a>
    <h1 class="titulo-pagina"><?= tb_e($post->titulo) ?></h1>
    <time class="texto-3" datetime="<?= tb_data($post->publicadoEm, 'Y-m-d') ?>"><?= tb_data($post->publicadoEm) ?></time>
    <?php if ($post->campo('capa')): ?><img class="capa" src="<?= tb_e($post->campo('capa')) ?>" alt=""><?php endif; ?>
    <div class="prosa"><?= tb_markdown($post->campo('conteudo')) ?></div>
</article>
<?php tb_parte('rodape', ['semRodape' => (bool) $post->campo('sem_rodape')]); ?>
