<?php
declare(strict_types=1);

namespace TipoBox\Migracoes;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\DBAL\Types\Types;
use Doctrine\Migrations\AbstractMigration;

/**
 * Papel do usuário: "suporte" (quem fez o site, acessa tudo) ou "cliente" (dono do site, criado no primeiro acesso).
 * Quem já existia é da equipe (admin da instalação ou conta de dev): vira "suporte".
 */
final class Version20261221000002 extends AbstractMigration
{
    public function isTransactional(): bool
    {
        return false;
    }

    public function getDescription(): string
    {
        return 'Papel do usuário (suporte ou cliente)';
    }

    public function up(Schema $schema): void
    {
        $schema->getTable('tb_usuarios')->addColumn('papel', Types::STRING, ['length' => 20, 'default' => 'cliente']);
    }

    public function postUp(Schema $schema): void
    {
        $this->connection->executeStatement("UPDATE tb_usuarios SET papel = 'suporte'");
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('Migrations do TipoBox não voltam atrás.');
    }
}
