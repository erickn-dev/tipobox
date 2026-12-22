<?php
declare(strict_types=1);

namespace TipoBox;

/**
 * Atualização pelo próprio painel, a partir das Releases públicas do TipoBox no GitHub.
 * Cada versão tem um versao.json assinado (Ed25519) e um zip só com tipobox/ e tb-admin/.
 * Tema, conteúdo, fotos, config.php e .htaccess do site nunca são tocados.
 */
final class Atualizador
{
    private const PROGRESSO = '/cache/.progresso.json';
    public const REPO = 'erickn-dev/tipobox';
    /** Confere que a versão saiu de quem faz o TipoBox. A chave que assina fica só na central. */
    private const CHAVE_PUBLICA = 'grLug9AtAKdijCqAmnlxtBsB564O5OPLP+BK216CABg=';
    private const MAX_ZIP = 40 * 1024 * 1024;
    private const PASTAS = ['tipobox/', 'tb-admin/'];
    /**
     * Depois que arquivos novos sobem por cima (pacote de atualização), a primeira visita termina o serviço:
     * aplica as migrations e joga fora os caches da versão antiga. Sem ATUALIZACAO no núcleo, não faz nada.
     */
    public static function concluir(): void
    {
        $selo = @file_get_contents(TB_NUCLEO . '/ATUALIZACAO');
        $marca = TB_RAIZ . '/cache/atualizacao.txt';
        if ($selo === false || $selo === @file_get_contents($marca)) {
            return;
        }
        $trava = fopen(TB_RAIZ . '/cache/.atualizando', 'c');
        if (!$trava || !flock($trava, LOCK_EX)) {
            return;
        }
        try {
            if ($selo === @file_get_contents($marca)) {
                return; // outra visita já fez
            }
            // O PHP pode seguir usando por um tempo a versão antiga de alguns arquivos
            if (function_exists('opcache_reset')) {
                @opcache_reset();
            }
            foreach (['doctrine', 'proxies'] as $p) {
                self::esvaziar(TB_RAIZ . '/cache/' . $p);
            }
            (new Migrador(Db::em()))->migrar();
            Cache::limpar();
            @unlink(TB_RAIZ . '/cache/ultima-versao.json');
            file_put_contents($marca, $selo);
        } catch (\Throwable $e) {
            error_log('[tipobox] atualização não concluída, tento de novo na próxima visita: ' . $e);
        } finally {
            flock($trava, LOCK_UN);
            fclose($trava);
        }
    }

    private static function esvaziar(string $dir): void
    {
        foreach (is_dir($dir) ? array_diff(scandir($dir) ?: [], ['.', '..']) : [] as $n) {
            $a = $dir . '/' . $n;
            if (is_dir($a) && !is_link($a)) {
                self::esvaziar($a);
                @rmdir($a);
            } else {
                @unlink($a);
            }
        }
    }

    /** @return array{ultima: ?string, changelog: ?string, disponivel: bool, erro: ?string} */
    public static function ultimaVersao(bool $agora = false): array
    {
        $cacheArq = TB_RAIZ . '/cache/ultima-versao.json';
        if (!$agora && is_file($cacheArq) && filemtime($cacheArq) > time() - 3600) {
            $r = json_decode((string) file_get_contents($cacheArq), true);
            if (is_array($r) && array_key_exists('erro', $r)) {
                return $r;
            }
        }
        try {
            $v = self::lerVersao();
            $r = ['ultima' => $v['versao'], 'changelog' => $v['notas'], 'disponivel' => version_compare($v['versao'], TB_VERSAO, '>'), 'erro' => null];
        } catch (\Throwable $e) {
            $r = ['ultima' => null, 'changelog' => null, 'disponivel' => false, 'erro' => $e->getMessage()];
        }
        @file_put_contents($cacheArq, json_encode($r));
        return $r;
    }

