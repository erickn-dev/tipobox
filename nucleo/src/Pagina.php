<?php
declare(strict_types=1);

namespace TipoBox;

use TipoBox\Entidade\Item;

/**
 * Páginas montadas com blocos. O tema diz quais blocos existem em tema/blocos.php;
 * a ordem e os textos ficam no banco, numa linha de tb_itens com o tipo reservado "_pagina"
 * (não aparece em /itens, no sitemap nem no rss, e vai junto na exportação).
 */
final class Pagina
{
    private const TIPO = '_pagina';
    private const MAX_BLOCOS = 80;

    private static ?array $tema = null;
    /** Rascunho em exibição na prévia: ['pagina' => id, 'blocos' => Bloco[], 'itens' => [tipo => Item[]]] */
    private static ?array $previa = null;

    /** @return array{paginas:array<string,array>, blocos:array<string,array>} */
    private static function tema(): array
    {
        if (self::$tema !== null) {
            return self::$tema;
        }
        $arq = Tema::dir() . '/blocos.php';
        if (!is_file($arq)) {
            return self::$tema = ['paginas' => [], 'blocos' => []];
        }
        if (is_file(Tema::dir() . '/funcoes-base.php')) {
            require_once Tema::dir() . '/funcoes-base.php';
        }
        $t = require $arq;
        foreach ($t['blocos'] as &$def) {
            $def += ['nome' => '', 'icone' => 'layout', 'descricao' => '', 'unico' => false, 'campos' => [], 'conteudo' => [], 'ancora' => null];
            $def['campos'] = Site::campos($def['campos']);
            // Só o conteúdo de tipos que este site tem
            $def['conteudo'] = array_filter($def['conteudo'], fn ($tipo) => Site::tipo((string) $tipo) !== null, ARRAY_FILTER_USE_KEY);
        }
        unset($def);
        return self::$tema = $t;
    }

    /** @return list<array{id:string,nome:string,rota:string}> */
    public static function lista(): array
    {
        $l = [];
        foreach (self::tema()['paginas'] as $id => $p) {
            $l[] = ['id' => $id, 'nome' => $p['nome'], 'rota' => $p['rota']];
        }
        return $l;
    }

    private static function def(string $pagina): array
    {
        return self::tema()['paginas'][$pagina] ?? throw new ErroHttp(404, 'Página não encontrada.');
    }

    private static function linha(string $pagina): ?Item
    {
        return Db::em()->getRepository(Item::class)->findOneBy(['tipo' => self::TIPO, 'slug' => $pagina]);
    }

    /** Blocos na ordem do site (os ocultos também). @return list<Bloco> */
    public static function blocos(string $pagina): array
    {
        if (self::$previa && self::$previa['pagina'] === $pagina) {
            return self::$previa['blocos'];
        }
        $defs = self::tema()['blocos'];
        $saida = [];
        foreach (self::salvos($pagina) as $b) {
            // Bloco que saiu do tema é ignorado, sem quebrar a página
            if (isset($defs[$b['tipo']])) {
                $saida[] = new Bloco((string) $b['id'], $b['tipo'], $defs[$b['tipo']], $b['campos'] ?? [], !empty($b['oculto']));
            }
        }
        return $saida;
    }

    /** A lista como está no banco, ou a do tema se ninguém publicou ainda. @return list<array> */
    private static function salvos(string $pagina): array
    {
        $linha = self::linha($pagina);
        return $linha
            ? ($linha->campos['blocos'] ?? [])
            : array_map(fn (string $t) => ['id' => $t, 'tipo' => $t], self::def($pagina)['blocos']);
    }

    public static function defBloco(string $tipo): ?array
    {
        return self::tema()['blocos'][$tipo] ?? null;
    }

    /** Seções arquivadas que ainda existem no tema, prontas para o editor. */
    private static function arquivadas(string $pagina): array
    {
        $r = [];
        foreach (Arquivo::secoes($pagina) as $s) {
            $b = $s['bloco'];
            if ($def = self::defBloco($b['tipo'])) {
                $r[] = ['posicao' => $s['posicao'], 'bloco' => (new Bloco((string) $b['id'], $b['tipo'], $def, $b['campos'] ?? [], !empty($b['oculto'])))->json()];
            }
        }
        return $r;
    }

