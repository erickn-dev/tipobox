<?php
declare(strict_types=1);

namespace TipoBox;

/** Front controller: decide entre API, arquivos de SEO e páginas do tema. */
final class App
{
    public static function rodar(): never
    {
        if (!Config::existe()) {
            if (!Instalador::temAutomatica()) {
                // Sem o instalar.php, redirecionar para ele voltaria para cá, sem fim
                if (!is_file(TB_RAIZ . '/instalar.php')) {
                    http_response_code(503);
                    header('Content-Type: text/plain; charset=utf-8');
                    echo 'Este site está sem o config.php. Envie de novo o pacote de instalação (o zip com "tipobox" no nome) e extraia por cima. Se a pasta dados/ ainda existir, o conteúdo é mantido.';
                    exit;
                }
                header('Location: /instalar.php');
                exit;
            }
            // Primeira visita de um site que veio da central: instala sozinho (SQLite), sem tela
            try {
                Instalador::automatica();
            } catch (\Throwable $e) {
                http_response_code(503);
                header('Content-Type: text/plain; charset=utf-8');
                echo 'Não foi possível concluir a instalação: ' . $e->getMessage();
                exit;
            }
        }
        Atualizador::concluir();
        date_default_timezone_set((string) Site::info('fuso', 'America/Sao_Paulo'));
        if (Config::debug()) {
            ini_set('display_errors', '1');
            error_reporting(E_ALL);
        }
        $c = Http::caminho();
        if ($c === '/api' || str_starts_with($c, '/api/')) {
            Api::atender($c);
        }
        if ($c === '/sitemap.xml') {
            Seo::sitemap();
        }
        if ($c === '/rss.xml') {
            Seo::rss();
        }
        if ($c === '/robots.txt') {
            header('Content-Type: text/plain; charset=utf-8');
            echo "User-agent: *\nDisallow: /api/\nSitemap: " . Site::url('/sitemap.xml') . "\n";
            exit;
        }
        Tema::atender($c);
    }
}
