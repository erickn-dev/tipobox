<?php
declare(strict_types=1);

namespace TipoBox;

/** Cache de páginas do tema em arquivo. Limpo sempre que o conteúdo muda. */
final class Cache
{
    private static function dir(): string
    {
        return TB_RAIZ . '/cache/paginas';
    }

    private static function arquivo(string $chave): string
    {
        return self::dir() . '/' . sha1($chave) . '.html';
    }

    public static function ler(string $chave, int $ttl): ?string
    {
        if (Config::debug()) {
            return null;
        }
        $a = self::arquivo($chave);
        if (is_file($a) && filemtime($a) > time() - $ttl) {
            return (string) file_get_contents($a);
        }
        return null;
    }

    public static function gravar(string $chave, string $html): void
    {
        if (Config::debug()) {
            return;
        }
        if (!is_dir(self::dir())) {
            @mkdir(self::dir(), 0755, true);
        }
        @file_put_contents(self::arquivo($chave), $html, LOCK_EX);
    }

    public static function limpar(): void
    {
        foreach (glob(self::dir() . '/*.html') ?: [] as $a) {
            @unlink($a);
        }
    }
}
