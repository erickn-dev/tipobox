<?php
$cfg = tema_config();
$legais = array_filter(tb_itens('pagina'), fn ($p) => $p->campo('no_rodape'));
?>
</main>
<?php if (empty($semRodape)): ?>
<footer class="rodape">
    <div class="container">
        <div class="rodape-grade">
            <div class="rodape-marca">
                <a class="marca" href="/"><?= tb_e($cfg['marca']) ?></a>
                <?php if (tb_site('descricao')): ?><p><?= tb_e(tb_site('descricao')) ?></p><?php endif; ?>
            </div>
            <?php foreach ($cfg['rodape'] as $titulo => $links): ?>
                <div class="rodape-col">
                    <h2><?= tb_e($titulo) ?></h2>
                    <?php foreach ($links as [$texto, $href]): ?><a href="<?= tb_e(tema_link($href)) ?>"><?= tb_e($texto) ?></a><?php endforeach; ?>
                </div>
            <?php endforeach; ?>
            <?php if ($cfg['redes']): ?>
                <div class="rodape-col">
                    <h2>Redes</h2>
                    <?php foreach ($cfg['redes'] as $rede => $link): ?><a href="<?= tb_e($link) ?>" target="_blank" rel="noopener"><?= tb_e($rede) ?></a><?php endforeach; ?>
                </div>
            <?php endif; ?>
            <?php if ($legais): ?>
                <div class="rodape-col">
                    <h2>Legal</h2>
                    <?php foreach ($legais as $p): ?><a href="<?= tb_e(tb_url($p)) ?>"><?= tb_e($p->titulo) ?></a><?php endforeach; ?>
                </div>
            <?php endif; ?>
        </div>
        <div class="rodape-base">
            <span>© <?= date('Y') ?> <?= tb_e(tb_site('nome')) ?></span>
            <?php if (tb_site('email')): ?><a href="mailto:<?= tb_e(tb_site('email')) ?>"><?= tb_e(tb_site('email')) ?></a><?php endif; ?>
        </div>
    </div>
</footer>
<?php endif; ?>
<script src="<?= tb_asset('vendor/gsap.min.js') ?>" defer></script>
<script src="<?= tb_asset('vendor/ScrollTrigger.min.js') ?>" defer></script>
<script src="<?= tb_asset('vendor/lenis.min.js') ?>" defer></script>
<script src="<?= tb_asset('vendor/motion.min.js') ?>" defer></script>
<script src="<?= tb_asset('js/animacoes.js') ?>" defer></script>
<?php foreach ($cfg['js'] as $js): ?><script src="<?= tb_asset($js) ?>" defer></script>
<?php endforeach; ?>
</body>
</html>