    /**
     * Baixa a última versão, confere tudo e só então troca os arquivos que mudaram.
     * Se a troca falhar no meio, volta ao que era. @return array{versao:string,trocados:int}
     */
    public static function aplicar(): array
    {
        if (is_link(TB_RAIZ . '/tipobox') || is_link(TB_RAIZ . '/tb-admin') || realpath(TB_NUCLEO) !== realpath(TB_RAIZ . '/tipobox')) {
            throw new ErroHttp(409, 'Este é um site de desenvolvimento: ele já usa o código da pasta do projeto.');
        }
        foreach (['ZipArchive', 'SodiumException'] as $classe) {
            if (!class_exists($classe)) {
                throw new ErroHttp(409, 'A hospedagem não tem a extensão ' . ($classe === 'ZipArchive' ? 'zip' : 'sodium') . ' do PHP, necessária para atualizar.');
            }
        }
        @set_time_limit(300);
        ignore_user_abort(true);
        $trava = fopen(TB_RAIZ . '/cache/.atualizando', 'c');
        if (!$trava || !flock($trava, LOCK_EX | LOCK_NB)) {
            throw new ErroHttp(409, 'Já tem uma atualização em andamento. Espere um minuto e recarregue.');
        }
        $dir = TB_RAIZ . '/cache/atualizar';
        try {
            self::anotar(2, 'Procurando a versão');
            $v = self::lerVersao();
            if (!version_compare($v['versao'], TB_VERSAO, '>')) {
                throw new ErroHttp(409, 'O site já está na última versão.');
            }
            if (version_compare(PHP_VERSION, $v['php'], '<')) {
                throw new ErroHttp(409, "Esta versão precisa do PHP {$v['php']} ou mais novo. O seu é " . PHP_VERSION . '.');
            }
            self::esvaziar($dir);
            if (!is_dir($dir) && !mkdir($dir, 0755, true)) {
                throw new \RuntimeException('Não consegui criar a pasta temporária.');
            }
            $zipArq = $dir . '/versao.zip';
            self::baixar(self::base() . "/download/v{$v['versao']}/tipobox-{$v['versao']}.zip", self::MAX_ZIP, $zipArq,
                fn (int $bytes) => self::anotar(5 + (int) (50 * min(1, $bytes / max(1, $v['tamanho']))), 'Baixando'));
            if (filesize($zipArq) !== $v['tamanho'] || !hash_equals($v['sha256'], (string) hash_file('sha256', $zipArq))) {
                throw new \RuntimeException('O arquivo baixado chegou incompleto ou diferente do original.');
            }
            $novos = self::separar($zipArq, $dir . '/novo');
            self::anotar(80, 'Guardando uma cópia do conteúdo');
            self::copiarBanco();
            self::anotar(85, 'Trocando os arquivos');
            self::trocar($novos, $dir);
            self::anotar(95, 'Concluindo');
            @unlink(TB_RAIZ . '/cache/ultima-versao.json');
            if (function_exists('opcache_reset')) {
                @opcache_reset();
            }
            // Migrations e caches: a próxima visita termina, já com o código novo (concluir)
            return ['versao' => $v['versao'], 'trocados' => count($novos)];
        } catch (ErroHttp $e) {
            throw $e;
        } catch (\Throwable $e) {
            error_log('[tipobox] atualização: ' . $e);
            throw new ErroHttp(409, 'Não atualizei, o site continua como estava. ' . $e->getMessage());
        } finally {
            self::esvaziar($dir);
            @rmdir($dir);
            @unlink(TB_RAIZ . self::PROGRESSO);
            flock($trava, LOCK_UN);
            fclose($trava);
        }
    }

    /** Quanto já foi, para a barra do painel. @return array{pct:int,etapa:string}|null */
    public static function progresso(): ?array
    {
        $p = json_decode((string) @file_get_contents(TB_RAIZ . self::PROGRESSO), true);
        return is_array($p) ? $p : null;
    }