    /** Põe de volta uma seção arquivada, na posição em que estava. */
    public static function devolver(string $pagina, array $b, int $posicao): void
    {
        $nome = self::def($pagina)['nome'];
        $def = self::defBloco($b['tipo']) ?? throw new ErroHttp(409, 'Esta seção não existe mais no tema do site.');
        $blocos = self::blocos($pagina);
        if (count($blocos) >= self::MAX_BLOCOS) {
            throw new ErroHttp(409, 'A página já tem seções demais.');
        }
        if ($def['unico'] && array_filter($blocos, fn (Bloco $x) => $x->tipo === $b['tipo'])) {
            throw new ErroHttp(409, 'A seção "' . $def['nome'] . '" já está na página, e só pode aparecer uma vez.');
        }
        array_splice($blocos, $posicao, 0, [new Bloco((string) $b['id'], $b['tipo'], $def, $b['campos'] ?? [], !empty($b['oculto']))]);
        self::gravar($pagina, $nome, $blocos);
        Cache::limpar();
    }

    /** Desenha os blocos visíveis. Na prévia, cada um vai marcado com o id para o editor achar. */
    public static function render(string $pagina): string
    {
        $html = '';
        foreach (self::blocos($pagina) as $b) {
            if ($b->oculto) {
                continue;
            }
            $h = (string) Tema::render('secoes/' . $b->tipo . '.php', ['bloco' => $b]);
            if (self::$previa) {
                if (trim($h) === '') {
                    $h = '<section class="container" style="padding:48px 0"><p style="border:1px dashed currentColor;border-radius:12px;padding:32px;text-align:center;opacity:.6">'
                        . htmlspecialchars($b->def['nome'], ENT_QUOTES) . ': ainda sem conteúdo, não aparece no site</p></section>';
                }
                $h = '<div data-tb-bloco="' . htmlspecialchars($b->id, ENT_QUOTES) . '" style="display:contents">' . $h . '</div>';
            }
            $html .= $h;
        }
        return $html;
    }

    /** Âncoras (#planos) dos blocos do tema: true se o bloco está visível na página. @return array<string,bool> */
    public static function ancoras(string $pagina): array
    {
        if (!isset(self::tema()['paginas'][$pagina])) {
            return [];
        }
        $a = [];
        foreach (self::tema()['blocos'] as $def) {
            if ($def['ancora']) {
                $a[$def['ancora']] = false;
            }
        }
        foreach (self::blocos($pagina) as $b) {
            if ($b->def['ancora'] && !$b->oculto) {
                $a[$b->def['ancora']] = true;
            }
        }
        return $a;
    }

    /** Itens do rascunho de um tipo (só na prévia), ou null. @return list<Item>|null */
    public static function itensPrevia(string $tipo): ?array
    {
        return self::$previa['itens'][$tipo] ?? null;
    }

    /** Tudo o que o editor precisa. */
    public static function carregar(string $pagina): array
    {
        $def = self::def($pagina);
        $catalogo = [];
        $unicos = $listas = [];
        foreach (self::tema()['blocos'] as $tipo => $b) {
            $conteudo = [];
            foreach ($b['conteudo'] as $t => $campos) {
                $unico = !empty(Site::tipo((string) $t)['unico']);
                $conteudo[] = ['tipo' => $t, 'unico' => $unico, 'campos' => is_array($campos) ? $campos : null];
                if ($unico) {
                    $i = self::itemUnico((string) $t);
                    $unicos[$t] = ['titulo' => $i->titulo ?? (string) Site::info('nome'), 'campos' => (object) ($i->campos ?? [])];
                } else {
                    $listas[$t] ??= array_map(fn (Item $i) => ['id' => $i->id, 'titulo' => $i->titulo, 'publicado' => $i->publicado], Conteudo::itens((string) $t, false));
                }
            }
            $catalogo[] = ['tipo' => $tipo, 'nome' => $b['nome'], 'icone' => $b['icone'], 'descricao' => $b['descricao'],
                'unico' => (bool) $b['unico'], 'campos' => $b['campos'], 'conteudo' => $conteudo];
        }
        return [
            'pagina' => ['id' => $pagina, 'nome' => $def['nome'], 'rota' => $def['rota']],
            'versao' => self::versao($pagina),
            'catalogo' => $catalogo,
            'blocos' => array_map(fn (Bloco $b) => $b->json(), self::blocos($pagina)),
            'unicos' => (object) $unicos,
            'listas' => (object) $listas,
            'arquivadas' => self::arquivadas($pagina),
        ];
    }

    /** O item de um tipo único (ex.: "Topo do site"), se já foi cadastrado. */
    private static function itemUnico(string $tipo): ?Item
    {
        return Db::em()->getRepository(Item::class)->findOneBy(['tipo' => $tipo], ['ordem' => 'ASC', 'id' => 'ASC']);
    }

