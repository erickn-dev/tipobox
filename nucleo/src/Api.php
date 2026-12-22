<?php
declare(strict_types=1);

namespace TipoBox;

use TipoBox\Entidade\Item;
use TipoBox\Entidade\Midia;

/** API do painel: /api/... (sempre JSON). */
final class Api
{
    public static function atender(string $caminho): never
    {
        try {
            Auth::iniciarSessao();
            $metodo = Http::metodo();
            $rota = substr($caminho, strlen('/api')) ?: '/';

            if (!in_array($metodo, ['GET', 'HEAD', 'OPTIONS'], true) && $rota !== '/login') {
                Auth::exigirCsrf();
            }

            $r = match (true) {
                $rota === '/sessao' && $metodo === 'GET' => self::sessao(),
                $rota === '/login' && $metodo === 'POST' => self::login(),
                $rota === '/logout' && $metodo === 'POST' => self::logout(),
                $rota === '/primeiro-acesso' && $metodo === 'POST' => self::primeiroAcesso(),
                $rota === '/site' && $metodo === 'GET' => self::site(),
                $rota === '/itens' && $metodo === 'GET' => self::listar(),
                $rota === '/itens' && $metodo === 'POST' => self::criar(),
                $rota === '/itens/ordem' && $metodo === 'PUT' => self::ordenar(),
                (bool) preg_match('#^/itens/(\d+)$#', $rota, $m) => self::item((int) $m[1], $metodo),
                $rota === '/usuarios' && $metodo === 'GET' => ['usuarios' => Usuarios::lista(Auth::exigir())],
                $rota === '/usuarios' && $metodo === 'POST' => self::usuario(null, $metodo),
                (bool) preg_match('#^/usuarios/(\d+)$#', $rota, $m) => self::usuario((int) $m[1], $metodo),
                $rota === '/configuracoes' => self::configuracoes($metodo),
                $rota === '/arquivo' && $metodo === 'GET' => self::arquivo(),
                (bool) preg_match('#^/arquivo/(\d+)/restaurar$#', $rota, $m) && $metodo === 'POST' => self::restaurar((int) $m[1]),
                (bool) preg_match('#^/arquivo/(\d+)$#', $rota, $m) && $metodo === 'DELETE' => self::apagarDeVez((int) $m[1]),
                $rota === '/midias' && $metodo === 'POST' => self::enviarMidia(),
                $rota === '/midias' && $metodo === 'GET' => self::listarMidias(),
                (bool) preg_match('#^/paginas/([a-z0-9_-]+)$#', $rota, $m) => self::pagina($m[1], $metodo),
                (bool) preg_match('#^/paginas/([a-z0-9_-]+)/previa$#', $rota, $m) && $metodo === 'POST' => self::previaPagina($m[1]),
                $rota === '/versao' && in_array($metodo, ['GET', 'POST'], true) => self::versao($metodo),
                $rota === '/atualizar' && $metodo === 'POST' => self::atualizar(),
                $rota === '/atualizar' && $metodo === 'GET' => self::progresso(),
                default => throw new ErroHttp(404, 'Rota da API não encontrada.'),
            };
            Http::json($r);
        } catch (ErroHttp $e) {
            Http::json(['erro' => $e->getMessage()] + $e->extra, $e->status);
        } catch (\Throwable $e) {
            error_log('[tipobox] ' . $e);
            Http::json(['erro' => Config::debug() ? $e->getMessage() : 'Erro interno.'], 500);
        }
    }

    private static function sessao(): array
    {
        $u = Auth::usuario();
        return [
            'logado' => (bool) $u,
            'usuario' => $u?->json(),
            'csrf' => Auth::csrf(),
            'versao' => TB_VERSAO,
            // Sem conta de cliente ainda: a tela de login mostra o botão "Primeiro acesso"
            'primeiro_acesso' => $u ? null : (Auth::primeiroAcessoAberto() ? ['pede_codigo' => Auth::primeiroAcessoPedeCodigo()] : null),
        ];
    }

    private static function primeiroAcesso(): array
    {
        $d = Http::corpo();
        $u = Auth::criarCliente((string) ($d['nome'] ?? ''), (string) ($d['email'] ?? ''), (string) ($d['senha'] ?? ''), (string) ($d['codigo'] ?? ''));
        return ['logado' => true, 'usuario' => $u->json(), 'csrf' => Auth::csrf(), 'versao' => TB_VERSAO, 'primeiro_acesso' => null];
    }

    private static function login(): array
    {
        $d = Http::corpo();
        $u = Auth::entrar((string) ($d['email'] ?? ''), (string) ($d['senha'] ?? ''));
        return ['logado' => true, 'usuario' => $u->json(), 'csrf' => Auth::csrf()];
    }

    private static function logout(): array
    {
        Auth::sair();
        return ['logado' => false, 'csrf' => Auth::csrf()];
    }

    private static function site(): array
    {
        Auth::exigir();
        $tipos = [];
        foreach (Site::tipos() as $id => $def) {
            $tipos[] = ['id' => $id] + $def;
        }
        return ['site' => ['nome' => Site::info('nome')] + Site::dados()['site'], 'tipos' => $tipos, 'paginas' => Pagina::lista(), 'versao' => TB_VERSAO];
    }

    private static function listar(): array
    {
        Auth::exigir();
        $tipo = (string) ($_GET['tipo'] ?? '');
        Conteudo::exigirTipo($tipo);
        return ['itens' => array_map(fn (Item $i) => $i->json(), Conteudo::itens($tipo, false))];
    }

