<?php
declare(strict_types=1);

/**
 * Executor da central do TipoBox (linha de comando).
 *
 *   bin/tipobox novo-site <slug> --nome="Nome do Site" [--porta=8080] [--modelo=saas|evento|portfolio]
 *   bin/tipobox servir <slug> [--porta=8080]
 *   bin/tipobox pacote <slug> --url=https://dominio.com.br
 *   bin/tipobox pacote <slug> --url=https://dominio.com.br --atualizacao   (site que já está no ar: só código)
 *   bin/tipobox sites
 *   bin/tipobox vps [<slug>] [--host=root@1.2.3.4] [--porta=22] [--dominio=site.com.br] [--zip=arquivo.zip]   (gera o zip, envia e instala numa VPS)
 *   bin/tipobox leiame   (manda só o README e as imagens de central/publico/)
 *   bin/tipobox lancar <x.y.z> --notas="O que mudou" [--ensaio]   (versão nova para todos os sites, via GitHub)
 *   bin/tipobox lancar-central <x.y.z> --notas="O que mudou" | --ensaio   (app da central para Windows e Linux, via GitHub Actions)
 *
 * Os sites ficam em central/clientes/<slug>/ (ignorado pelo git do TipoBox; cada um tem o próprio git).
 * Banco local: MariaDB do dev/docker-compose.yml (127.0.0.1:3310).
 */

const RAIZ = __DIR__ . '/../..';
const WINDOWS = PHP_OS_FAMILY === 'Windows';
$DADOS = getenv('TIPOBOX_CENTRAL_DADOS') ?: ((getenv('HOME') ?: getenv('USERPROFILE')) . '/.tipobox-central');
// O app do Windows guarda os sites e os zips em Documentos\TipoBox
define('CLIENTES', str_replace('\\', '/', getenv('TIPOBOX_CLIENTES') ?: realpath(RAIZ) . '/central/clientes'));
$DEV_DB = [
    'host' => getenv('TIPOBOX_DEV_DB_HOST') ?: '127.0.0.1',
    'porta' => (int) (getenv('TIPOBOX_DEV_DB_PORTA') ?: 3310),
    'usuario' => getenv('TIPOBOX_DEV_DB_USUARIO') ?: 'root',
    'senha' => getenv('TIPOBOX_DEV_DB_SENHA') ?: 'tipobox',
];

function sair(string $msg, int $codigo = 1): never
{
    fwrite($codigo ? STDERR : STDOUT, $msg . PHP_EOL);
    exit($codigo);
}

/** Avisa a central em que etapa está (nomes em central/src/lib/etapas.ts). No terminal não aparece nada. */
function etapa(string $id, ?int $pct = null): void
{
    if (getenv('TIPOBOX_ETAPAS')) {
        echo "@@{$id}" . ($pct === null ? '' : " {$pct}") . "\n";
    }
}

function info(string $msg): void
{
    echo "  • {$msg}" . PHP_EOL;
}

function opcoes(array $argv): array
{
    $o = ['_' => []];
    foreach ($argv as $a) {
        if (preg_match('/^--([a-z-]+)(?:=(.*))?$/s', $a, $m)) {
            $o[$m[1]] = $m[2] ?? true;
        } else {
            $o['_'][] = $a;
        }
    }
    return $o;
}

function validarSlug(?string $slug): string
{
    if (!$slug || !preg_match('/^[a-z0-9][a-z0-9-]{1,40}$/', $slug)) {
        sair('Informe um slug válido (minúsculas, números e hífen). Ex.: padaria-do-ze');
    }
    return $slug;
}

function copiarPasta(string $de, string $para, array $ignorar = []): void
{
    if (!is_dir($para)) {
        mkdir($para, 0755, true);
    }
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($de, FilesystemIterator::SKIP_DOTS | FilesystemIterator::UNIX_PATHS), RecursiveIteratorIterator::SELF_FIRST);
    foreach ($it as $arq) {
        $rel = substr($arq->getPathname(), strlen($de) + 1);
        foreach ($ignorar as $padrao) {
            if (fnmatch($padrao, $rel) || fnmatch($padrao, explode('/', $rel)[0])) {
                continue 2;
            }
        }
        $dest = $para . '/' . $rel;
        if ($arq->isDir()) {
            if (!is_dir($dest)) {
                mkdir($dest, 0755, true);
            }
        } else {
            copy($arq->getPathname(), $dest);
        }
    }
}

/** Compacta uma pasta direto da origem, sem cópia temporária (no Windows o antivírus deixa a cópia muito lenta). */
function zipPasta(ZipArchive $zip, string $de, string $prefixo, array $ignorar = []): void
{
    $zip->addEmptyDir($prefixo);
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($de, FilesystemIterator::SKIP_DOTS | FilesystemIterator::UNIX_PATHS), RecursiveIteratorIterator::SELF_FIRST);
    foreach ($it as $arq) {
        $rel = substr($arq->getPathname(), strlen($de) + 1);
        foreach ($ignorar as $padrao) {
            if (fnmatch($padrao, $rel) || fnmatch($padrao, explode('/', $rel)[0])) {
                continue 2;
            }
        }
        $arq->isDir() ? $zip->addEmptyDir("{$prefixo}/{$rel}") : $zip->addFile($arq->getPathname(), "{$prefixo}/{$rel}");
    }
}

function senhaAleatoria(): string
{
    return rtrim(strtr(base64_encode(random_bytes(12)), '+/', 'Ab'), '=');
}

function dirSite(string $slug): string
{
    return CLIENTES . '/' . $slug;
}

