<?php
declare(strict_types=1);

// Instalador do TipoBox. Some sozinho depois de instalar.
// Web: abra /instalar.php. Linha de comando (SSH):
//   php instalar.php --sqlite --email=... --nome=... --senha=... [--debug]
//   php instalar.php --db-host=localhost --db-nome=... --db-usuario=... --db-senha=... --email=... --nome=... --senha=... [--debug]

define('TB_RAIZ', __DIR__);
require __DIR__ . '/tipobox/bootstrap.php';

use TipoBox\Config;
use TipoBox\Instalador;

$cli = PHP_SAPI === 'cli';

if ($cli) {
    $o = getopt('', ['sqlite', 'db-host:', 'db-porta::', 'db-nome:', 'db-usuario:', 'db-senha:', 'email:', 'nome:', 'senha:', 'debug', 'manter']);
    try {
        $sqlite = isset($o['sqlite']);
        foreach ($sqlite ? ['email', 'senha'] : ['db-host', 'db-nome', 'db-usuario', 'db-senha', 'email', 'senha'] as $k) {
            if (!isset($o[$k])) {
                throw new InvalidArgumentException("Falta --{$k}.");
            }
        }
        $falhas = array_keys(array_filter(Instalador::requisitos($sqlite ? 'sqlite' : 'mysql'), fn ($ok) => !$ok));
        if ($falhas) {
            throw new RuntimeException('Requisitos faltando: ' . implode('; ', $falhas));
        }
        $log = Instalador::instalar(
            $sqlite ? ['driver' => 'sqlite'] : ['driver' => 'mysql', 'host' => $o['db-host'], 'porta' => (int) ($o['db-porta'] ?? 3306), 'nome' => $o['db-nome'], 'usuario' => $o['db-usuario'], 'senha' => $o['db-senha']],
            $o['email'],
            $o['nome'] ?? 'Admin',
            $o['senha'],
            isset($o['debug']),
        );
        echo implode(PHP_EOL, $log) . PHP_EOL;
        if (!isset($o['manter'])) {
            @unlink(__FILE__);
            echo 'instalar.php removido.' . PHP_EOL;
        }
        exit(0);
    } catch (Throwable $e) {
        fwrite(STDERR, 'Erro: ' . $e->getMessage() . PHP_EOL);
        exit(1);
    }
}

session_name('tipobox_instalar');
session_start();
$_SESSION['csrf'] ??= bin2hex(random_bytes(16));
$e = fn ($s) => htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
$banco = ($_POST['banco'] ?? 'sqlite') === 'mysql' ? 'mysql' : 'sqlite';
$reqs = Instalador::requisitos($banco);
$okReqs = !in_array(false, $reqs, true);
$erro = null;
$log = null;

