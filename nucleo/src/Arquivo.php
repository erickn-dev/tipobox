<?php
declare(strict_types=1);

namespace TipoBox;

use TipoBox\Entidade\Item;

/**
 * Arquivo: o que é apagado no painel sai do site, mas fica guardado e pode voltar.
 * Usa a própria tb_itens com o tipo reservado "_arquivo" (não aparece no site nem nas listas,
 * e vai junto na exportação). Só "apagar de vez" remove do banco.
 */
final class Arquivo
{
    private const TIPO = '_arquivo';

    /** Tira o item do site. O id, as datas e o SEO continuam na mesma linha. */
    public static function guardarItem(Item $i): void
    {
        $i->campos = [
            'origem' => 'item', 'tipo' => $i->tipo, 'slug' => $i->slug, 'campos' => $i->campos,
            'arquivado_em' => (new \DateTimeImmutable())->format(DATE_ATOM),
        ];
        $i->slug = 'item-' . $i->id;
        $i->tipo = self::TIPO;
        Db::em()->flush();
    }

    /**
     * Acompanha a gravação de uma página: seção que saiu é guardada, seção que voltou sai do arquivo.
     * Quem chama faz o flush. @param list<array> $antes @param list<string> $ids seções que ficaram
     */
    public static function sincronizarSecoes(string $pagina, array $antes, array $ids): void
    {
        foreach (self::linhas() as $l) {
            if ($l->campos['origem'] === 'secao' && $l->campos['pagina'] === $pagina && in_array($l->campos['bloco']['id'], $ids, true)) {
                Db::em()->remove($l);
            }
        }
        foreach (array_values($antes) as $pos => $b) {
            if (in_array((string) $b['id'], $ids, true)) {
                continue;
            }
            $l = new Item(self::TIPO);
            $l->slug = substr('secao-' . $pagina . '-' . $b['id'], 0, 190);
            $l->titulo = mb_substr(trim((string) ($b['campos']['titulo'] ?? '')), 0, 255);
            $l->campos = ['origem' => 'secao', 'pagina' => $pagina, 'posicao' => $pos, 'bloco' => $b, 'arquivado_em' => $l->criadoEm->format(DATE_ATOM)];
            Db::em()->persist($l);
        }
    }

    /** Seções guardadas de uma página. @return list<array{posicao:int,bloco:array}> */
    public static function secoes(string $pagina): array
    {
        $r = [];
        foreach (self::linhas() as $l) {
            if ($l->campos['origem'] === 'secao' && $l->campos['pagina'] === $pagina) {
                $r[] = ['posicao' => (int) $l->campos['posicao'], 'bloco' => $l->campos['bloco']];
            }
        }
        return $r;
    }

    public static function lista(): array
    {
        return array_map(function (Item $l) {
            $c = $l->campos;
            if ($c['origem'] === 'secao') {
                $def = Pagina::defBloco($c['bloco']['tipo']);
                $nome = $def['nome'] ?? $c['bloco']['tipo'];
                return ['id' => $l->id, 'origem' => 'secao', 'titulo' => $l->titulo ?: $nome, 'onde' => 'Seção ' . $nome,
                    'icone' => $def['icone'] ?? 'layout', 'arquivado_em' => $c['arquivado_em']];
            }
            $def = Site::tipo($c['tipo']);
            return ['id' => $l->id, 'origem' => 'item', 'titulo' => $l->titulo, 'onde' => $def['nome'] ?? $c['tipo'],
                'icone' => $def['icone'] ?? null, 'arquivado_em' => $c['arquivado_em']];
        }, self::linhas());
    }

    /** Volta para o lugar de onde saiu, do jeito que estava. */
    public static function restaurar(int $id): void
    {
        $l = self::linha($id);
        $c = $l->campos;
        if ($c['origem'] === 'secao') {
            Pagina::devolver($c['pagina'], $c['bloco'], (int) $c['posicao']); // a gravação da página tira do arquivo
            return;
        }
        $def = Site::tipo($c['tipo']) ?? throw new ErroHttp(409, 'Este tipo de conteúdo não existe mais no site.');
        if (!empty($def['unico']) && Db::em()->getRepository(Item::class)->findOneBy(['tipo' => $c['tipo']])) {
            throw new ErroHttp(409, 'Já existe um cadastro em "' . $def['nome'] . '", e só pode haver um.');
        }
        $l->tipo = $c['tipo'];
        $l->slug = Conteudo::slugUnico($l, $c['slug']); // o endereço pode ter sido usado por outro nesse meio tempo
        $l->campos = $c['campos'];
        Db::em()->flush();
        Cache::limpar();
    }

    public static function apagarDeVez(int $id): void
    {
        Db::em()->remove(self::linha($id));
        Db::em()->flush();
    }

    private static function linha(int $id): Item
    {
        return Db::em()->getRepository(Item::class)->findOneBy(['id' => $id, 'tipo' => self::TIPO])
            ?? throw new ErroHttp(404, 'Isso não está mais no arquivo.');
    }

    /** @return list<Item> os mais recentes primeiro */
    private static function linhas(): array
    {
        $l = Db::em()->getRepository(Item::class)->findBy(['tipo' => self::TIPO]);
        usort($l, fn (Item $a, Item $b) => [strtotime($b->campos['arquivado_em']), $b->id] <=> [strtotime($a->campos['arquivado_em']), $a->id]);
        return $l;
    }
}