    private static function anotar(int $pct, string $etapa): void
    {
        static $antes = null;
        if ($antes !== [$pct, $etapa]) {
            $antes = [$pct, $etapa];
            @file_put_contents(TB_RAIZ . self::PROGRESSO, json_encode(['pct' => $pct, 'etapa' => $etapa]), LOCK_EX);
        }
    }

    private static function base(): string
    {
        // Outro endereço só serve para teste: sem a assinatura certa nada é instalado
        return rtrim((string) Config::get('atualizacoes', 'https://github.com/' . self::REPO . '/releases'), '/');
    }

    /** Lê e confere o versao.json da última Release. @return array{versao:string,php:string,sha256:string,tamanho:int,notas:string} */
    private static function lerVersao(): array
    {
        $j = json_decode(self::baixar(self::base() . '/latest/download/versao.json', 256 * 1024), true);
        if (!is_array($j)) {
            throw new \RuntimeException('Não entendi a resposta do GitHub.');
        }
        $v = [
            'versao' => (string) ($j['versao'] ?? ''), 'php' => (string) ($j['php'] ?? ''), 'sha256' => (string) ($j['sha256'] ?? ''),
            'tamanho' => (int) ($j['tamanho'] ?? 0), 'notas' => (string) ($j['notas'] ?? ''),
        ];
        $assinatura = base64_decode((string) ($j['assinatura'] ?? ''), true);
        if (!function_exists('sodium_crypto_sign_verify_detached')) {
            throw new \RuntimeException('A hospedagem não tem a extensão sodium do PHP.');
        }
        if (!preg_match('/^\d+\.\d+\.\d+$/', $v['versao']) || !is_string($assinatura) || strlen($assinatura) !== SODIUM_CRYPTO_SIGN_BYTES
            || !sodium_crypto_sign_verify_detached($assinatura, self::textoAssinado($v), (string) base64_decode(self::CHAVE_PUBLICA))) {
            throw new \RuntimeException('A assinatura da versão não confere.');
        }
        return $v;
    }

    /** A central assina exatamente este texto. */
    public static function textoAssinado(array $v): string
    {
        return implode("\n", ['tipobox', $v['versao'], $v['php'], $v['sha256'], $v['tamanho'], hash('sha256', $v['notas'])]);
    }

    /** Devolve o conteúdo ou, com $destino, grava em arquivo. */
    private static function baixar(string $url, int $max, ?string $destino = null, ?\Closure $aviso = null): string
    {
        $saida = fopen($destino ?? 'php://temp', 'w+b');
        if (!$saida) {
            throw new \RuntimeException('Não consegui gravar o arquivo baixado.');
        }
        $total = 0;
        $guardar = function (string $parte) use ($saida, $max, $aviso, &$total): bool {
            $total += strlen($parte);
            $aviso && $aviso($total);
            return $total <= $max && fwrite($saida, $parte) === strlen($parte);
        };
        $falha = 'Esta hospedagem não conseguiu baixar do GitHub';
        if (function_exists('curl_init')) {
            $c = curl_init($url);
            curl_setopt_array($c, [
                CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 5, CURLOPT_CONNECTTIMEOUT => 8, CURLOPT_TIMEOUT => $destino ? 180 : 12,
                CURLOPT_USERAGENT => 'TipoBox', CURLOPT_FAILONERROR => true,
                CURLOPT_WRITEFUNCTION => fn ($_, string $parte): int => $guardar($parte) ? strlen($parte) : 0,
            ]);
            if (curl_exec($c) === false) {
                throw new \RuntimeException($falha . ': ' . curl_error($c) . '.');
            }
        } else {
            $f = @fopen($url, 'rb', false, stream_context_create(['http' => ['timeout' => 12, 'user_agent' => 'TipoBox']]));
            if (!$f) {
                throw new \RuntimeException($falha . '.');
            }
            while (!feof($f)) {
                if (!$guardar((string) fread($f, 65536))) {
                    throw new \RuntimeException('Download interrompido.');
                }
            }
            fclose($f);
        }
        rewind($saida);
        $r = $destino ? '' : (string) stream_get_contents($saida);
        fclose($saida);
        return $r;
    }