if (Config::existe()) {
    $erro = 'O TipoBox já está instalado. Apague este arquivo do servidor.';
} elseif ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        if (!hash_equals($_SESSION['csrf'], (string) ($_POST['csrf'] ?? ''))) {
            throw new RuntimeException('Formulário expirado. Recarregue a página.');
        }
        if (!$okReqs) {
            throw new RuntimeException('Resolva os requisitos antes de instalar.');
        }
        if (($_POST['senha'] ?? '') !== ($_POST['senha2'] ?? '')) {
            throw new InvalidArgumentException('As senhas não conferem.');
        }
        $log = Instalador::instalar(
            $banco === 'sqlite' ? ['driver' => 'sqlite'] : ['driver' => 'mysql', 'host' => $_POST['db_host'] ?? 'localhost', 'porta' => (int) ($_POST['db_porta'] ?? 3306), 'nome' => $_POST['db_nome'] ?? '', 'usuario' => $_POST['db_usuario'] ?? '', 'senha' => $_POST['db_senha'] ?? ''],
            (string) ($_POST['email'] ?? ''),
            (string) ($_POST['nome'] ?? 'Admin'),
            (string) ($_POST['senha'] ?? ''),
        );
        @unlink(__FILE__);
        $log[] = file_exists(__FILE__) ? 'ATENÇÃO: apague o instalar.php do servidor.' : 'instalar.php removido.';
    } catch (Throwable $ex) {
        $erro = $ex->getMessage();
    }
}
$v = fn ($k, $p = '') => $e($_POST[$k] ?? $p);
?><!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Instalar TipoBox</title>
<style>
  body{font:15px/1.5 system-ui,sans-serif;background:#f6f6f4;color:#1c1c1a;margin:0;padding:40px 16px}
  main{max-width:520px;margin:auto;background:#fff;border:1px solid #e4e4e0;border-radius:10px;padding:28px}
  h1{font-size:20px;margin:0 0 4px} p.sub{color:#6b6b66;margin:0 0 20px}
  fieldset{border:0;padding:0;margin:0 0 18px} legend{font-weight:600;margin-bottom:8px}
  label{display:block;font-size:13px;color:#55554f;margin:10px 0 4px}
  input{width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid #d6d6d0;border-radius:6px;font:inherit}
  button{background:#1c1c1a;color:#fff;border:0;border-radius:6px;padding:10px 16px;font:inherit;cursor:pointer}
  .ok{color:#2f7a3d}.falha{color:#b3261e}.erro{background:#fdecea;color:#8c1d18;padding:10px 12px;border-radius:6px;margin-bottom:16px}
  ul{padding-left:18px} .linha{display:flex;gap:10px}.linha>div{flex:1}
  label.op{display:flex;gap:8px;align-items:center;font-size:14px;color:inherit}label.op input{width:auto}
  .mysql{display:none;margin-top:6px} form:has(input[value=mysql]:checked) .mysql{display:block}
</style>
</head>
<body><main>
<h1>Instalar TipoBox</h1>
<p class="sub">Versão <?= $e(TB_VERSAO) ?></p>
<?php if ($erro): ?><div class="erro"><?= $e($erro) ?></div><?php endif; ?>
<?php if ($log): ?>
  <ul><?php foreach ($log as $l): ?><li><?= $e($l) ?></li><?php endforeach; ?></ul>
  <p><a href="/tb-admin/">Entrar no painel →</a></p>
<?php elseif (!Config::existe()): ?>
  <fieldset><legend>Requisitos</legend><ul>
  <?php foreach ($reqs as $nome => $ok): ?><li class="<?= $ok ? 'ok' : 'falha' ?>"><?= $ok ? '✓' : '✗' ?> <?= $e($nome) ?></li><?php endforeach; ?>
  </ul></fieldset>
  <form method="post">
    <input type="hidden" name="csrf" value="<?= $e($_SESSION['csrf']) ?>">
    <fieldset><legend>Banco de dados</legend>
      <label class="op"><input type="radio" name="banco" value="sqlite" <?= $banco === 'sqlite' ? 'checked' : '' ?>> SQLite: nada a configurar (recomendado)</label>
      <label class="op"><input type="radio" name="banco" value="mysql" <?= $banco === 'mysql' ? 'checked' : '' ?>> MySQL (banco criado no hPanel)</label>
      <div class="mysql">
      <div class="linha"><div><label>Servidor</label><input name="db_host" value="<?= $v('db_host', 'localhost') ?>"></div>
      <div style="flex:0 0 90px"><label>Porta</label><input name="db_porta" value="<?= $v('db_porta', '3306') ?>"></div></div>
      <label>Nome do banco</label><input name="db_nome" value="<?= $v('db_nome') ?>">
      <label>Usuário</label><input name="db_usuario" value="<?= $v('db_usuario') ?>">
      <label>Senha</label><input name="db_senha" type="password">
      </div>
    </fieldset>
    <fieldset><legend>Primeiro admin</legend>
      <label>Nome</label><input name="nome" value="<?= $v('nome') ?>" required>
      <label>E-mail</label><input name="email" type="email" value="<?= $v('email') ?>" required>
      <label>Senha (mín. 8)</label><input name="senha" type="password" minlength="8" required>
      <label>Repita a senha</label><input name="senha2" type="password" minlength="8" required>
    </fieldset>
    <button <?= $okReqs ? '' : 'disabled' ?>>Instalar</button>
  </form>
<?php endif; ?>
</main></body></html>
