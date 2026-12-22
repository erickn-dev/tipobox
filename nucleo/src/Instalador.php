<?php
declare(strict_types=1);

namespace TipoBox;

use TipoBox\Entidade\Usuario;

/**
 * Instalação do site. Três jeitos:
 *  - automático: na primeira visita, se existir instalacao.json (a central põe no pacote) → SQLite, ou o banco indicado nele, sem tela;
 *  - instalar.php (web): tela com SQLite (padrão) ou MySQL;
 *  - instalar.php (CLI): usado pela central em desenvolvimento.
 */
final class Instalador
{
    public const ARQ_AUTO = 'instalacao.json';
    public const ARQ_CONTEUDO = 'conteudo.json';

    /** @return array<string,bool> requisito => ok */
    public static function requisitos(string $driver = 'sqlite'): array
    {
        return [
            'PHP 8.2 ou mais (atual: ' . PHP_VERSION . ')' => version_compare(PHP_VERSION, '8.2.0', '>='),
            $driver === 'sqlite' ? 'Extensão pdo_sqlite' : 'Extensão pdo_mysql' => extension_loaded($driver === 'sqlite' ? 'pdo_sqlite' : 'pdo_mysql'),
            'Extensão mbstring' => extension_loaded('mbstring'),
            'Extensão sodium (atualizações assinadas)' => extension_loaded('sodium'),
            'Extensão zip (atualizações)' => class_exists(\ZipArchive::class),
            'Extensão fileinfo (uploads)' => class_exists(\finfo::class),
            'Pasta do site com permissão de escrita' => is_writable(TB_RAIZ),
        ];
    }

    public static function temAutomatica(): bool
    {
        return is_file(TB_RAIZ . '/' . self::ARQ_AUTO);
    }

    /**
     * Instalação automática da primeira visita: SQLite + admin e conteúdo que vieram no pacote.
     * Protegida por trava de arquivo para duas visitas simultâneas não instalarem duas vezes.
     */
    public static function automatica(): void
    {
        $trava = fopen(TB_RAIZ . '/.instalando', 'c');
        if (!$trava || !flock($trava, LOCK_EX)) {
            throw new \RuntimeException('Não consegui travar a instalação.');
        }
        try {
            if (Config::existe() || !self::temAutomatica()) {
                return; // outra visita já instalou
            }
            $dados = json_decode((string) file_get_contents(TB_RAIZ . '/' . self::ARQ_AUTO), true, 16, JSON_THROW_ON_ERROR);
            // Sem "db" é SQLite. O instalador de VPS põe aqui o MySQL ou MariaDB escolhido
            $db = is_array($dados['db'] ?? null) ? $dados['db'] : ['driver' => 'sqlite'];
            // zip e sodium só são usados nas atualizações: não impedem o site de subir
            $falhas = array_keys(array_filter(self::requisitos((string) $db['driver']), fn ($ok, $nome) => !$ok && !str_contains($nome, 'atualizações'), ARRAY_FILTER_USE_BOTH));
            if ($falhas) {
                throw new \RuntimeException('Requisitos faltando no servidor: ' . implode('; ', $falhas));
            }
            self::instalar(
                $db,
                (string) $dados['admin']['email'],
                (string) ($dados['admin']['nome'] ?? 'Admin'),
                null,
                (bool) ($dados['debug'] ?? false),
                (string) $dados['admin']['senha_hash'],
                isset($dados['convite']['hash']) ? ['primeiro_acesso' => ['hash' => (string) $dados['convite']['hash'], 'expira' => (string) ($dados['convite']['expira'] ?? '')]] : [],
            );
            $conteudo = TB_RAIZ . '/' . self::ARQ_CONTEUDO;
            if (is_file($conteudo)) {
                // Banco que já tinha conteúdo (reinstalação por cima) fica como está
                if (!(int) Db::em()->getConnection()->fetchOne('SELECT COUNT(*) FROM tb_itens')) {
                    Transferencia::importar(json_decode((string) file_get_contents($conteudo), true, 512, JSON_THROW_ON_ERROR));
                }
                @unlink($conteudo);
            }
            @unlink(TB_RAIZ . '/' . self::ARQ_AUTO);
            @unlink(TB_RAIZ . '/instalar.php');
        } finally {
            flock($trava, LOCK_UN);
            fclose($trava);
            @unlink(TB_RAIZ . '/.instalando');
        }
    }