/** Liga uma pasta em outra: link no Linux; no Windows, junção, que não pede administrador. */
function ligarPasta(string $alvo, string $link): void
{
    if (!WINDOWS) {
        symlink($alvo, $link);
        return;
    }
    $alvo = realpath(dirname($link) . '/' . $alvo) ?: realpath($alvo);
    // Comando do próprio cmd: em lista, ele receberia o nome entre aspas e não acharia
    rodar('mklink /J "' . str_replace('/', '\\', $link) . '" "' . str_replace('/', '\\', (string) $alvo) . '"');
}

/** Se a criação parar no meio, tira a pasta incompleta: dá para tentar de novo com o mesmo nome. */
function criandoSite(string $dir): Closure
{
    $pronto = false;
    register_shutdown_function(function () use ($dir, &$pronto) {
        if (!$pronto && is_dir($dir)) {
            apagarPasta($dir);
        }
    });
    return function () use (&$pronto) {
        $pronto = true;
    };
}

/** Apaga uma pasta inteira. Link ou junção dentro dela sai sem tocar na pasta de verdade. */
function apagarPasta(string $dir): void
{
    foreach (array_diff(scandir($dir) ?: [], ['.', '..']) as $n) {
        $a = $dir . '/' . $n;
        // Em junção do Windows is_link() pode dizer não: o caminho real entrega
        $fora = is_dir($a) && str_replace('\\', '/', (string) realpath($a)) !== str_replace('\\', '/', realpath($dir) . '/' . $n);
        if (is_link($a) || $fora) {
            // Junção sai com rmdir (só ela, não a pasta de verdade)
            WINDOWS ? (@rmdir($a) || @unlink($a)) : unlink($a);
        } elseif (is_dir($a)) {
            apagarPasta($a);
        } else {
            WINDOWS && @chmod($a, 0666); // o git deixa arquivos só para leitura
            unlink($a);
        }
    }
    rmdir($dir) || sair("Não consegui apagar {$dir}. Algum programa está usando essa pasta.");
}

/** @param string|list<string> $cmd em lista, os argumentos vão como estão (sem passar pelo terminal) */
function rodar(string|array $cmd, ?string $cwd = null): string
{
    $p = proc_open($cmd, [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, $cwd);
    $out = stream_get_contents($pipes[1]) . stream_get_contents($pipes[2]);
    $code = proc_close($p);
    if ($code !== 0) {
        // Em lista, só o programa: os argumentos podem ter senha
        sair('Falhou: ' . (is_array($cmd) ? basename($cmd[0]) . ' ' . basename($cmd[1] ?? '') : $cmd) . "\n{$out}");
    }
    return $out;
}

/**
 * Commit no repositório público sem outra pasta de trabalho: monta tudo a partir daqui.
 * Com $codigo vai tudo o que é público; sem ele, só o que está em central/publico/ (README, licença, Actions e imagens).
 * Clientes, docs/ e o .mcp.json da central nunca vão.
 */
function enviarPublico(string $dados, string $raiz, string $repo, string $msg, ?string $tag, bool $codigo = true): void
{
    $bare = $dados . '/publico.git';
    $git = 'git --git-dir=' . escapeshellarg($bare);
    is_dir($bare) || rodar('git init -q --bare -b main ' . escapeshellarg($bare));
    $credencial = " -c credential.helper= -c credential.helper='!gh auth git-credential'";
    $url = "https://github.com/{$repo}.git";
    $pai = '';
    if (trim(rodar("{$git}{$credencial} ls-remote {$url} refs/heads/main")) !== '') {
        rodar("{$git}{$credencial} fetch -q {$url} main");
        $pai = trim(rodar("{$git} rev-parse FETCH_HEAD"));
    }
    $indice = $dados . '/publico.index';
    @unlink($indice);
    putenv('GIT_INDEX_FILE=' . $indice);
    if ($codigo) {
        rodar("{$git} --work-tree=" . escapeshellarg($raiz) . " add -- nucleo painel central modelos bin dev .gitignore ':(exclude)central/publico' ':(exclude)central/.mcp.json'", $raiz);
        $nomes = rodar("{$git} ls-files", $raiz);
        !preg_match('#^(docs/|central/(clientes/(?!README\.md$)|dados/|\.env$|\.mcp\.json)|.*\.key$)#m', $nomes) || sair('Tem arquivo particular na lista do que vai a público. Nada foi enviado.');
    } else {
        $pai !== '' || sair('Lance uma versão antes.');
        rodar("{$git} read-tree {$pai}");
    }
    $extra = $raiz . '/central/publico';
    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($extra, FilesystemIterator::SKIP_DOTS)) as $arq) {
        $blob = trim(rodar("{$git} hash-object -w " . escapeshellarg($arq->getPathname())));
        rodar("{$git} update-index --add --cacheinfo " . escapeshellarg("100644,{$blob}," . substr($arq->getPathname(), strlen($extra) + 1)));
    }
    $arvore = trim(rodar("{$git} write-tree"));
    putenv('GIT_INDEX_FILE');
    @unlink($indice);
    // E-mail "noreply" do GitHub: o seu não aparece no histórico público
    $quem = '-c user.name=erickn-dev -c user.email=erickn-dev@users.noreply.github.com';
    $commit = trim(rodar("git {$quem} --git-dir=" . escapeshellarg($bare) . " commit-tree {$arvore}" . ($pai ? " -p {$pai}" : '') . ' -m ' . escapeshellarg($msg)));
    rodar("{$git}{$credencial} push -q {$url} {$commit}:refs/heads/main" . ($tag ? " {$commit}:refs/tags/{$tag}" : ''));
}

