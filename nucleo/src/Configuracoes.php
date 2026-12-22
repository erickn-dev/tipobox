<?php
declare(strict_types=1);

namespace TipoBox;

use TipoBox\Entidade\Item;

/**
 * O que se edita em Configurações no painel. Vale por cima do tipobox.json → site.
 * Fica numa linha de tb_itens com o tipo reservado "_config" (vai junto na exportação).
 */
final class Configuracoes
{
    private const TIPO = '_config';
    private const SLUG = 'site';
    public const CHAVES = ['nome', 'email', 'cor', 'icone', 'imagem', 'seo_titulo', 'seo_descricao', 'indexar', 'google'];

    private static ?array $valores = null;

    /** Só o que já foi salvo no painel. @return array<string,mixed> */
    public static function valores(): array
    {
        if (self::$valores === null) {
            if (!Config::existe()) {
                return [];
            }
            try {
                $json = Db::em()->getConnection()->fetchOne('SELECT campos FROM tb_itens WHERE tipo = ? AND slug = ?', [self::TIPO, self::SLUG]);
            } catch (\Throwable) {
                return []; // instalação pela metade: ainda não há tabela
            }
            $v = is_string($json) ? json_decode($json, true) : null;
            self::$valores = is_array($v) ? array_intersect_key($v, array_flip(self::CHAVES)) : [];
        }
        return self::$valores;
    }

    /** Tudo o que a tela precisa. */
    public static function carregar(): array
    {
        $base = Site::dados()['site'];
        $texto = fn (string $c) => (string) Site::info($c, '');
        return [
            'valores' => [
                'nome' => $texto('nome'), 'email' => $texto('email'), 'cor' => $texto('cor'),
                'icone' => $texto('icone') ?: null, 'imagem' => $texto('imagem') ?: null,
                'seo_titulo' => $texto('seo_titulo'), 'seo_descricao' => $texto('seo_descricao'),
                'indexar' => Site::info('indexar', true) !== false, 'google' => $texto('google'),
            ],
            // O que aparece quando título e descrição ficam vazios
            'padrao' => self::padraoInicio(),
            // Só mostra os campos que o visual deste site usa
            'tem' => ['email' => array_key_exists('email', $base), 'cor' => !empty($base['cor'])],
            'url' => Site::url('/'),
        ];
    }

    public static function salvar(array $d): void
    {
        $erros = [];
        $texto = fn (string $c, int $max) => mb_substr(trim((string) preg_replace('/\s+/u', ' ', is_scalar($d[$c] ?? null) ? (string) $d[$c] : '')), 0, $max);
        $base = Site::dados()['site'];
        $v = [
            'nome' => $texto('nome', 80),
            'seo_titulo' => $texto('seo_titulo', 120),
            'seo_descricao' => $texto('seo_descricao', 300),
            'indexar' => ($d['indexar'] ?? true) !== false,
        ];
        if ($v['nome'] === '') {
            $erros['nome'] = 'Obrigatório.';
        }
        if (array_key_exists('email', $base)) {
            $v['email'] = $texto('email', 190);
            if ($v['email'] !== '' && !filter_var($v['email'], FILTER_VALIDATE_EMAIL)) {
                $erros['email'] = 'E-mail inválido.';
            }
        }
        if (!empty($base['cor'])) {
            $v['cor'] = strtolower($texto('cor', 9)) ?: $base['cor'];
            if (!preg_match('/^#([0-9a-f]{3}|[0-9a-f]{6})$/i', $v['cor'])) {
                $erros['cor'] = 'Use uma cor no formato #1a2b3c.';
            }
        }
        foreach (['icone', 'imagem'] as $c) {
            $v[$c] = $texto($c, 255);
            // A imagem que já veio no tipobox.json pode estar fora de uploads/
            if ($v[$c] !== '' && $v[$c] !== ($base[$c] ?? null)) {
                try {
                    Conteudo::normalizar(['tipo' => 'imagem'], $v[$c]);
                } catch (\InvalidArgumentException $e) {
                    $erros[$c] = $e->getMessage();
                }
            }
        }
        // Aceita só o código ou a tag inteira que o Google manda colar
        $g = $texto('google', 500);
        if (preg_match('/content\s*=\s*["\']([^"\']+)["\']/i', $g, $m)) {
            $g = trim($m[1]);
        }
        if ($g !== '' && !preg_match('/^[A-Za-z0-9_=-]{10,120}$/', $g)) {
            $erros['google'] = 'Código inválido. Cole a tag inteira que o Google mostra, ou só o código dela.';
        }
        $v['google'] = $g;
        if ($erros) {
            throw new ErroHttp(422, 'Confira os campos marcados.', ['erros' => $erros]);
        }

        $em = Db::em();
        $linha = $em->getRepository(Item::class)->findOneBy(['tipo' => self::TIPO, 'slug' => self::SLUG]);
        if (!$linha) {
            $linha = new Item(self::TIPO);
            $linha->slug = self::SLUG;
            $linha->titulo = 'Configurações';
            $em->persist($linha);
        }
        $linha->campos = $v;
        $linha->atualizadoEm = new \DateTimeImmutable();
        $em->flush();
        self::$valores = null;
        Cache::limpar();
    }

    /** Título e descrição que o tema dá à página inicial, sem os do painel. @return array{titulo:string,descricao:string} */
    private static function padraoInicio(): array
    {
        $salvos = self::valores();
        $uri = $_SERVER['REQUEST_URI'] ?? '/';
        Seo::$ultimo = null;
        try {
            self::$valores = array_diff_key($salvos, ['seo_titulo' => 1, 'seo_descricao' => 1]);
            $_SERVER['REQUEST_URI'] = '/';
            $rotas = require Tema::dir() . '/rotas.php';
            Tema::render($rotas['/']);
        } catch (\Throwable $e) {
            error_log('[tipobox] ' . $e);
        } finally {
            self::$valores = $salvos;
            $_SERVER['REQUEST_URI'] = $uri;
        }
        return Seo::$ultimo ?? ['titulo' => (string) Site::info('nome'), 'descricao' => (string) Site::info('descricao', '')];
    }
}
