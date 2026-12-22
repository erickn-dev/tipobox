<?php $fotos = array_values(array_filter(tb_itens('foto'), fn ($f) => $f->campo('imagem'))); if (!$fotos) return; ?>
<section class="secao container">
    <?php tema_cabeca($bloco); ?>
    <div class="galeria" data-grupo>
        <?php foreach ($fotos as $f): ?>
            <button type="button" class="galeria-item" data-foto="<?= tb_e($f->campo('imagem')) ?>" data-legenda="<?= tb_e($f->campo('legenda') ?? '') ?>">
                <img src="<?= tb_e($f->campo('imagem')) ?>" alt="<?= tb_e($f->campo('legenda') ?? $f->titulo) ?>" loading="lazy">
            </button>
        <?php endforeach; ?>
    </div>
    <dialog id="foto-grande" class="modal modal-foto">
        <button type="button" class="modal-fechar" data-fechar aria-label="Fechar"><?= tema_icone('fechar') ?></button>
        <img alt=""><p class="texto-2"></p>
    </dialog>
</section>