/**
 * Deixa a última versão também no ramo "lancamento" (só estes arquivos, um commit só, trocado a cada versão).
 * O endereço raw desse ramo pode ser lido pelo navegador, o das Releases não.
 */
function espelhar(string $dados, string $repo, string $msg, array $arquivos): void
{
    $dir = '--git-dir=' . escapeshellarg($dados . '/publico.git');
    $linhas = '';
    foreach ($arquivos as $nome => $caminho) {
        $linhas .= '100644 blob ' . trim(rodar("git {$dir} hash-object -w " . escapeshellarg($caminho))) . "\t{$nome}\n";
    }
    $arvore = trim(rodar('printf %s ' . escapeshellarg($linhas) . " | git {$dir} mktree"));
    $quem = '-c user.name=erickn-dev -c user.email=erickn-dev@users.noreply.github.com';
    $commit = trim(rodar("git {$quem} {$dir} commit-tree {$arvore} -m " . escapeshellarg($msg)));
    rodar("git {$dir} -c credential.helper= -c credential.helper='!gh auth git-credential' push -q -f https://github.com/{$repo}.git {$commit}:refs/heads/lancamento");
}

/** Pergunta no terminal. Com $lista, mostra as opções numeradas e devolve a escolhida. */
function perguntar(string $texto, ?string $padrao = null, array $lista = []): string
{
    foreach ($lista as $i => $item) {
        echo '  ' . ($i + 1) . ') ' . $item . PHP_EOL;
    }
    while (true) {
        echo $texto . ($padrao !== null && $padrao !== '' ? " [{$padrao}]" : '') . ': ';
        $r = fgets(STDIN);
        $r !== false || sair('Terminal fechado.');
        $r = trim($r) !== '' ? trim($r) : $padrao;
        if ($lista) {
            $r = $lista[(int) $r - 1] ?? (in_array($r, $lista, true) ? $r : null);
        }
        if ($r !== null) {
            return $r;
        }
    }
}

/** Roda ligado ao seu terminal (senha do SSH, menus). */
function interativo(array $cmd, array $env = []): int
{
    $p = proc_open($cmd, [STDIN, STDOUT, STDERR], $pipes, null, $env ? $env + getenv() : null);
    return proc_close($p);
}

$o = opcoes(array_slice($argv, 1));
$cmd = array_shift($o['_']);

