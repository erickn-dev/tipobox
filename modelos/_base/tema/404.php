<?php
require_once __DIR__ . '/funcoes-base.php';
tb_parte('cabecalho', ['seo' => tb_seo(['titulo' => 'Página não encontrada'])]);
?>
<section class="container estreito pagina-topo erro">
    <p class="texto-3 num">404</p>
    <h1 class="titulo-pagina">Esta página não existe</h1>
    <p class="texto-2">O endereço pode ter mudado ou sido digitado com erro.</p>
    <p><a class="botao botao-secundario" href="/">Voltar para o início</a></p>
</section>
<?php tb_parte('rodape'); ?>