    /** Muda sempre que alguém salva a página ou um item único dela. */
    private static function versao(string $pagina): string
    {
        $dados = [self::linha($pagina)?->campos];
        foreach (self::tema()['blocos'] as $b) {
            foreach (array_keys($b['conteudo']) as $t) {
                if (!empty(Site::tipo((string) $t)['unico'])) {
                    $i = self::itemUnico((string) $t);
                    $dados[$t] = $i ? [$i->titulo, $i->campos] : null;
                }
            }
        }
        return sha1((string) json_encode($dados));
    }

    /** HTML da página com o rascunho, sem gravar nada. Os scripts saem: o editor cuida dos cliques. */
    public static function previa(string $pagina, array $dados): string
    {
        $def = self::def($pagina);
        $itens = [];
        foreach (self::lerUnicos($dados) as $tipo => $d) {
            $i = new Item($tipo);
            $i->titulo = (string) ($d['titulo'] ?? '');
            $i->slug = Conteudo::slugify($i->titulo);
            $i->campos = self::campos(Site::tipo($tipo)['campos'] ?? [], $d['campos'] ?? []);
            $i->publicado = true;
            $itens[$tipo] = [$i];
        }
        foreach (self::lerOrdens($dados) as $tipo => $ids) {
            $pos = array_flip($ids);
            $l = Conteudo::itens($tipo);
            usort($l, fn (Item $a, Item $b) => ($pos[$a->id] ?? PHP_INT_MAX) <=> ($pos[$b->id] ?? PHP_INT_MAX));
            $itens[$tipo] = $l;
        }
        self::$previa = ['pagina' => $pagina, 'blocos' => self::lerBlocos($dados['blocos'] ?? []), 'itens' => $itens];
        $_SERVER['REQUEST_URI'] = $def['rota'];
        $rotas = require Tema::dir() . '/rotas.php';
        $html = (string) Tema::render($rotas[$def['rota']] ?? throw new ErroHttp(500, 'A rota da página não existe em tema/rotas.php.'));
        self::$previa = null;
        return (string) preg_replace('#<script\b[^>]*>.*?</script>#is', '', $html);
    }

    /** Publica: ordem e textos dos blocos + itens únicos mexidos, tudo ou nada. */
    public static function salvar(string $pagina, array $dados): void
    {
        $def = self::def($pagina);
        if (isset($dados['versao']) && !hash_equals(self::versao($pagina), (string) $dados['versao'])) {
            throw new ErroHttp(409, 'A página foi alterada em outro lugar depois que você abriu o editor.');
        }
        $erros = [];
        $blocos = self::lerBlocos($dados['blocos'] ?? null, $erros);
        $em = Db::em();
        $em->getConnection()->beginTransaction();
        try {
            foreach (self::lerUnicos($dados) as $tipo => $d) {
                $item = self::itemUnico($tipo);
                try {
                    Conteudo::preencher($item ??= new Item($tipo), ['titulo' => $d['titulo'] ?? '', 'campos' => $d['campos'] ?? [], 'publicado' => true]);
                    $em->persist($item);
                } catch (ErroHttp $e) {
                    foreach ($e->extra['erros'] ?? ['titulo' => $e->getMessage()] as $campo => $msg) {
                        $erros["unicos.$tipo." . preg_replace('/^campos\./', '', $campo)] = $msg;
                    }
                }
            }
            if ($erros) {
                throw new ErroHttp(422, 'Confira os campos marcados.', ['erros' => $erros]);
            }
            foreach (self::lerOrdens($dados) as $tipo => $ids) {
                Conteudo::ordenar($tipo, $ids);
            }
            self::gravar($pagina, $def['nome'], $blocos);
            $em->getConnection()->commit();
        } catch (\Throwable $e) {
            $em->getConnection()->rollBack();
            throw $e;
        }
        $em->clear(); // relê do banco: a versão calculada depois tem que bater com a da próxima leitura
        Cache::limpar();
    }

    /** Só a ordem e o que fica oculto (usado pela central). @param list<array{id:string,oculto?:bool}> $ordem */
    public static function reordenar(string $pagina, array $ordem): void
    {
        $def = self::def($pagina);
        $atuais = [];
        foreach (self::blocos($pagina) as $b) {
            $atuais[$b->id] = $b;
        }
        $novos = [];
        foreach ($ordem as $o) {
            $b = $atuais[$o['id'] ?? ''] ?? throw new ErroHttp(409, 'As seções mudaram. Recarregue a página.');
            unset($atuais[$b->id]);
            $b->oculto = (bool) ($o['oculto'] ?? false);
            $novos[] = $b;
        }
        if ($atuais) {
            throw new ErroHttp(409, 'As seções mudaram. Recarregue a página.');
        }
        self::gravar($pagina, $def['nome'], $novos);
        Cache::limpar();
    }

