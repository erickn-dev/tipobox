<?php
declare(strict_types=1);

namespace TipoBox;

final class Config
{
    private static ?array $dados = null;

    public static function arquivo(): string
    {
        return TB_RAIZ . '/config.php';
    }

    public static function existe(): bool
    {
        return is_file(self::arquivo());
    }

    public static function get(string $chave, mixed $padrao = null): mixed
    {
        if (self::$dados === null) {
            if (!self::existe()) {
                throw new \RuntimeException('TipoBox não instalado: falta o config.php.');
            }
            self::$dados = require self::arquivo();
        }
        $valor = self::$dados;
        foreach (explode('.', $chave) as $parte) {
            if (!is_array($valor) || !array_key_exists($parte, $valor)) {
                return $padrao;
            }
            $valor = $valor[$parte];
        }
        return $valor;
    }

    public static function debug(): bool
    {
        return (bool) self::get('debug', false);
    }
}
