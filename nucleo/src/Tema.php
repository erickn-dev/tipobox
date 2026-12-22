<?php
declare(strict_types=1);

namespace TipoBox;

/**
 * Roteia as páginas públicas para os templates do tema.
 * O tema declara as rotas em tema/rotas.php: ['/' => 'inicio.php', '/blog/{slug}' => 'post.php'].
 */
final class Tema
{
    public static function dir(): string
    {
        return TB_RAIZ . '/tema';
    }

    public static function atender(string $caminho): never
    {
        $cacheavel = Http::metodo() === 'GET' && empty($_GET) && !isset($_COOKIE['tipobox']);
        if ($cacheavel && ($html = Cache::ler($caminho, 300)) !== null) {
            header('Content-Type: text/html; charset=utf-8');
            header('X-TipoBox-Cache: hit');
            echo $html;
            exit;
        }

        $rotas = require self::dir() . '/rotas.php';
        foreach ($rotas as $padrao => $template) {
            $params = self::casar($padrao, $caminho);
            if ($params !== null) {
                $html = self::render($template, $params);
                if ($html === null) {
                    self::naoEncontrado();
                }
                if ($cacheavel) {
                    Cache::gravar($caminho, $html);
                }
                header('Content-Type: text/html; charset=utf-8');
                echo $html;
                exit;
            }
        }
        self::naoEncontrado();
    }

    /** @return array<string,string>|null */
    private static function casar(string $padrao, string $caminho): ?array
    {
        $re = '#^' . preg_replace('#\\\{([a-z_]+)\\\}#', '(?P<$1>[^/]+)', preg_quote(rtrim($padrao, '/') ?: '/', '#')) . '$#';
        if (!preg_match($re, $caminho, $m)) {
            return null;
        }
        return array_filter($m, 'is_string', ARRAY_FILTER_USE_KEY);
    }

    /** Renderiza um template. Ele pode chamar tb_404() para responder "não encontrado". */
    public static function render(string $template, array $params = []): ?string
    {
        $arq = self::dir() . '/' . $template;
        if (!is_file($arq)) {
            throw new \RuntimeException("Template não encontrado: {$template}");
        }
        ob_start();
        try {
            (static function (string $__arq, array $params): void {
                extract($params, EXTR_SKIP);
                require $__arq;
            })($arq, $params);
        } catch (NaoEncontrado) {
            ob_end_clean();
            return null;
        } catch (\Throwable $e) {
            ob_end_clean();
            throw $e;
        }
        $html = (string) ob_get_clean();
        // Ícone escolhido no painel: tira o que o tema traz fixo
        if (str_contains($html, '<link rel="icon" data-tb')) {
            $html = (string) preg_replace('#<link\b(?![^>]*\bdata-tb\b)[^>]*\brel="(?:shortcut icon|icon|apple-touch-icon)"[^>]*>#i', '', $html);
        }
        return $html;
    }

    public static function naoEncontrado(): never
    {
        http_response_code(404);
        header('Content-Type: text/html; charset=utf-8');
        $t = self::dir() . '/404.php';
        echo is_file($t) ? self::render('404.php') : '<h1>Página não encontrada</h1>';
        exit;
    }
}