    /** @param list<Bloco> $blocos */
    private static function gravar(string $pagina, string $nome, array $blocos): void
    {
        Arquivo::sincronizarSecoes($pagina, self::salvos($pagina), array_map(fn (Bloco $b) => $b->id, $blocos));
        $linha = self::linha($pagina);
        if (!$linha) {
            $linha = new Item(self::TIPO);
            $linha->slug = $pagina;
            $linha->publicado = true;
            $linha->publicadoEm = new \DateTimeImmutable();
            Db::em()->persist($linha);
        }
        $linha->titulo = $nome;
        $linha->campos = ['blocos' => array_map(
            fn (Bloco $b) => ['id' => $b->id, 'tipo' => $b->tipo, 'oculto' => $b->oculto, 'campos' => $b->campos],
            $blocos,
        )];
        $linha->atualizadoEm = new \DateTimeImmutable();
        Db::em()->flush();
    }

    /**
     * Lê os blocos enviados. Sem $erros (prévia), campo inválido vira vazio; com $erros (publicar), é anotado.
     * @return list<Bloco>
     */
    private static function lerBlocos(mixed $lista, ?array &$erros = null): array
    {
        if (!is_array($lista) || count($lista) > self::MAX_BLOCOS) {
            throw new ErroHttp(422, 'Lista de blocos inválida.');
        }
        $defs = self::tema()['blocos'];
        $ids = $tipos = $saida = [];
        foreach ($lista as $b) {
            $id = (string) ($b['id'] ?? '');
            $def = $defs[$b['tipo'] ?? ''] ?? throw new ErroHttp(422, 'Este bloco não existe mais no tema. Recarregue o editor.');
            if (!preg_match('/^[a-z0-9_-]{1,60}$/', $id) || isset($ids[$id])) {
                throw new ErroHttp(422, 'Bloco com id inválido.');
            }
            if ($def['unico'] && isset($tipos[$b['tipo']])) {
                throw new ErroHttp(422, 'O bloco "' . $def['nome'] . '" só pode aparecer uma vez.');
            }
            $ids[$id] = $tipos[$b['tipo']] = true;
            $e = [];
            $campos = self::campos($def['campos'], $b['campos'] ?? [], $e);
            foreach ($e as $campo => $msg) {
                if ($erros !== null) {
                    $erros["blocos.$id.$campo"] = $msg;
                }
            }
            $saida[] = new Bloco($id, $b['tipo'], $def, $campos, !empty($b['oculto']));
        }
        return $saida;
    }

    /** @return array<string,mixed> só os campos conhecidos, já validados */
    private static function campos(array $defs, mixed $valores, array &$erros = []): array
    {
        $saida = [];
        foreach ($defs as $c) {
            if (!is_array($valores) || !array_key_exists($c['nome'], $valores)) {
                continue;
            }
            try {
                $saida[$c['nome']] = Conteudo::normalizar($c, $valores[$c['nome']]);
            } catch (\InvalidArgumentException $e) {
                $saida[$c['nome']] = null;
                $erros[$c['nome']] = $e->getMessage();
            }
        }
        return $saida;
    }

    /** @return array<string,list<int>> listas arrastadas no editor: [tipo => ids na ordem nova] */
    private static function lerOrdens(array $dados): array
    {
        $r = [];
        foreach (is_array($dados['ordens'] ?? null) ? $dados['ordens'] : [] as $tipo => $ids) {
            $def = Site::tipo((string) $tipo);
            if ($def && empty($def['unico']) && $def['ordem'] === 'manual' && is_array($ids)) {
                $r[(string) $tipo] = array_map(fn ($id) => is_scalar($id) ? (int) $id : 0, array_values($ids));
            }
        }
        return $r;
    }

    /** @return array<string,array> rascunho dos itens únicos: [tipo => ['titulo', 'campos']] */
    private static function lerUnicos(array $dados): array
    {
        $l = is_array($dados['unicos'] ?? null) ? $dados['unicos'] : [];
        return array_filter($l, fn ($d, $t) => is_array($d) && !empty(Site::tipo((string) $t)['unico']), ARRAY_FILTER_USE_BOTH);
    }
}
