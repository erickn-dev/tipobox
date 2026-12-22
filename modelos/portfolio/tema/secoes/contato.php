<?php $perfil = tema_perfil(); ?>
<section id="contato" class="contato">
    <div class="container" data-revelar>
        <p class="contato-chamada"><?= tb_e($perfil['chamada_contato']) ?></p>
        <?php if (tb_site('email')): ?><a class="contato-email" href="mailto:<?= tb_e(tb_site('email')) ?>"><?= tb_e(tb_site('email')) ?></a><?php endif; ?>
        <?php if ($perfil['redes']): ?>
            <ul class="contato-redes">
                <?php foreach ($perfil['redes'] as $rede => $link): ?><li><a class="link" href="<?= tb_e($link) ?>" target="_blank" rel="noopener"><?= tb_e($rede) ?><?= tema_icone('externo') ?></a></li><?php endforeach; ?>
            </ul>
        <?php endif; ?>
    </div>
</section>
