<?php
declare(strict_types=1);

namespace TipoBox;

/** Lê o tipobox.json do site: dados do site e os tipos de conteúdo editáveis. */
final class Site
{
    public const TIPOS_DE_CAMPO = ['texto', 'texto_longo', 'markdown', 'imagem', 'galeria', 'link', 'numero', 'data', 'sim_nao', 'opcao', 'lista'];

    private static ?array $dados = null;

    public static function dados(): array
    {
        if (self::$dados === null) {
            $arq = TB_RAIZ . '/tipobox.json';
            $json = is_file($arq) ? json_decode((string) file_get_contents($arq), true, 64, JSON_THROW_ON_ERROR) : [];
            $json['site'] ??= [];
            $json['site']['nome'] ??= 'Meu site';
            $json['site']['url'] ??= '';
            $json['site']['idioma'] ??= 'pt-BR';
            $json['tipos'] ??= [];
            foreach ($json['tipos'] as $id => &$tipo) {
                $tipo['campos'] = self::campos($tipo['campos'] ?? []);
                // Quem decide a ordem no site: 'manual' (arrastada no painel), 'recentes' (data) ou 'automatica' (regra do tema)
                $tipo['ordem'] ??= $id === 'post' ? 'recentes' : 'manual';
            }
            unset($tipo);
            self::$dados = $json;
        }
        return self::$dados;
    }

    /** Campo antigo "um por linha" vira lista: o valor guardado é o mesmo, só muda como se edita. */
    public static function campos(array $campos): array
    {
        return array_map(function (array $c) {
            $ajuda = (string) ($c['ajuda'] ?? '');
            if (($c['tipo'] ?? '') === 'texto_longo' && preg_match('/^um (item )?por linha\b/iu', $ajuda)) {
                $c['tipo'] = 'lista';
                if (preg_match('/^um (item )?por linha\.?$/iu', trim($ajuda))) {
                    unset($c['ajuda']);
                }
            }
            return $c;
        }, $campos);
    }

    public static function info(string $chave, mixed $padrao = null): mixed
    {
        // O que foi salvo em Configurações, no painel, vale mais que o tipobox.json
        if (in_array($chave, Configuracoes::CHAVES, true) && ($v = Configuracoes::valores()[$chave] ?? null) !== null) {
            return $v;
        }
        return self::dados()['site'][$chave] ?? $padrao;
    }

    public static function url(string $caminho = '/'): string
    {
        return rtrim((string) self::info('url', ''), '/') . '/' . ltrim($caminho, '/');
    }

    /** @return array<string,array> */
    public static function tipos(): array
    {
        return self::dados()['tipos'];
    }

    public static function tipo(string $tipo): ?array
    {
        return self::tipos()[$tipo] ?? null;
    }

    /** URL pública de um item, se o tipo gera página própria (pagina + rota "/blog/{slug}"). */
    public static function urlItem(string $tipo, string $slug): ?string
    {
        $def = self::tipo($tipo);
        if (!$def || empty($def['pagina']) || empty($def['rota'])) {
            return null;
        }
        return str_replace('{slug}', rawurlencode($slug), $def['rota']);
    }
}
