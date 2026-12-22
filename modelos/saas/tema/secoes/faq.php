<?php $faqs = tb_itens('faq'); if (!$faqs) return; ?>
<section id="faq" class="secao container dividida">
    <?php tema_cabeca($bloco, [], tb_site('email') ? '<p>Não achou a resposta? Escreva para <a class="link" href="mailto:' . tb_e(tb_site('email')) . '">' . tb_e(tb_site('email')) . '</a></p>' : ''); ?>
    <div class="faq" data-revelar>
        <?php foreach ($faqs as $f): ?>
            <details>
                <summary><?= tb_e($f->titulo) ?><?= tema_icone('mais') ?></summary>
                <p><?= nl2br(tb_e($f->campo('resposta'))) ?></p>
            </details>
        <?php endforeach; ?>
    </div>
</section>
