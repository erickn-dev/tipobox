<?php
declare(strict_types=1);

namespace TipoBox;

final class Http
{
    public static function metodo(): string
    {
        return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    }

    public static function caminho(): string
    {
        $c = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        $c = '/' . trim(rawurldecode($c), '/');
        return $c;
    }

    public static function corpo(): array
    {
        $tipo = $_SERVER['CONTENT_TYPE'] ?? '';
        if (str_contains($tipo, 'application/json')) {
            $bruto = (string) file_get_contents('php://input');
            if ($bruto === '') {
                return [];
            }
            $dados = json_decode($bruto, true);
            if (!is_array($dados)) {
                throw new ErroHttp(400, 'JSON inválido.');
            }
            return $dados;
        }
        return $_POST;
    }

    public static function json(mixed $dados, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function ip(): string
    {
        return (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
    }

    public static function https(): bool
    {
        return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    }
}