    /**
     * @param array{driver?:string,host?:string,porta?:int,nome?:string,usuario?:string,senha?:string} $db
     * @param string|null $senhaHash  admin já com hash (instalação automática); senão usa $senha
     * @param array $extraConfig  chaves a mais no config.php (ex.: primeiro_acesso = convite do cliente)
     * @return list<string> o que foi feito
     */
    public static function instalar(array $db, string $email, string $nome, ?string $senha, bool $debug = false, ?string $senhaHash = null, array $extraConfig = []): array
    {
        if (Config::existe()) {
            throw new \RuntimeException('O TipoBox já está instalado (config.php existe).');
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new \InvalidArgumentException('E-mail do admin inválido.');
        }
        if ($senhaHash === null && mb_strlen((string) $senha) < 8) {
            throw new \InvalidArgumentException('A senha do admin precisa ter pelo menos 8 caracteres.');
        }
        $sqlite = ($db['driver'] ?? 'mysql') === 'sqlite';
        if ($sqlite) {
            $db = ['driver' => 'sqlite', 'arquivo' => 'dados/site.sqlite'];
            self::protegerPastaDados();
        } else {
            $db = [
                'driver' => 'mysql',
                'host' => (string) $db['host'],
                'porta' => (int) ($db['porta'] ?? 3306),
                'nome' => (string) $db['nome'],
                'usuario' => (string) $db['usuario'],
                'senha' => (string) $db['senha'],
            ];
        }
        // Reinstalação com o banco antigo ainda em dados/: reaproveita, e nunca apaga se algo falhar
        $jaTinhaBanco = $sqlite && is_file(Db::arquivoSqlite($db)) && filesize(Db::arquivoSqlite($db)) > 0;
        Db::conexao($db)->executeQuery('SELECT 1');
        $log = [$sqlite ? 'Banco SQLite criado (dados/site.sqlite).' : 'Conexão com o banco OK.'];

        $config = ['db' => $db, 'chave' => bin2hex(random_bytes(32)), 'debug' => $debug, 'instalado_em' => date(DATE_ATOM)] + $extraConfig;
        $php = "<?php\n// Gerado pelo instalador do TipoBox. Não publique este arquivo.\nreturn " . var_export($config, true) . ";\n";
        if (file_put_contents(Config::arquivo(), $php, LOCK_EX) === false) {
            throw new \RuntimeException('Não foi possível gravar o config.php.');
        }
        @chmod(Config::arquivo(), 0600);
        $log[] = 'config.php criado.';

        try {
            foreach (['cache', 'uploads'] as $p) {
                if (!is_dir(TB_RAIZ . '/' . $p)) {
                    mkdir(TB_RAIZ . '/' . $p, 0755, true);
                }
            }
            Uploads::protegerPasta();
            file_put_contents(TB_RAIZ . '/cache/.htaccess', "Require all denied\n");

            $aplicadas = (new Migrador(Db::em()))->migrar();
            $log[] = 'Migrations aplicadas: ' . (count($aplicadas) ?: 'nenhuma pendente') . '.';

            // O e-mail do suporte já existe no banco reaproveitado: vale a senha nova
            if ($velho = Db::em()->getRepository(Usuario::class)->findOneBy(['email' => mb_strtolower(trim($email))])) {
                Db::em()->remove($velho);
                Db::em()->flush();
            }
            $u = $senhaHash !== null ? Usuario::comHash($email, $nome, $senhaHash) : new Usuario($email, $nome, (string) $senha);
            $u->papel = Usuario::SUPORTE; // quem instala é a equipe; o cliente cria o acesso dele no /tb-admin
            Db::em()->persist($u);
            Db::em()->flush();
            $log[] = "Admin (suporte) {$u->email} criado.";
        } catch (\Throwable $e) {
            @unlink(Config::arquivo());
            if ($sqlite && !$jaTinhaBanco) {
                foreach (['', '-wal', '-shm'] as $s) {
                    @unlink(Db::arquivoSqlite($db) . $s);
                }
            }
            throw $e;
        }
        return $log;
    }

    /** dados/ guarda o banco SQLite: nunca pode ser servida pelo navegador. */
    private static function protegerPastaDados(): void
    {
        $d = TB_RAIZ . '/dados';
        if (!is_dir($d) && !mkdir($d, 0750, true)) {
            throw new \RuntimeException('Não consegui criar a pasta dados/.');
        }
        file_put_contents($d . '/.htaccess', "Require all denied\n");
        file_put_contents($d . '/index.html', '');
    }
}
