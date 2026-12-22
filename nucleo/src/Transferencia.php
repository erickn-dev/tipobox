<?php
declare(strict_types=1);

namespace TipoBox;

/**
 * Exporta e importa o conteúdo do site (itens e mídias) em JSON.
 * Usado para levar o que foi montado localmente para a produção na implantação.
 */
final class Transferencia
{
    private const TABELAS = ['tb_midias', 'tb_itens'];

    /** @return array{versao:string, tabelas:array<string, list<array<string,mixed>>>} */
    public static function exportar(): array
    {
        $con = Db::em()->getConnection();
        $dados = ['versao' => TB_VERSAO, 'tabelas' => []];
        foreach (self::TABELAS as $t) {
            $dados['tabelas'][$t] = $con->fetchAllAssociative("SELECT * FROM {$t} ORDER BY id");
        }
        return $dados;
    }

    /** Importa num banco vazio (recém-instalado). Mantém os ids. @return array<string,int> tabela => linhas */
    public static function importar(array $dados): array
    {
        $con = Db::em()->getConnection();
        $total = [];
        $con->beginTransaction();
        try {
            foreach (self::TABELAS as $t) {
                $linhas = $dados['tabelas'][$t] ?? [];
                $colunas = array_flip(array_map(fn ($c) => $c->getName(), $con->createSchemaManager()->listTableColumns($t)));
                foreach ($linhas as $l) {
                    $con->insert($t, array_intersect_key($l, $colunas));
                }
                $total[$t] = count($linhas);
            }
            $con->commit();
        } catch (\Throwable $e) {
            $con->rollBack();
            throw $e;
        }
        return $total;
    }
}
