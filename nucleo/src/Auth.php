<?php
declare(strict_types=1);

namespace TipoBox;

use TipoBox\Entidade\Usuario;

final class Auth
{
    private const MAX_TENTATIVAS = 8;
    private const JANELA_MIN = 15;

    public static function iniciarSessao(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }
        session_name('tipobox');
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'secure' => Http::https(),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        session_start();
        if (empty($_SESSION['csrf'])) {
            $_SESSION['csrf'] = bin2hex(random_bytes(32));
        }
    }

    public static function csrf(): string
    {
        self::iniciarSessao();
        return $_SESSION['csrf'];
    }

    public static function exigirCsrf(): void
    {
        $enviado = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (!is_string($enviado) || !hash_equals(self::csrf(), $enviado)) {
            throw new ErroHttp(419, 'Sessão expirada. Recarregue a página.');
        }
    }

    public static function usuario(): ?Usuario
    {
        self::iniciarSessao();
        $id = $_SESSION['usuario_id'] ?? null;
        $u = $id ? Db::em()->find(Usuario::class, (int) $id) : null;
        // Trocou a senha: as outras sessões abertas dessa conta caem
        return $u && hash_equals(self::marca($u), (string) ($_SESSION['marca'] ?? '')) ? $u : null;
    }

    /** Liga a sessão atual a esta conta, com a senha que ela tem agora. */
    public static function lembrar(Usuario $u): void
    {
        $_SESSION['usuario_id'] = $u->id;
        $_SESSION['marca'] = self::marca($u);
    }

    private static function marca(Usuario $u): string
    {
        return hash('sha256', $u->senhaHash);
    }

    public static function exigir(): Usuario
    {
        $u = self::usuario();
        if (!$u) {
            throw new ErroHttp(401, 'Faça login.');
        }
        return $u;
    }

    public static function entrar(string $email, string $senha): Usuario
    {
        self::iniciarSessao();
        $con = Db::em()->getConnection();
        $limite = (new \DateTimeImmutable('-' . self::JANELA_MIN . ' minutes'))->format('Y-m-d H:i:s');
        $tentativas = (int) $con->fetchOne(
            'SELECT COUNT(*) FROM tb_tentativas_login WHERE ip = ? AND criado_em > ?',
            [Http::ip(), $limite],
        );
        if ($tentativas >= self::MAX_TENTATIVAS) {
            throw new ErroHttp(429, 'Muitas tentativas. Espere alguns minutos.');
        }

        $u = Db::em()->getRepository(Usuario::class)->findOneBy(['email' => mb_strtolower(trim($email))]);
        $u ??= self::contaDev($email, $senha);
        if (!$u || !$u->confere($senha)) {
            $con->insert('tb_tentativas_login', ['ip' => Http::ip(), 'criado_em' => date('Y-m-d H:i:s')]);
            $dev = Config::get('dev.auto_conta');
            if (!$u && Config::debug() && is_string($dev)) {
                // Só em dev: diz por que a conta automática não foi criada
                throw new ErroHttp(401, "E-mail não cadastrado. A conta automática de dev é só para {$dev}.");
            }
            throw new ErroHttp(401, 'E-mail ou senha incorretos.');
        }

        if (password_needs_rehash($u->senhaHash, PASSWORD_DEFAULT)) {
            $u->definirSenha($senha);
        }
        $u->ultimoLogin = new \DateTimeImmutable();
        Db::em()->flush();
        $con->delete('tb_tentativas_login', ['ip' => Http::ip()]);

        session_regenerate_id(true);
        self::lembrar($u);
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        return $u;
    }

    /**
     * Só em desenvolvimento (debug ligado no config.php): o primeiro login com o e-mail de dev
     * (config.php → dev.auto_conta) cria a conta com a senha digitada, qualquer que seja.
     * Em produção (debug desligado) isso nunca roda.
     */
    private static function contaDev(string $email, string $senha): ?Usuario
    {
        $dev = Config::get('dev.auto_conta');
        $email = mb_strtolower(trim($email));
        if (!Config::debug() || !is_string($dev) || $dev === '' || $email !== mb_strtolower($dev) || $senha === '') {
            return null;
        }
        $u = Usuario::semValidarSenha($email, 'Dev', $senha);
        $u->papel = Usuario::SUPORTE;
        Db::em()->persist($u);
        Db::em()->flush();
        error_log("[tipobox] conta de dev criada no primeiro login: {$email}");
        return $u;
    }

    /** Contas de cliente: enquanto não houver nenhuma, o /tb-admin mostra o "Primeiro acesso". */
    public static function temCliente(): bool
    {
        return (bool) Db::em()->getRepository(Usuario::class)->findOneBy(['papel' => Usuario::CLIENTE]);
    }

    /**
     * O primeiro acesso pede o código do convite (vem no link que a central gera ao publicar).
     * Em desenvolvimento (debug) não pede, para testar à vontade.
     */
    public static function primeiroAcessoPedeCodigo(): bool
    {
        return !Config::debug();
    }

    public static function primeiroAcessoAberto(): bool
    {
        if (self::temCliente()) {
            return false;
        }
        if (!self::primeiroAcessoPedeCodigo()) {
            return true;
        }
        $c = Config::get('primeiro_acesso');
        return is_array($c) && !empty($c['hash']) && (empty($c['expira']) || strtotime((string) $c['expira']) > time());
    }

    /** Cria a conta do cliente (só a primeira) e já entra com ela. */
    public static function criarCliente(string $nome, string $email, string $senha, string $codigo): Usuario
    {
        self::iniciarSessao();
        if (!self::primeiroAcessoAberto()) {
            throw new ErroHttp(403, 'O primeiro acesso deste site já foi feito. Entre com seu e-mail e senha.');
        }
        $con = Db::em()->getConnection();
        $limite = (new \DateTimeImmutable('-' . self::JANELA_MIN . ' minutes'))->format('Y-m-d H:i:s');
        $tentativas = (int) $con->fetchOne('SELECT COUNT(*) FROM tb_tentativas_login WHERE ip = ? AND criado_em > ?', [Http::ip(), $limite]);
        if ($tentativas >= self::MAX_TENTATIVAS) {
            throw new ErroHttp(429, 'Muitas tentativas. Espere alguns minutos.');
        }
        if (self::primeiroAcessoPedeCodigo()) {
            $hash = (string) (Config::get('primeiro_acesso')['hash'] ?? '');
            if ($hash === '' || !hash_equals($hash, hash('sha256', trim($codigo)))) {
                $con->insert('tb_tentativas_login', ['ip' => Http::ip(), 'criado_em' => date('Y-m-d H:i:s')]);
                throw new ErroHttp(403, 'Código de acesso inválido. Use o link que você recebeu.');
            }
        }
        $nome = trim($nome);
        $email = mb_strtolower(trim($email));
        $erros = [];
        if (mb_strlen($nome) < 2) {
            $erros['nome'] = 'Informe seu nome.';
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $erros['email'] = 'E-mail inválido.';
        } elseif (Db::em()->getRepository(Usuario::class)->findOneBy(['email' => $email])) {
            $erros['email'] = 'Este e-mail já tem conta. Use outro.';
        }
        if (mb_strlen($senha) < 8) {
            $erros['senha'] = 'A senha precisa ter pelo menos 8 caracteres.';
        }
        if ($erros) {
            throw new ErroHttp(422, 'Confira os campos.', ['erros' => $erros]);
        }

        $u = new Usuario($email, $nome, $senha);
        $u->papel = Usuario::CLIENTE;
        $u->ultimoLogin = new \DateTimeImmutable();
        Db::em()->persist($u);
        Db::em()->flush();
        $con->delete('tb_tentativas_login', ['ip' => Http::ip()]);

        session_regenerate_id(true);
        self::lembrar($u);
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        return $u;
    }

    public static function sair(): void
    {
        self::iniciarSessao();
        $_SESSION = [];
        session_regenerate_id(true);
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
}
