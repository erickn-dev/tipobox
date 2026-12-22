<?php
declare(strict_types=1);

namespace TipoBox;

use TipoBox\Entidade\Item;

/** Validação e gravação de itens conforme a definição do tipo no tipobox.json. */
final class Conteudo
{
    public static function slugify(string $texto): string
    {
        $t = function_exists('transliterator_transliterate')
            ? (\transliterator_transliterate('Any-Latin; Latin-ASCII; Lower()', $texto) ?: mb_strtolower($texto))
            : mb_strtolower((string) iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $texto));
        $t = preg_replace('/[^a-z0-9]+/', '-', $t) ?? '';
        $t = trim($t, '-');
        return substr($t !== '' ? $t : 'item', 0, 180);
    }

    public static function exigirTipo(string $tipo): array
    {
        $def = Site::tipo($tipo);
        if (!$def) {
            throw new ErroHttp(404, "Tipo de conteúdo desconhecido: {$tipo}.");
        }
        return $def;
    }

    /** Aplica os dados enviados pelo painel ao item, validando cada campo. */
    public static function preencher(Item $item, array $dados): void
    {
        $def = self::exigirTipo($item->tipo);
        $erros = [];

        if (array_key_exists('titulo', $dados) || $item->id === null) {
            $titulo = trim((string) ($dados['titulo'] ?? ''));
            if ($titulo === '') {
                $erros['titulo'] = 'Obrigatório.';
            }
            $item->titulo = mb_substr($titulo, 0, 255);
        }

        $slug = isset($dados['slug']) && trim((string) $dados['slug']) !== ''
            ? self::slugify((string) $dados['slug'])
            : ($item->id === null ? self::slugify($item->titulo ?? 'item') : $item->slug);
        $item->slug = self::slugUnico($item, $slug);

        $entrada = is_array($dados['campos'] ?? null) ? $dados['campos'] : [];
        $campos = $item->campos;
        foreach ($def['campos'] ?? [] as $campo) {
            $nome = $campo['nome'];
            if ($nome === 'titulo') {
                continue;
            }
            if (!array_key_exists($nome, $entrada)) {
                if ($item->id === null && !empty($campo['obrigatorio'])) {
                    $erros["campos.$nome"] = 'Obrigatório.';
                }
                continue;
            }
            try {
                $valor = self::normalizar($campo, $entrada[$nome]);
            } catch (\InvalidArgumentException $e) {
                $erros["campos.$nome"] = $e->getMessage();
                continue;
            }
            if (!empty($campo['obrigatorio']) && ($valor === null || $valor === '' || $valor === [])) {
                $erros["campos.$nome"] = 'Obrigatório.';
            }
            $campos[$nome] = $valor;
        }
        $item->campos = $campos;

        if (array_key_exists('publicado', $dados)) {
            $pub = (bool) $dados['publicado'];
            if ($pub && !$item->publicado) {
                $item->publicadoEm ??= new \DateTimeImmutable();
            }
            $item->publicado = $pub;
        }
        if (array_key_exists('ordem', $dados)) {
            $item->ordem = (int) $dados['ordem'];
        }
        if (is_array($dados['seo'] ?? null)) {
            $seo = $dados['seo'];
            $item->seoTitulo = self::textoOuNull($seo['titulo'] ?? null, 255);
            $item->seoDescricao = self::textoOuNull($seo['descricao'] ?? null, 500);
            $item->seoImagem = self::textoOuNull($seo['imagem'] ?? null, 255);
        }

        if ($erros) {
            throw new ErroHttp(422, 'Confira os campos.', ['erros' => $erros]);
        }
        $item->atualizadoEm = new \DateTimeImmutable();
    }

    private static function textoOuNull(mixed $v, int $max): ?string
    {
        $v = trim((string) ($v ?? ''));
        return $v === '' ? null : mb_substr($v, 0, $max);
    }

    /** Valida e normaliza o valor de um campo. @throws \InvalidArgumentException */
    public static function normalizar(array $campo, mixed $v): mixed
    {
        if ($v === null || $v === '') {
            return null;
        }
        return match ($campo['tipo'] ?? 'texto') {
            'texto' => mb_substr(trim((string) $v), 0, 500),
            'texto_longo', 'markdown' => (string) $v,
            'numero' => is_numeric($v) ? $v + 0 : throw new \InvalidArgumentException('Número inválido.'),
            'sim_nao' => (bool) $v,
            'data' => \DateTimeImmutable::createFromFormat('!Y-m-d', (string) $v)
                ? (string) $v : throw new \InvalidArgumentException('Data inválida (AAAA-MM-DD).'),
            'link' => self::link((string) $v),
            'imagem' => self::caminhoUpload((string) $v),
            'galeria' => array_values(array_map(fn ($x) => self::caminhoUpload((string) $x), (array) $v)),
            'opcao' => in_array($v, $campo['opcoes'] ?? [], true)
                ? $v : throw new \InvalidArgumentException('Opção inválida.'),
            default => throw new \InvalidArgumentException('Tipo de campo desconhecido.'),
        };
    }

    private static function link(string $v): string
    {
        $v = trim($v);
        if (str_starts_with($v, '/') || preg_match('/^#[\w-]*$/', $v) || preg_match('#^(https?://|mailto:|tel:)#i', $v)) {
            return $v;
        }
        throw new \InvalidArgumentException('Link inválido (use http://, https://, mailto:, /caminho ou #secao).');
    }

    private static function caminhoUpload(string $v): string
    {
        if (!preg_match('#^/uploads/[0-9]{4}/[0-9]{2}/[a-f0-9]+\.(jpe?g|png|webp|gif|avif)$#', $v)) {
            throw new \InvalidArgumentException('Imagem inválida.');
        }
        return $v;
    }

    public static function slugUnico(Item $item, string $slug): string
    {
        $con = Db::em()->getConnection();
        $base = $slug;
        for ($i = 2; ; $i++) {
            $id = $con->fetchOne('SELECT id FROM tb_itens WHERE tipo = ? AND slug = ?', [$item->tipo, $slug]);
            if ($id === false || (int) $id === $item->id) {
                return $slug;
            }
            $slug = substr($base, 0, 175) . '-' . $i;
        }
    }
}
