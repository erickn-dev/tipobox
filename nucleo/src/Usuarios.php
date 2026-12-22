<?php
declare(strict_types=1);

namespace TipoBox;

use TipoBox\Entidade\Usuario;

/**
 * Quem tem acesso ao painel. Todos veem a lista. O suporte mexe em qualquer conta;
 * o cliente só nas de cliente (nunca na de quem fez o site).
 */
final class Usuarios
{
    public static function lista(Usuario $eu): array
    {
        $todos = Db::em()->getRepository(Usuario::class)->findBy([], ['nome' => 'ASC']);
        return array_map(fn (Usuario $u) => $u->json() + [
            'criado_em' => $u->criadoEm->format(DATE_ATOM),
            'ultimo_login' => $u->ultimoLogin?->format(DATE_ATOM),
            'pode_editar' => self::podeMexer($eu, $u),
            'pode_remover' => self::podeMexer($eu, $u) && $u->id !== $eu->id,
        ], $todos);
    }

    public static function criar(Usuario $eu, array $d): void
    {
        $papel = ($d['papel'] ?? '') === Usuario::SUPORTE ? Usuario::SUPORTE : Usuario::CLIENTE;
        if ($papel === Usuario::SUPORTE && $eu->papel !== Usuario::SUPORTE) {
            throw new ErroHttp(403, 'Só o suporte cria outra conta de suporte.');
        }
        [$nome, $email, $senha] = self::validar($d, null);
        $u = new Usuario($email, $nome, $senha);
        $u->papel = $papel;
        Db::em()->persist($u);
        Db::em()->flush();
    }

    public static function salvar(Usuario $eu, int $id, array $d): void
    {
        $u = self::alvo($eu, $id);
        [$nome, $email, $senha] = self::validar($d, $u);
        // Na própria conta, trocar o login pede a senha atual: painel esquecido aberto não vira conta roubada
        if ($u->id === $eu->id && ($senha !== '' || $email !== $u->email) && !$u->confere((string) ($d['senha_atual'] ?? ''))) {
            throw new ErroHttp(422, 'Confira os campos.', ['erros' => ['senha_atual' => 'Senha atual incorreta.']]);
        }
        $u->nome = $nome;
        $u->email = $email;
        if ($senha !== '') {
            $u->definirSenha($senha); // derruba as sessões abertas desta conta (ver Auth::usuario)
        }
        Db::em()->flush();
        if ($u->id === $eu->id) {
            Auth::lembrar($u);
        }
    }

    public static function remover(Usuario $eu, int $id): void
    {
        $u = self::alvo($eu, $id);
        if ($u->id === $eu->id) {
            throw new ErroHttp(409, 'Você não pode remover o próprio acesso.');
        }
        // Sem nenhum cliente, o "Primeiro acesso" reabriria e o link antigo voltaria a valer
        if ($u->papel === Usuario::CLIENTE && Db::em()->getRepository(Usuario::class)->count(['papel' => Usuario::CLIENTE]) <= 1) {
            throw new ErroHttp(409, 'Este é o único acesso de cliente. Crie o novo antes de remover este.');
        }
        Db::em()->remove($u);
        Db::em()->flush();
    }

    private static function podeMexer(Usuario $eu, Usuario $u): bool
    {
        return $eu->papel === Usuario::SUPORTE || $u->papel === Usuario::CLIENTE;
    }

    private static function alvo(Usuario $eu, int $id): Usuario
    {
        $u = Db::em()->find(Usuario::class, $id) ?? throw new ErroHttp(404, 'Usuário não encontrado.');
        if (!self::podeMexer($eu, $u)) {
            throw new ErroHttp(403, 'Só o suporte mexe nesta conta.');
        }
        return $u;
    }

    /** @return array{string,string,string} nome, e-mail e senha ('' = manter a atual, só ao editar) */
    private static function validar(array $d, ?Usuario $atual): array
    {
        $nome = mb_substr(trim((string) ($d['nome'] ?? '')), 0, 120);
        $email = mb_strtolower(trim((string) ($d['email'] ?? '')));
        $senha = (string) ($d['senha'] ?? '');
        $erros = [];
        if (mb_strlen($nome) < 2) {
            $erros['nome'] = 'Informe o nome.';
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) {
            $erros['email'] = 'E-mail inválido.';
        } elseif (($outro = Db::em()->getRepository(Usuario::class)->findOneBy(['email' => $email])) && $outro->id !== $atual?->id) {
            $erros['email'] = 'Este e-mail já tem acesso.';
        }
        if ((!$atual || $senha !== '') && mb_strlen($senha) < 8) {
            $erros['senha'] = 'A senha precisa ter pelo menos 8 caracteres.';
        }
        if ($erros) {
            throw new ErroHttp(422, 'Confira os campos.', ['erros' => $erros]);
        }
        return [$nome, $email, $senha];
    }
}
