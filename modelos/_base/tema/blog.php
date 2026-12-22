<?php
require_once __DIR__ . '/funcoes-base.php';
$titulo = tema_config()['blog'];
$posts = tb_itens('post', ['ordem' => 'recentes']);
tb_parte('cabecalho', ['seo' => tb_seo(['titulo' => $titulo, 'caminho' => '/blog'])]);
?>
<section class="container pagina-topo">
    <h1 class="titulo-pagina" data-revelar><?= tb_e($titulo) ?></h1>
    <?php if ($posts): tb_parte('lista-posts', ['posts' => $posts]); else: ?><p class="texto-2">Nada publicado ainda.</p><?php endif; ?>
</section>
<?php tb_parte('rodape'); ?>