    /**
     * Extrai para $novo só o que é diferente do que está no site, conferindo cada arquivo.
     * @return list<string> caminhos, na ordem do zip (o ATUALIZACAO por último)
     */
    private static function separar(string $zipArq, string $novo): array
    {
        $z = new \ZipArchive();
        if ($z->open($zipArq) !== true) {
            throw new \RuntimeException('Não consegui abrir o arquivo baixado.');
        }
        $lista = [];
        for ($i = 0; $i < $z->numFiles; $i++) {
            self::anotar(55 + (int) (25 * $i / $z->numFiles), 'Conferindo os arquivos');
            $s = $z->statIndex($i);
            $nome = $s['name'];
            if (str_ends_with($nome, '/')) {
                continue;
            }
            $dentro = array_filter(self::PASTAS, fn ($p) => str_starts_with($nome, $p));
            if (!$dentro || str_contains($nome, '..') || str_contains($nome, '\\')) {
                throw new \RuntimeException('Arquivo inesperado na versão: ' . $nome);
            }
            $crc = sprintf('%08x', $s['crc'] & 0xffffffff);
            $atual = TB_RAIZ . '/' . $nome;
            if (is_file($atual) && filesize($atual) === $s['size'] && hash_file('crc32b', $atual) === $crc) {
                continue;
            }
            $dados = $z->getFromIndex($i);
            $dest = $novo . '/' . $nome;
            if (!is_dir(dirname($dest)) && !mkdir(dirname($dest), 0755, true)) {
                throw new \RuntimeException('Não consegui criar as pastas temporárias.');
            }
            if ($dados === false || file_put_contents($dest, $dados) !== strlen($dados) || hash_file('crc32b', $dest) !== $crc) {
                throw new \RuntimeException('Não consegui extrair ' . $nome . '. Confira o espaço em disco.');
            }
            $lista[] = $nome;
        }
        $z->close();
        return $lista;
    }

    /** Põe os arquivos novos no lugar. Qualquer falha devolve os antigos. */
    private static function trocar(array $nomes, string $dir): void
    {
        $feitos = [];
        try {
            foreach ($nomes as $n) {
                $alvo = TB_RAIZ . '/' . $n;
                $antigo = $dir . '/antigo/' . $n;
                foreach ([dirname($alvo), dirname($antigo)] as $d) {
                    if (!is_dir($d) && !mkdir($d, 0755, true)) {
                        throw new \RuntimeException('Sem permissão para criar ' . $n . '.');
                    }
                }
                $existia = is_file($alvo);
                if ($existia && !copy($alvo, $antigo)) {
                    throw new \RuntimeException('Não consegui guardar a cópia de ' . $n . '.');
                }
                if (!@rename($dir . '/novo/' . $n, $alvo)) {
                    throw new \RuntimeException('Sem permissão para gravar ' . $n . '.');
                }
                $feitos[] = [$n, $existia];
            }
        } catch (\Throwable $e) {
            foreach (array_reverse($feitos) as [$n, $existia]) {
                $existia ? rename($dir . '/antigo/' . $n, TB_RAIZ . '/' . $n) : unlink(TB_RAIZ . '/' . $n);
            }
            throw $e;
        }
    }

    /** Cópia do banco antes de mexer (só SQLite; fica a última, em dados/). */
    private static function copiarBanco(): void
    {
        if ((Config::get('db')['driver'] ?? 'mysql') !== 'sqlite') {
            return;
        }
        $copia = TB_RAIZ . '/dados/antes-da-atualizacao.sqlite';
        @unlink($copia);
        Db::em()->getConnection()->executeStatement('VACUUM INTO ' . Db::em()->getConnection()->quote($copia));
    }
}