switch ($cmd) {
    case 'novo-site': {
        $slug = validarSlug($o['_'][0] ?? null);
        $nome = is_string($o['nome'] ?? null) ? $o['nome'] : ucwords(str_replace('-', ' ', $slug));
        $porta = (int) ($o['porta'] ?? 8080);
        $idModelo = (string) ($o['modelo'] ?? 'saas');
        preg_match('/^[a-z0-9-]+$/', $idModelo) || sair('Modelo inválido.');
        $modelo = realpath(RAIZ . '/modelos/' . $idModelo) ?: sair("Modelo não encontrado: modelos/{$idModelo}");
        $dir = dirSite($slug);
        if (file_exists($dir)) {
            sair("Já existe um site com esse nome: {$slug}");
        }
        echo "Criando o site {$nome} ({$dir})" . PHP_EOL;

        $criado = criandoSite($dir);
        // 1. Tema + tipos a partir do modelo
        etapa('modelo');
        copiarPasta(realpath(RAIZ . '/modelos/_base'), $dir, ['README.md']);
        copiarPasta($modelo, $dir, ['README.md', 'modelo.json']);
        $json = json_decode(file_get_contents($dir . '/tipobox.json'), true);
        $json['site']['nome'] = $nome;
        $json['site']['url'] = "http://localhost:{$porta}";
        file_put_contents($dir . '/tipobox.json', json_encode($json, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . PHP_EOL);
        info('tema/ e tipobox.json copiados do modelo');

        // 2. Arquivos da raiz e ligações com o núcleo e o painel (só em desenvolvimento)
        etapa('arquivos');
        $nucleo = realpath(RAIZ . '/nucleo');
        foreach (['index.php', '.htaccess', 'instalar.php'] as $a) {
            copy($nucleo . '/raiz/' . $a, $dir . '/' . $a);
        }
        ligarPasta(getenv('TIPOBOX_CLIENTES') ? $nucleo : '../../../nucleo', $dir . '/tipobox');
        ligarPasta(getenv('TIPOBOX_CLIENTES') ? realpath(RAIZ . '/painel/dist') : '../../../painel/dist', $dir . '/tb-admin');
        mkdir($dir . '/uploads', 0755);
        info('index.php, .htaccess e ligações tipobox/ → nucleo, tb-admin/ → painel/dist');

        // 3. README e git próprio do site (só tema e tipos são versionados)
        file_put_contents($dir . '/.gitignore', "# Só o tema e os tipos são deste repositório\n/*\n!/tema/\n!/tipobox.json\n!/.gitignore\n!/README.md\n");
        file_put_contents($dir . '/README.md', "# {$nome}\n\nSite TipoBox. Edite o visual em `tema/` e as partes editáveis em `tipobox.json`.\n\nRodar local: `bin/tipobox servir {$slug}` (na pasta do TipoBox) e abrir http://localhost:{$porta}\n");
        if (trim((string) @shell_exec('git --version 2>' . (WINDOWS ? 'NUL' : '/dev/null'))) !== '') {
            rodar(['git', 'init', '-q', '-b', 'main'], $dir);
            info('git iniciado (só tema/ e tipobox.json entram no repositório)');
        }

        // 4. Banco local e instalação: SQLite (igual à produção). Sem pdo_sqlite neste PHP, cai no MariaDB do Docker.
        etapa('banco');
        $email = "admin@{$slug}.local";
        $senha = senhaAleatoria();
        if (extension_loaded('pdo_sqlite')) {
            $argsBanco = ['--sqlite'];
        } else {
            info('PHP local sem pdo_sqlite: usando o MariaDB do Docker (instale php-sqlite3 para ficar igual à produção)');
            $banco = 'tb_' . str_replace('-', '_', $slug);
            $pdo = new PDO("mysql:host={$DEV_DB['host']};port={$DEV_DB['porta']};charset=utf8mb4", $DEV_DB['usuario'], $DEV_DB['senha']);
            $pdo->exec("CREATE DATABASE IF NOT EXISTS `{$banco}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
            info("banco local {$banco} criado");
            $argsBanco = ["--db-host={$DEV_DB['host']}", "--db-porta={$DEV_DB['porta']}", "--db-nome={$banco}", "--db-usuario={$DEV_DB['usuario']}", "--db-senha={$DEV_DB['senha']}"];
        }
        $saida = rodar([PHP_BINARY, 'instalar.php', ...$argsBanco, "--email={$email}", '--nome=Admin', "--senha={$senha}", '--debug'], $dir);
        foreach (array_filter(explode(PHP_EOL, trim($saida))) as $l) {
            info($l);
        }

        // Conteúdo de exemplo, para o site já nascer completo
        etapa('conteudo');
        if (is_file($dir . '/conteudo-inicial.json')) {
            $s = rodar([PHP_BINARY, $nucleo . '/bin/semear.php', $dir, $dir . '/conteudo-inicial.json'], $dir);
            info(trim($s));
        }

        // Conta automática de dev: e-mail em ~/.tipobox-central/config.json (fora do repo público)
        $cfgCentral = is_file($DADOS . '/config.json') ? json_decode(file_get_contents($DADOS . '/config.json'), true) : [];
        if (!empty($cfgCentral['dev_email'])) {
            $cfg = require $dir . '/config.php';
            $cfg['dev'] = ['auto_conta' => $cfgCentral['dev_email']];
            file_put_contents($dir . '/config.php', "<?php\n// Gerado pelo TipoBox. Não publique este arquivo.\nreturn " . var_export($cfg, true) . ";\n");
            info("primeiro login com {$cfgCentral['dev_email']} cria a conta (só em dev)");
        }

        $criado();
        echo PHP_EOL . "Pronto! Para editar:" . PHP_EOL;
        getenv('TIPOBOX_CLIENTES') || print("  bin/tipobox servir {$slug}" . ($porta !== 8080 ? " --porta={$porta}" : '') . PHP_EOL);
        echo "  Site:   http://localhost:{$porta}" . PHP_EOL;
        echo "  Painel: http://localhost:{$porta}/tb-admin  ({$email} / {$senha})" . PHP_EOL;
        echo "  Tema:   {$dir}/tema/" . PHP_EOL;
        break;
    }

    // Traz para cá um site a partir do zip de "Gerar zip" (de outro computador, por exemplo): tema, conteúdo e fotos.
    case 'importar': {
        $slug = validarSlug($o['_'][0] ?? null);
        $porta = (int) ($o['porta'] ?? 8080);
        $dir = dirSite($slug);
        file_exists($dir) && sair("Já existe um site com esse nome: {$slug}");
        $pasta = is_string($o['pasta'] ?? null) ? str_replace('\\', '/', $o['pasta']) : null; // cópia vinda do GitHub
        $zip = new ZipArchive();
        if ($pasta === null) {
            $zip->open((string) ($o['zip'] ?? '')) === true || sair('Não consegui abrir o zip.');
        } else {
            is_file($pasta . '/tipobox.json') && is_file($pasta . '/conteudo.json') || sair('Este repositório não tem um site do TipoBox completo.');
        }
        foreach ($pasta !== null ? [] : ['tipobox.json', 'conteudo.json', 'tema/rotas.php'] as $a) {
            $zip->locateName($a) !== false || sair('Este zip não é um pacote completo do TipoBox. Use o que sai em "Gerar zip", não o de atualização.');
        }
        // Só o que é do site: o núcleo, o painel e a conta de suporte do pacote ficam de fora
        $querido = [];
        for ($i = 0; $pasta === null && $i < $zip->numFiles; $i++) {
            $n = str_replace('\\', '/', (string) $zip->getNameIndex($i));
            if (!str_ends_with($n, '/') && preg_match('#^(tema/|uploads/|tipobox\.json$|conteudo\.json$)#', $n) && !preg_match('#(^|/)\.\.(/|$)|:#', $n)) {
                $querido[$i] = $n;
            }
        }
        $criado = criandoSite($dir);
        etapa('arquivos');
        mkdir($dir, 0755, true);
        foreach ($querido as $i => $n) {
            is_dir(dirname("{$dir}/{$n}")) || mkdir(dirname("{$dir}/{$n}"), 0755, true);
            file_put_contents("{$dir}/{$n}", $zip->getFromIndex($i));
        }
        $pasta === null && $zip->close();
        if ($pasta !== null) {
            foreach (['tipobox.json', 'conteudo.json'] as $a) {
                copy("{$pasta}/{$a}", "{$dir}/{$a}");
            }
            is_file($pasta . '/README.md') && copy($pasta . '/README.md', $dir . '/README.md');
            foreach (['tema', 'uploads'] as $a) {
                is_dir("{$pasta}/{$a}") && copiarPasta("{$pasta}/{$a}", "{$dir}/{$a}");
            }
        }
        is_dir($dir . '/uploads') || mkdir($dir . '/uploads', 0755);
        $json = json_decode(file_get_contents($dir . '/tipobox.json'), true);
        $json['site']['url'] = "http://localhost:{$porta}";
        file_put_contents($dir . '/tipobox.json', json_encode($json, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . PHP_EOL);
        $nucleo = realpath(RAIZ . '/nucleo');
        foreach (['index.php', '.htaccess', 'instalar.php'] as $a) {
            copy($nucleo . '/raiz/' . $a, $dir . '/' . $a);
        }
        ligarPasta($nucleo, $dir . '/tipobox');
        ligarPasta(realpath(RAIZ . '/painel/dist'), $dir . '/tb-admin');
        etapa('banco');
        $email = "admin@{$slug}.local";
        $senha = senhaAleatoria();
        foreach (array_filter(explode("\n", trim(rodar([PHP_BINARY, 'instalar.php', '--sqlite', "--email={$email}", '--nome=Admin', "--senha={$senha}", '--debug'], $dir)))) as $l) {
            info(trim($l));
        }
        etapa('conteudo');
        info(trim(rodar([PHP_BINARY, __DIR__ . '/importar-conteudo.php', $dir])));
        $criado();
        echo PHP_EOL . "Pronto! {$json['site']['nome']} importado." . PHP_EOL . "  Painel: http://localhost:{$porta}/tb-admin  ({$email} / {$senha})" . PHP_EOL;
        break;
    }

    case 'servir': {
        $slug = validarSlug($o['_'][0] ?? null);
        $dir = dirSite($slug);
        is_dir($dir) || sair("Site não encontrado: central/clientes/{$slug}");
        $porta = (int) ($o['porta'] ?? 8080);
        echo "Servindo central/clientes/{$slug} em http://localhost:{$porta} (Ctrl+C para parar)" . PHP_EOL;
        passthru(sprintf('%s -S localhost:%d -t %s %s', escapeshellarg(PHP_BINARY), $porta, escapeshellarg($dir), escapeshellarg(realpath(RAIZ . '/nucleo/raiz/dev-router.php'))), $code);
        exit($code);
    }

    case 'pacote': {
        $slug = validarSlug($o['_'][0] ?? null);
        $dir = dirSite($slug);
        is_dir($dir) || sair("Site não encontrado: central/clientes/{$slug}");
        $url = $o['url'] ?? sair('Informe --url=https://dominio-do-cliente');
        etapa('reunir');
        $painel = realpath(RAIZ . '/painel/dist');
        ($painel && is_file($painel . '/index.html')) || sair('Painel não compilado: rode o build em painel/.');
        $nucleo = realpath(RAIZ . '/nucleo');
        $versao = trim(file_get_contents($nucleo . '/VERSION'));
        // Atualização: sobe por cima do site no ar. Leva só código, nunca banco, imagens, senha ou config.php
        $atualizacao = !empty($o['atualizacao']);

        $tmp = sys_get_temp_dir() . '/tipobox-pacote-' . bin2hex(random_bytes(4));
        mkdir($tmp, 0755, true);
        foreach ($atualizacao ? ['index.php', '.htaccess'] : ['index.php', '.htaccess', 'instalar.php'] as $a) {
            copy($nucleo . '/raiz/' . $a, $tmp . '/' . $a);
        }
        $json = json_decode(file_get_contents($dir . '/tipobox.json'), true);
        $json['site']['url'] = rtrim($url, '/');
        file_put_contents($tmp . '/tipobox.json', json_encode($json, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . PHP_EOL);
        if (!$atualizacao) {
            // Conteúdo e imagens do site local vão junto (o instalador importa)
            $s = rodar([PHP_BINARY, $nucleo . '/bin/exportar.php', $dir, $tmp . '/conteudo.json'], $dir);
            info(trim($s));
        }

        // Instalação automática na primeira visita (SQLite): admin já definido aqui
        $adminEmail = $atualizacao ? null : ($o['admin-email'] ?? null);
        $adminSenha = null;
        if (is_string($adminEmail)) {
            filter_var($adminEmail, FILTER_VALIDATE_EMAIL) || sair('E-mail do admin inválido.');
            $adminSenha = getenv('TIPOBOX_ADMIN_SENHA') ?: senhaAleatoria();
            // Convite do cliente: com ele, o cliente cria o próprio acesso no /tb-admin (o admin acima é o suporte)
            $convite = getenv('TIPOBOX_CONVITE') ?: rtrim(strtr(base64_encode(random_bytes(18)), '+/', '-_'), '=');
            file_put_contents($tmp . '/instalacao.json', json_encode([
                'admin' => ['email' => $adminEmail, 'nome' => 'Suporte', 'senha_hash' => password_hash($adminSenha, PASSWORD_DEFAULT)],
                'convite' => ['hash' => hash('sha256', $convite), 'expira' => date(DATE_ATOM, strtotime('+60 days'))],
                'gerado_em' => date(DATE_ATOM),
            ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
        }

        $saidaDir = $DADOS . '/pacotes';
        if ($zips = getenv('TIPOBOX_ZIPS')) {
            // No app: uma pasta por site, só com o zip atual. Os anteriores vão para "antigos"
            $saidaDir = str_replace('\\', '/', $zips) . '/' . $slug;
            is_dir($saidaDir . '/antigos') || mkdir($saidaDir . '/antigos', 0700, true);
            foreach (glob($saidaDir . "/{$slug}-" . ($atualizacao ? 'atualizacao' : 'tipobox') . '-*.zip') ?: [] as $velho) {
                rename($velho, $saidaDir . '/antigos/' . basename($velho));
            }
        }
        if (!is_dir($saidaDir)) {
            mkdir($saidaDir, 0700, true);
        }
        etapa('compactar', 0);
        $zipArq = "{$saidaDir}/{$slug}-" . ($atualizacao ? 'atualizacao' : 'tipobox') . "-v{$versao}-" . date('Ymd-His') . '.zip';
        $zip = new ZipArchive();
        $zip->open($zipArq, ZipArchive::CREATE) === true || sair('Não foi possível criar o zip.');
        $tmp = str_replace('\\', '/', $tmp);
        $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($tmp, FilesystemIterator::SKIP_DOTS | FilesystemIterator::UNIX_PATHS), RecursiveIteratorIterator::SELF_FIRST);
        foreach ($it as $arq) {
            $rel = substr($arq->getPathname(), strlen($tmp) + 1);
            $arq->isDir() ? $zip->addEmptyDir($rel) : $zip->addFile($arq->getPathname(), $rel);
        }
        // Sempre com vendor/: há extrator que troca a pasta inteira em vez de juntar, e sem ela o site cai
        zipPasta($zip, $nucleo, 'tipobox', ['raiz', 'composer.lock', '*.md', '.git*']);
        zipPasta($zip, $painel, 'tb-admin');
        zipPasta($zip, $dir . '/tema', 'tema');
        if (!$atualizacao) {
            is_dir($dir . '/uploads') ? zipPasta($zip, $dir . '/uploads', 'uploads') : $zip->addEmptyDir('uploads');
        }
        if ($atualizacao) {
            // Por último no zip: quando este arquivo chega, os outros já chegaram (ver Atualizador::concluir)
            $zip->addFromString('tipobox/ATUALIZACAO', date(DATE_ATOM) . ' ' . bin2hex(random_bytes(4)));
        }
        // A compactação acontece no close()
        if (method_exists($zip, 'registerProgressCallback')) {
            $zip->registerProgressCallback(0.02, fn (float $r) => etapa('compactar', (int) round($r * 100)));
        }
        $zip->close();
        apagarPasta($tmp);
        echo "Pacote gerado: {$zipArq}" . PHP_EOL;
        if ($atualizacao) {
            echo 'Suba na pasta do site e extraia por cima, substituindo tudo. Conteúdo, fotos e senhas do site no ar não mudam.' . PHP_EOL;
        } elseif ($adminSenha !== null) {
            isset($o['vps']) || print("Suba no Gerenciador de Arquivos do hPanel, extraia em public_html/ e abra {$url}: ele se instala sozinho na primeira visita." . PHP_EOL);
            echo "Suporte: {$adminEmail} / " . (getenv('TIPOBOX_ADMIN_SENHA') ? '(senha definida pela central)' : $adminSenha) . PHP_EOL;
            echo "Primeiro acesso do cliente (mande este link, vale 60 dias): " . rtrim($url, '/') . "/tb-admin/primeiro-acesso?c={$convite}" . PHP_EOL;
        } else {
            echo "Suba no Gerenciador de Arquivos do hPanel, extraia em public_html/ e abra {$url}/instalar.php" . PHP_EOL;
        }
        break;
    }

    case 'apagar-site': {
        // Apaga só a cópia LOCAL: pasta clientes/<slug> e banco local tb_<slug>. Produção não é tocada.
        $slug = validarSlug($o['_'][0] ?? null);
        ($o['confirmar'] ?? null) === $slug || sair("Confirme com --confirmar={$slug}");
        $dir = dirSite($slug);
        $clientes = realpath(CLIENTES);
        is_dir($dir) || sair("Site não encontrado: central/clientes/{$slug}");
        dirname(realpath($dir)) === $clientes || sair('Caminho fora de clientes/, abortado.');
        $cfgSite = is_file($dir . '/config.php') ? (require $dir . '/config.php') : [];
        if (($cfgSite['db']['driver'] ?? 'mysql') === 'mysql' && isset($cfgSite['db']['nome'])) {
            if (!in_array($DEV_DB['host'], ['127.0.0.1', 'localhost'], true) || !in_array($cfgSite['db']['host'] ?? '', ['127.0.0.1', 'localhost'], true)) {
                sair('O banco deste site não é local; não apago banco remoto.');
            }
            $banco = 'tb_' . str_replace('-', '_', $slug);
            $pdo = new PDO("mysql:host={$DEV_DB['host']};port={$DEV_DB['porta']};charset=utf8mb4", $DEV_DB['usuario'], $DEV_DB['senha']);
            $pdo->exec("DROP DATABASE IF EXISTS `{$banco}`");
            info("banco local {$banco} apagado");
        } else {
            info('banco SQLite vai junto com a pasta');
        }
        apagarPasta(realpath($dir));
        info("pasta {$slug} apagada");
        break;
    }

    case 'modelos': {
        foreach (glob(realpath(RAIZ) . '/modelos/*/modelo.json') ?: [] as $j) {
            $d = json_decode(file_get_contents($j), true);
            printf("%-12s %s%s", basename(dirname($j)), $d['nome'] ?? '', PHP_EOL);
        }
        break;
    }

    // Publica painel + núcleo no repositório público e cria a Release que os sites instalam pelo /tb-admin.
    // --ensaio: gera e assina os arquivos, sem mandar nada para o GitHub.
    case 'lancar': {
        $v = (string) ($o['_'][0] ?? '');
        preg_match('/^\d+\.\d+\.\d+$/', $v) || sair('Informe a versão. Ex.: bin/tipobox lancar 0.1.2 --notas="O que mudou"');
        $notas = trim(is_string($o['notas'] ?? null) ? $o['notas'] : '');
        $notas !== '' || sair('Informe --notas="O que mudou": aparece no painel dos sites.');
        $raiz = realpath(RAIZ);
        $nucleo = $raiz . '/nucleo';
        $repo = 'erickn-dev/tipobox';
        $sk = base64_decode(trim((string) @file_get_contents($DADOS . '/assinatura.key')), true);
        $sk && strlen($sk) === SODIUM_CRYPTO_SIGN_SECRETKEYBYTES || sair("Falta a chave de assinatura em {$DADOS}/assinatura.key.");
        $pub = base64_encode(sodium_crypto_sign_publickey_from_secretkey($sk));
        str_contains(file_get_contents($nucleo . '/src/Atualizador.php'), "'{$pub}'") || sair('A chave de assinatura não é a que está no Atualizador.php: os sites recusariam esta versão.');
        $envia = empty($o['ensaio']);
        if ($envia && trim((string) shell_exec('gh release view v' . $v . ' --repo ' . $repo . ' --json tagName 2>/dev/null')) !== '') {
            sair("A versão {$v} já foi lançada. Use um número maior.");
        }

        file_put_contents($nucleo . '/VERSION', $v . PHP_EOL);
        info('Compilando o painel...');
        rodar('npm run build', $raiz . '/painel');

        $tmp = sys_get_temp_dir() . '/tipobox-lancar-' . bin2hex(random_bytes(4));
        copiarPasta($nucleo, $tmp . '/tipobox', ['raiz', 'composer.lock', '*.md', '.git*', 'ATUALIZACAO']);
        copiarPasta($raiz . '/painel/dist', $tmp . '/tb-admin', ['.htaccess']);
        $saidaDir = "{$DADOS}/lancamentos/{$v}";
        is_dir($saidaDir) || mkdir($saidaDir, 0700, true);
        $zipArq = "{$saidaDir}/tipobox-{$v}.zip";
        @unlink($zipArq);
        $zip = new ZipArchive();
        $zip->open($zipArq, ZipArchive::CREATE) === true || sair('Não foi possível criar o zip.');
        foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($tmp, FilesystemIterator::SKIP_DOTS)) as $arq) {
            $zip->addFile($arq->getPathname(), substr($arq->getPathname(), strlen($tmp) + 1));
        }
        $zip->addFromString('tipobox/ATUALIZACAO', "versão {$v}"); // por último (ver Atualizador::concluir)
        $zip->close();
        rodar('rm -rf ' . escapeshellarg($tmp));

        require_once $nucleo . '/src/Atualizador.php';
        $d = ['versao' => $v, 'php' => '8.2.0', 'sha256' => hash_file('sha256', $zipArq), 'tamanho' => filesize($zipArq), 'notas' => $notas];
        $d['assinatura'] = base64_encode(sodium_crypto_sign_detached(TipoBox\Atualizador::textoAssinado($d), $sk));
        file_put_contents("{$saidaDir}/versao.json", json_encode($d, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . PHP_EOL);
        info('Zip assinado: ' . $zipArq . ' (' . round($d['tamanho'] / 1048576, 1) . ' MB)');
        if (!$envia) {
            info('Ensaio: nada foi enviado.');
            break;
        }

        $msg = "TipoBox {$v}\n\n{$notas}" . (is_string($o['rodape'] ?? null) ? "\n\n" . $o['rodape'] : '');
        enviarPublico($DADOS, $raiz, $repo, $msg, "v{$v}");
        info('Código enviado para ' . $repo);
        rodar("gh release create v{$v} --repo {$repo} --verify-tag --latest --title " . escapeshellarg("TipoBox {$v}") . ' --notes ' . escapeshellarg($notas)
            . ' ' . escapeshellarg($zipArq) . ' ' . escapeshellarg("{$saidaDir}/versao.json"));
        espelhar($DADOS, $repo, "TipoBox {$v}", ["tipobox-{$v}.zip" => $zipArq, 'versao.json' => "{$saidaDir}/versao.json"]);
        info('Cópia para as hospedagens que não alcançam o GitHub: ramo "lancamento"');
        echo "Versão {$v} no ar: https://github.com/{$repo}/releases/tag/v{$v}" . PHP_EOL;
        echo 'No /tb-admin de cada site, entre como suporte: o botão "Atualizar" aparece em até 1 hora, ou na hora pelo ícone de procurar no pé do menu.' . PHP_EOL;
        break;
    }

    // Versão da central: o GitHub Actions gera e publica o app (central/publico/.github/workflows/central.yml)
    case 'lancar-central': {
        $v = (string) ($o['_'][0] ?? '');
        $raiz = realpath(RAIZ);
        $repo = 'erickn-dev/tipobox';
        $rodape = is_string($o['rodape'] ?? null) ? "\n\n" . $o['rodape'] : '';
        if (!empty($o['ensaio'])) {
            enviarPublico($DADOS, $raiz, $repo, 'Central: código atualizado' . $rodape, null);
            rodar("gh workflow run central.yml --repo {$repo}");
            echo "Código enviado. O GitHub está gerando os arquivos, sem publicar versão: https://github.com/{$repo}/actions" . PHP_EOL;
            break;
        }
        preg_match('/^\d+\.\d+\.\d+$/', $v) || sair('Informe a versão. Ex.: bin/tipobox lancar-central 0.2.0 --notas="O que mudou"');
        $notas = trim(is_string($o['notas'] ?? null) ? $o['notas'] : '');
        $notas !== '' || sair('Informe --notas="O que mudou".');
        trim(rodar("git ls-remote https://github.com/{$repo}.git refs/tags/central-v{$v}")) === '' || sair("A central {$v} já foi lançada. Use um número maior.");
        $pacote = $raiz . '/central/package.json';
        file_put_contents($pacote, preg_replace('/("version": ")[^"]+/', '${1}' . $v, file_get_contents($pacote), 1));
        enviarPublico($DADOS, $raiz, $repo, "Central {$v}\n\n{$notas}{$rodape}", "central-v{$v}");
        echo "Central {$v} enviada. Em uns 10 minutos o GitHub publica o app: https://github.com/{$repo}/actions" . PHP_EOL;
        break;
    }

    case 'vps': {
        stream_isatty(STDIN) || sair('Rode num terminal: este comando faz perguntas.');
        $zipArq = is_string($o['zip'] ?? null) ? (realpath($o['zip']) ?: sair('Zip não encontrado: ' . $o['zip'])) : null;
        $slug = $o['_'][0] ?? null;
        if (!$zipArq && !$slug) {
            $sites = array_map(fn ($j) => basename(dirname($j)), glob(realpath(RAIZ) . '/central/clientes/*/tipobox.json') ?: []);
            $slug = $sites ? perguntar('Qual site', null, $sites) : sair('Nenhum site em central/clientes/.');
        }
        $host = is_string($o['host'] ?? null) ? $o['host'] : perguntar('Acesso à VPS (ex.: root@123.45.67.89)');
        str_contains($host, '@') || $host = 'root@' . $host;
        preg_match('/^[a-z_][a-z0-9_.-]*@[a-z0-9][a-z0-9.:-]*$/i', $host) || sair("Acesso inválido: {$host}");
        $porta = (string) (int) ($o['porta'] ?? 22);
        $dominio = is_string($o['dominio'] ?? null) ? $o['dominio'] : perguntar('Domínio do site (vazio para testar pelo IP)', '');
        $dominio = preg_replace('#^https?://|^www\.|/.*$#i', '', strtolower($dominio));
        $dominio === '' || preg_match('/^([a-z0-9-]+\.)+[a-z0-9-]{2,}$/', $dominio) || sair("Domínio inválido: {$dominio}");
        if (!$zipArq) {
            $slug = validarSlug($slug);
            $email = is_string($o['admin-email'] ?? null) ? $o['admin-email'] : perguntar('E-mail da sua conta de suporte no painel');
            echo PHP_EOL . 'Gerando o pacote com o conteúdo que está neste computador...' . PHP_EOL;
            $antes = microtime(true);
            interativo([PHP_BINARY, __FILE__, 'pacote', $slug, '--url=https://' . ($dominio ?: explode('@', $host)[1]), '--admin-email=' . $email, '--vps']) === 0 || exit(1);
            $lista = array_filter(glob("{$DADOS}/pacotes/{$slug}-tipobox-*.zip") ?: [], fn ($f) => filemtime($f) >= (int) $antes);
            $zipArq = end($lista) ?: sair('O pacote não foi gerado.');
            echo PHP_EOL . 'Anote agora a senha de suporte e o acesso do cliente mostrados acima: eles não aparecem de novo.' . PHP_EOL;
        }

        // Uma conexão só para os três passos: a senha da VPS é pedida uma vez
        $cano = sys_get_temp_dir() . '/tb-ssh-' . bin2hex(random_bytes(4));
        $ops = ['-o', 'ControlMaster=auto', '-o', 'ControlPath=' . $cano, '-o', 'ControlPersist=120'];
        $ssh = array_merge(['ssh', '-p', $porta], $ops);
        $pasta = 'tipobox-envio-' . bin2hex(random_bytes(4));
        echo PHP_EOL . "Conectando em {$host}..." . PHP_EOL;
        interativo([...$ssh, $host, "umask 077 && mkdir {$pasta}"]) === 0 || sair('Não consegui entrar na VPS. Confira o endereço, a porta e a senha ou chave.');
        $script = realpath(__DIR__ . '/../vps/instalar-vps.sh');
        if (interativo(['scp', '-P', $porta, ...$ops, $zipArq, $script, "{$host}:{$pasta}/"]) !== 0) {
            interativo([...$ssh, $host, "rm -rf {$pasta}"]);
            sair('O envio do zip falhou.');
        }
        $cmd = "bash {$pasta}/instalar-vps.sh --zip=" . escapeshellarg($pasta . '/' . basename($zipArq)) . ' --dominio=' . escapeshellarg($dominio);
        $code = interativo([...$ssh, '-t', $host, "trap 'rm -rf {$pasta}' EXIT; trap 'exit 1' HUP INT TERM; " . 'if [ "$(id -u)" = 0 ]; then ' . $cmd . '; else sudo ' . $cmd . '; fi']);
        rodar('ssh -O exit -o ControlPath=' . escapeshellarg($cano) . ' ' . escapeshellarg($host) . ' 2>&1 || true');
        exit($code);
    }

    // Só o README e as imagens de central/publico/, sem lançar versão
    case 'leiame': {
        enviarPublico($DADOS, realpath(RAIZ), 'erickn-dev/tipobox', 'README' . (is_string($o['rodape'] ?? null) ? "\n\n" . $o['rodape'] : ''), null, false);
        echo 'README atualizado: https://github.com/erickn-dev/tipobox' . PHP_EOL;
        break;
    }

    case 'sites': {
        foreach (glob(CLIENTES . '/*/tipobox.json') ?: [] as $j) {
            $d = json_decode(file_get_contents($j), true);
            printf("%-24s %s%s", basename(dirname($j)), $d['site']['nome'] ?? '', PHP_EOL);
        }
        break;
    }

    default:
        echo "Uso: bin/tipobox <novo-site|servir|pacote|vps|lancar|lancar-central|leiame|apagar-site|sites> ...\n";
        exit($cmd ? 1 : 0);
}
