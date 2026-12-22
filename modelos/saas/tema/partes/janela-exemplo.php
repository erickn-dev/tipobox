<?php
// Tela de exemplo feita em código. Aparece no topo enquanto o "Topo do site" não tem imagem nem vídeo.
// Troque pelo print do produto no /tb-admin (Topo do site → Imagem).
?>
<div class="janela janela-exemplo" aria-hidden="true">
    <div class="janela-barra"><i></i><i></i><i></i><span>Visão geral</span></div>
    <div class="janela-corpo">
        <aside class="je-lado">
            <b class="je-marca"><?= tb_e(tb_site('nome')) ?></b>
            <span class="ativo">Visão geral</span><span>Clientes</span><span>Pedidos</span><span>Relatórios</span><span>Ajustes</span>
        </aside>
        <div class="je-main">
            <div class="je-topo"><b>Dezembro de 2026</b><span class="je-seg"><span>7 dias</span><span class="ativo">30 dias</span><span>12 meses</span></span></div>
            <div class="je-stats">
                <div><span>Receita</span><b class="num">R$ 48.210</b><small class="pos">+12% vs novembro</small></div>
                <div><span>Clientes ativos</span><b class="num">1.184</b><small class="pos">+64 vs novembro</small></div>
                <div><span>Ticket médio</span><b class="num">R$ 262</b><small class="neg">−2% vs novembro</small></div>
            </div>
            <div class="je-grafico">
                <div class="je-grafico-topo"><span>Receita por dia</span><span class="je-legenda"><i class="dez"></i>Dezembro <i class="nov"></i>Novembro</span></div>
                <svg viewBox="0 0 640 200" preserveAspectRatio="none">
                    <defs><linearGradient id="je-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
                    <g class="grade"><path d="M0 50H640M0 100H640M0 150H640"/></g>
                    <path class="nov" d="M0.0 121.7 C3.7 120.9 14.7 118.5 22.1 117.0 C29.4 115.4 36.8 112.0 44.1 112.3 C51.5 112.5 58.9 118.3 66.2 118.5 C73.6 118.8 80.9 115.7 88.3 113.8 C95.6 112.0 103.0 107.8 110.3 107.6 C117.7 107.3 125.1 112.0 132.4 112.3 C139.8 112.5 147.1 110.7 154.5 109.1 C161.8 107.6 169.2 103.4 176.6 102.9 C183.9 102.3 191.3 104.7 198.6 106.0 C206.0 107.3 213.3 111.0 220.7 110.7 C228.0 110.4 235.4 106.5 242.8 104.4 C250.1 102.3 257.5 98.7 264.8 98.2 C272.2 97.6 279.5 100.0 286.9 101.3 C294.3 102.6 301.6 106.3 309.0 106.0 C316.3 105.7 323.7 101.6 331.0 99.7 C338.4 97.9 345.7 95.3 353.1 95.0 C360.5 94.8 367.8 98.7 375.2 98.2 C382.5 97.6 389.9 92.2 397.2 91.9 C404.6 91.6 412.0 96.9 419.3 96.6 C426.7 96.3 434.0 90.9 441.4 90.3 C448.7 89.8 456.1 93.7 463.4 93.5 C470.8 93.2 478.2 90.1 485.5 88.8 C492.9 87.5 500.2 85.4 507.6 85.6 C514.9 85.9 522.3 90.1 529.7 90.3 C537.0 90.6 544.4 88.5 551.7 87.2 C559.1 85.9 566.4 82.8 573.8 82.5 C581.1 82.2 588.5 85.9 595.9 85.6 C603.2 85.4 610.6 81.5 617.9 80.9 C625.3 80.4 636.3 82.2 640.0 82.5"/>
                    <path class="area" d="M0.0 113.8 C3.7 111.9 14.7 103.4 22.1 102.1 C29.4 100.8 36.8 106.9 44.1 106.0 C51.5 105.1 58.9 99.2 66.2 96.6 C73.6 94.0 80.9 89.8 88.3 90.3 C95.6 90.9 103.0 99.2 110.3 99.7 C117.7 100.3 125.1 96.3 132.4 93.5 C139.8 90.6 147.1 83.8 154.5 82.5 C161.8 81.2 169.2 86.7 176.6 85.6 C183.9 84.6 191.3 77.0 198.6 76.2 C206.0 75.4 213.3 81.5 220.7 80.9 C228.0 80.4 235.4 75.4 242.8 73.1 C250.1 70.8 257.5 66.6 264.8 66.8 C272.2 67.1 279.5 74.1 286.9 74.7 C294.3 75.2 301.6 72.3 309.0 70.0 C316.3 67.6 323.7 61.4 331.0 60.6 C338.4 59.8 345.7 66.0 353.1 65.3 C360.5 64.5 367.8 58.2 375.2 55.9 C382.5 53.5 389.9 50.9 397.2 51.2 C404.6 51.4 412.0 58.0 419.3 57.4 C426.7 56.9 434.0 50.4 441.4 48.0 C448.7 45.7 456.1 43.1 463.4 43.3 C470.8 43.6 478.2 50.1 485.5 49.6 C492.9 49.1 500.2 42.5 507.6 40.2 C514.9 37.8 526.0 36.3 529.7 35.5 L529.7 200 L0 200 Z"/>
                    <path class="dez" d="M0.0 113.8 C3.7 111.9 14.7 103.4 22.1 102.1 C29.4 100.8 36.8 106.9 44.1 106.0 C51.5 105.1 58.9 99.2 66.2 96.6 C73.6 94.0 80.9 89.8 88.3 90.3 C95.6 90.9 103.0 99.2 110.3 99.7 C117.7 100.3 125.1 96.3 132.4 93.5 C139.8 90.6 147.1 83.8 154.5 82.5 C161.8 81.2 169.2 86.7 176.6 85.6 C183.9 84.6 191.3 77.0 198.6 76.2 C206.0 75.4 213.3 81.5 220.7 80.9 C228.0 80.4 235.4 75.4 242.8 73.1 C250.1 70.8 257.5 66.6 264.8 66.8 C272.2 67.1 279.5 74.1 286.9 74.7 C294.3 75.2 301.6 72.3 309.0 70.0 C316.3 67.6 323.7 61.4 331.0 60.6 C338.4 59.8 345.7 66.0 353.1 65.3 C360.5 64.5 367.8 58.2 375.2 55.9 C382.5 53.5 389.9 50.9 397.2 51.2 C404.6 51.4 412.0 58.0 419.3 57.4 C426.7 56.9 434.0 50.4 441.4 48.0 C448.7 45.7 456.1 43.1 463.4 43.3 C470.8 43.6 478.2 50.1 485.5 49.6 C492.9 49.1 500.2 42.5 507.6 40.2 C514.9 37.8 526.0 36.3 529.7 35.5"/>
                    <circle cx="529.7" cy="35.5" r="4"/>
                </svg>
                <div class="je-eixo"><span>1 dez</span><span>8</span><span>15</span><span>22</span><span>30</span></div>
            </div>
        </div>
    </div>
</div>
