<?php
declare(strict_types=1);

namespace TipoBox\Migracoes;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\DBAL\Types\Types;
use Doctrine\Migrations\AbstractMigration;

/**
 * Estrutura inicial. Regra: migrations só acrescentam, nunca apagam nem renomeiam.
 * Escrita com a Schema API do Doctrine para servir tanto SQLite (padrão) quanto MySQL.
 */
final class Version20261221000001 extends AbstractMigration
{
    /** DDL no MySQL faz commit implícito; transação aqui só atrapalha. */
    public function isTransactional(): bool
    {
        return false;
    }

    public function getDescription(): string
    {
        return 'Estrutura inicial: usuários, itens, mídias e tentativas de login';
    }

    public function up(Schema $schema): void
    {
        $opts = ['charset' => 'utf8mb4', 'collation' => 'utf8mb4_unicode_ci'];

        $t = $schema->createTable('tb_usuarios');
        $t->addColumn('id', Types::INTEGER, ['autoincrement' => true]);
        $t->addColumn('email', Types::STRING, ['length' => 190]);
        $t->addColumn('nome', Types::STRING, ['length' => 120]);
        $t->addColumn('senha_hash', Types::STRING, ['length' => 255]);
        $t->addColumn('criado_em', Types::DATETIME_IMMUTABLE);
        $t->addColumn('ultimo_login', Types::DATETIME_IMMUTABLE, ['notnull' => false]);
        $t->setPrimaryKey(['id']);
        $t->addUniqueIndex(['email'], 'UNIQ_tb_usuarios_email');
        foreach ($opts as $k => $v) { $t->addOption($k, $v); }

        $t = $schema->createTable('tb_itens');
        $t->addColumn('id', Types::INTEGER, ['autoincrement' => true]);
        $t->addColumn('tipo', Types::STRING, ['length' => 60]);
        $t->addColumn('slug', Types::STRING, ['length' => 190]);
        $t->addColumn('titulo', Types::STRING, ['length' => 255]);
        $t->addColumn('campos', Types::JSON);
        $t->addColumn('publicado', Types::BOOLEAN);
        $t->addColumn('ordem', Types::INTEGER);
        $t->addColumn('seo_titulo', Types::STRING, ['length' => 255, 'notnull' => false]);
        $t->addColumn('seo_descricao', Types::STRING, ['length' => 500, 'notnull' => false]);
        $t->addColumn('seo_imagem', Types::STRING, ['length' => 255, 'notnull' => false]);
        $t->addColumn('criado_em', Types::DATETIME_IMMUTABLE);
        $t->addColumn('atualizado_em', Types::DATETIME_IMMUTABLE);
        $t->addColumn('publicado_em', Types::DATETIME_IMMUTABLE, ['notnull' => false]);
        $t->setPrimaryKey(['id']);
        $t->addUniqueIndex(['tipo', 'slug'], 'uniq_tipo_slug');
        $t->addIndex(['tipo', 'publicado'], 'idx_tipo_publicado');
        foreach ($opts as $k => $v) { $t->addOption($k, $v); }

        $t = $schema->createTable('tb_midias');
        $t->addColumn('id', Types::INTEGER, ['autoincrement' => true]);
        $t->addColumn('arquivo', Types::STRING, ['length' => 255]);
        $t->addColumn('nome_original', Types::STRING, ['length' => 255]);
        $t->addColumn('mime', Types::STRING, ['length' => 60]);
        $t->addColumn('tamanho', Types::INTEGER);
        $t->addColumn('largura', Types::INTEGER, ['notnull' => false]);
        $t->addColumn('altura', Types::INTEGER, ['notnull' => false]);
        $t->addColumn('criado_em', Types::DATETIME_IMMUTABLE);
        $t->setPrimaryKey(['id']);
        foreach ($opts as $k => $v) { $t->addOption($k, $v); }

        $t = $schema->createTable('tb_tentativas_login');
        $t->addColumn('id', Types::INTEGER, ['autoincrement' => true]);
        $t->addColumn('ip', Types::STRING, ['length' => 45]);
        $t->addColumn('criado_em', Types::DATETIME_MUTABLE);
        $t->setPrimaryKey(['id']);
        $t->addIndex(['ip', 'criado_em'], 'idx_ip_criado');
        foreach ($opts as $k => $v) { $t->addOption($k, $v); }
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('Migrations do TipoBox não voltam atrás.');
    }
}