    private static function ordenar(): array
    {
        Auth::exigir();
        $d = Http::corpo();
        Conteudo::ordenar((string) ($d['tipo'] ?? ''), is_array($d['ids'] ?? null) ? $d['ids'] : []);
        Cache::limpar();
        return ['ok' => true];
    }

    private static function criar(): array
    {
        Auth::exigir();
        $d = Http::corpo();
        $tipo = (string) ($d['tipo'] ?? '');
        Conteudo::exigirTipo($tipo);
        $item = new Item($tipo);
        $item->ordem = Conteudo::proximaOrdem($tipo);
        Conteudo::preencher($item, $d);
        Db::em()->persist($item);
        Db::em()->flush();
        Cache::limpar();
        return ['item' => $item->json()];
    }

    private static function item(int $id, string $metodo): array
    {
        Auth::exigir();
        $item = Db::em()->find(Item::class, $id);
        // Tipo com "_" é interno (página, arquivo): não passa por aqui
        if (!$item || str_starts_with($item->tipo, '_')) {
            throw new ErroHttp(404, 'Item não encontrado.');
        }
        switch ($metodo) {
            case 'GET':
                return ['item' => $item->json()];
            case 'PUT':
            case 'PATCH':
                Conteudo::preencher($item, Http::corpo());
                Db::em()->flush();
                Cache::limpar();
                return ['item' => $item->json()];
            case 'DELETE':
                Arquivo::guardarItem($item);
                Cache::limpar();
                return ['ok' => true];
        }
        throw new ErroHttp(405, 'Método não permitido.');
    }

    private static function usuario(?int $id, string $metodo): array
    {
        $eu = Auth::exigir();
        match (true) {
            $id === null => Usuarios::criar($eu, Http::corpo()),
            $metodo === 'PUT' => Usuarios::salvar($eu, $id, Http::corpo()),
            $metodo === 'DELETE' => Usuarios::remover($eu, $id),
            default => throw new ErroHttp(405, 'Método não permitido.'),
        };
        return ['usuarios' => Usuarios::lista($eu)];
    }

    private static function configuracoes(string $metodo): array
    {
        Auth::exigir();
        if ($metodo === 'PUT') {
            Configuracoes::salvar(Http::corpo());
        } elseif ($metodo !== 'GET') {
            throw new ErroHttp(405, 'Método não permitido.');
        }
        return Configuracoes::carregar();
    }

    private static function arquivo(): array
    {
        Auth::exigir();
        return ['arquivo' => Arquivo::lista()];
    }

    private static function restaurar(int $id): array
    {
        Auth::exigir();
        Arquivo::restaurar($id);
        return ['ok' => true];
    }

    private static function apagarDeVez(int $id): array
    {
        Auth::exigir();
        Arquivo::apagarDeVez($id);
        return ['ok' => true];
    }

    private static function enviarMidia(): array
    {
        Auth::exigir();
        $m = Uploads::receber($_FILES['arquivo'] ?? []);
        return ['midia' => $m->json()];
    }

    private static function listarMidias(): array
    {
        Auth::exigir();
        $lista = Db::em()->getRepository(Midia::class)->findBy([], ['id' => 'DESC'], 200);
        return ['midias' => array_map(fn (Midia $m) => $m->json(), $lista)];
    }

    /** Editor de blocos: ler e publicar uma página. */
    private static function pagina(string $id, string $metodo): array
    {
        Auth::exigir();
        if ($metodo === 'PUT') {
            Pagina::salvar($id, Http::corpo());
        } elseif ($metodo !== 'GET') {
            throw new ErroHttp(405, 'Método não permitido.');
        }
        return Pagina::carregar($id);
    }

    private static function previaPagina(string $id): array
    {
        Auth::exigir();
        return ['html' => Pagina::previa($id, Http::corpo())];
    }

    private static function versao(string $metodo): array
    {
        // Atualizar o TipoBox é com o suporte; o cliente não vê
        if (Auth::exigir()->papel !== Entidade\Usuario::SUPORTE) {
            return ['atual' => TB_VERSAO, 'ultima' => null, 'changelog' => null, 'disponivel' => false, 'erro' => null];
        }
        session_write_close(); // o GitHub pode demorar: não segura as outras telas do painel
        return ['atual' => TB_VERSAO] + ($metodo === 'POST'
            ? Atualizador::informar((string) (Http::corpo()['versao'] ?? ''))
            : Atualizador::ultimaVersao(isset($_GET['agora'])));
    }

    private static function progresso(): array
    {
        if (Auth::exigir()->papel !== Entidade\Usuario::SUPORTE) {
            throw new ErroHttp(403, 'Só o suporte atualiza o TipoBox.');
        }
        return ['progresso' => Atualizador::progresso()];
    }

    private static function atualizar(): array
    {
        if (Auth::exigir()->papel !== Entidade\Usuario::SUPORTE) {
            throw new ErroHttp(403, 'Só o suporte atualiza o TipoBox.');
        }
        session_write_close(); // demora: não segura as outras telas do painel
        // Vazio: o servidor baixa. Com formulário: o navegador já baixou e mandou
        if (!str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'multipart/')) {
            return Atualizador::aplicar();
        }
        if (($_FILES['zip']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            throw new ErroHttp(413, 'O arquivo da versão não chegou. O limite de envio desta hospedagem é ' . ini_get('upload_max_filesize') . '.');
        }
        return Atualizador::aplicar(['versao' => (string) ($_POST['versao'] ?? ''), 'zip' => (string) $_FILES['zip']['tmp_name']]);
    }
}
