<?php $perfil = tema_perfil(); ?>
<section class="container hero">
    <div class="hero-texto" data-hero>
        <?php if ($perfil['disponivel']): ?><p class="disponivel"><i></i>Disponível para novos projetos</p><?php endif; ?>
        <h1><?= tb_e($perfil['apresentacao']) ?></h1>
        <p class="hero-sub"><b><?= tb_e($perfil['nome']) ?></b><?= $perfil['funcao'] ? ' · ' . tb_e($perfil['funcao']) : '' ?><?= $perfil['cidade'] ? ' · ' . tb_e($perfil['cidade']) : '' ?></p>
        <div class="botoes">
            <a class="botao botao-primario" href="#trabalhos">Ver trabalhos</a>
            <a class="botao botao-secundario" href="#contato">Falar comigo</a>
        </div>
    </div>
    <div class="hero-foto" data-revelar>
        <?php if ($perfil['foto']): ?><img src="<?= tb_e($perfil['foto']) ?>" alt="<?= tb_e($perfil['nome']) ?>"><?php else: ?><span><?= tb_e(tema_iniciais($perfil['nome'])) ?></span><?php endif; ?>
    </div>
</section>
