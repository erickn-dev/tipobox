<?php
declare(strict_types=1);

namespace TipoBox;

use TipoBox\Entidade\Item;

final class Seo
{
    /** Título e descrição da última página desenhada. @var array{titulo:string,descricao:string}|null */
    public static ?array $ultimo = null;

    /** Gera as tags do <head>. Tudo escapado. */
    public static function head(array $o): string
    {
        $site = (string) Site::info('nome');
        $titulo = isset($o['titulo']) && $o['titulo'] !== '' ? $o['titulo'] . ' · ' . $site : $site;
        $caminho = $o['caminho'] ?? Http::caminho();
        // Na página inicial, o que está em Configurações vale mais que o texto do tema
        $inicio = $caminho === '/';
        $social = (string) ($o['titulo'] ?? $site);
        if ($inicio && ($t = (string) Site::info('seo_titulo', '')) !== '') {
            $titulo = $social = $t;
        }
        $geral = (string) (Site::info('seo_descricao') ?: Site::info('descricao', ''));
        $desc = (string) ($inicio && Site::info('seo_descricao') ? $geral : ($o['descricao'] ?? $geral));
        self::$ultimo = ['titulo' => $titulo, 'descricao' => $desc];
        $url = Site::url($caminho);
        $img = $o['imagem'] ?? Site::info('imagem');
        // Com o tamanho informado, a foto já aparece no primeiro compartilhamento
        $dim = $img && str_starts_with($img, '/uploads/') ? @getimagesize(TB_RAIZ . $img) : false;
        $img = $img ? (str_starts_with($img, 'http') ? $img : Site::url($img)) : null;
        $tipo = $o['tipo'] ?? 'website';
        $e = fn ($s) => htmlspecialchars((string) $s, ENT_QUOTES | ENT_HTML5, 'UTF-8');

        $h = [];
        $h[] = '<title>' . $e($titulo) . '</title>';
        if ($desc !== '') {
            $h[] = '<meta name="description" content="' . $e(mb_substr($desc, 0, 300)) . '">';
        }
        if (Site::info('indexar') === false) {
            $h[] = '<meta name="robots" content="noindex">';
        }
        if ($inicio && Site::info('google')) {
            $h[] = '<meta name="google-site-verification" content="' . $e(Site::info('google')) . '">';
        }
        if ($icone = Site::info('icone')) {
            $h[] = '<link rel="icon" data-tb href="' . $e($icone) . '">';
            $h[] = '<link rel="apple-touch-icon" data-tb href="' . $e($icone) . '">';
        }
        $h[] = '<link rel="canonical" href="' . $e($url) . '">';
        $h[] = '<meta property="og:site_name" content="' . $e($site) . '">';
        $h[] = '<meta property="og:type" content="' . $e($tipo) . '">';
        $h[] = '<meta property="og:title" content="' . $e($social) . '">';
        if ($desc !== '') {
            $h[] = '<meta property="og:description" content="' . $e(mb_substr($desc, 0, 300)) . '">';
        }
        $h[] = '<meta property="og:url" content="' . $e($url) . '">';
        $h[] = '<meta property="og:locale" content="' . $e(str_replace('-', '_', (string) Site::info('idioma'))) . '">';
        if ($img) {
            $h[] = '<meta property="og:image" content="' . $e($img) . '">';
            if ($dim) {
                $h[] = '<meta property="og:image:width" content="' . $dim[0] . '">';
                $h[] = '<meta property="og:image:height" content="' . $dim[1] . '">';
            }
        }
        $h[] = '<meta name="twitter:card" content="' . ($img ? 'summary_large_image' : 'summary') . '">';
        if (!empty($o['jsonld'])) {
            $h[] = '<script type="application/ld+json">' . json_encode($o['jsonld'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) . '</script>';
        }
        $h[] = '<link rel="alternate" type="application/rss+xml" title="' . $e($site) . '" href="' . $e(Site::url('/rss.xml')) . '">';
        return implode("\n    ", $h) . "\n";
    }

    /** Opções de SEO a partir de um item (campos de SEO do painel, com padrões). */
    public static function doItem(Item $item): array
    {
        $url = Site::urlItem($item->tipo, $item->slug);
        $img = $item->seoImagem ?? ($item->campos['capa'] ?? $item->campos['imagem'] ?? null);
        $desc = $item->seoDescricao ?? ($item->campos['resumo'] ?? null);
        if ($desc === null && isset($item->campos['conteudo'])) {
            $desc = mb_substr(trim(preg_replace('/\s+/', ' ', strip_tags(Markdown::html((string) $item->campos['conteudo'])))), 0, 160);
        }
        return [
            'titulo' => $item->seoTitulo ?? $item->titulo,
            'descricao' => $desc,
            'imagem' => $img,
            'caminho' => $url,
            'tipo' => 'article',
            'jsonld' => [
                '@context' => 'https://schema.org',
                '@type' => 'Article',
                'headline' => $item->titulo,
                'datePublished' => ($item->publicadoEm ?? $item->criadoEm)->format(DATE_ATOM),
                'dateModified' => $item->atualizadoEm->format(DATE_ATOM),
                'image' => $img ? [Site::url($img)] : null,
                'mainEntityOfPage' => $url ? Site::url($url) : null,
            ],
        ];
    }

    /** Itens publicados de todos os tipos que geram página. */
    private static function itensComPagina(): array
    {
        $tipos = array_keys(array_filter(Site::tipos(), fn ($t) => !empty($t['pagina']) && !empty($t['rota'])));
        if (!$tipos) {
            return [];
        }
        return Db::em()->getRepository(Item::class)->findBy(['tipo' => $tipos, 'publicado' => true], ['publicadoEm' => 'DESC']);
    }

    public static function sitemap(): never
    {
        $e = fn ($s) => htmlspecialchars((string) $s, ENT_XML1, 'UTF-8');
        $x = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
        $x[] = '  <url><loc>' . $e(Site::url('/')) . '</loc></url>';
        foreach (Site::info('paginas', []) as $p) {
            $x[] = '  <url><loc>' . $e(Site::url($p)) . '</loc></url>';
        }
        foreach (self::itensComPagina() as $i) {
            $x[] = '  <url><loc>' . $e(Site::url((string) Site::urlItem($i->tipo, $i->slug))) . '</loc><lastmod>' . $i->atualizadoEm->format('Y-m-d') . '</lastmod></url>';
        }
        $x[] = '</urlset>';
        header('Content-Type: application/xml; charset=utf-8');
        echo implode("\n", $x);
        exit;
    }

    public static function rss(): never
    {
        $e = fn ($s) => htmlspecialchars((string) $s, ENT_XML1, 'UTF-8');
        $x = ['<?xml version="1.0" encoding="UTF-8"?>', '<rss version="2.0"><channel>'];
        $x[] = '<title>' . $e(Site::info('nome')) . '</title><link>' . $e(Site::url('/')) . '</link><description>' . $e(Site::info('descricao', '')) . '</description>';
        foreach (array_slice(self::itensComPagina(), 0, 30) as $i) {
            $url = Site::url((string) Site::urlItem($i->tipo, $i->slug));
            $seo = self::doItem($i);
            $x[] = '<item><title>' . $e($i->titulo) . '</title><link>' . $e($url) . '</link><guid>' . $e($url) . '</guid><pubDate>' . ($i->publicadoEm ?? $i->criadoEm)->format(DATE_RSS) . '</pubDate><description>' . $e($seo['descricao'] ?? '') . '</description></item>';
        }
        $x[] = '</channel></rss>';
        header('Content-Type: application/rss+xml; charset=utf-8');
        echo implode("\n", $x);
        exit;
    }
}
