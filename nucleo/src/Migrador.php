<?php
declare(strict_types=1);

namespace TipoBox;

use Doctrine\Migrations\Configuration\EntityManager\ExistingEntityManager;
use Doctrine\Migrations\Configuration\Migration\ConfigurationArray;
use Doctrine\Migrations\DependencyFactory;
use Doctrine\Migrations\MigratorConfiguration;
use Doctrine\ORM\EntityManagerInterface;

/** Roda o Doctrine Migrations direto do PHP (sem CLI), para o instalador e o atualizador. */
final class Migrador
{
    private DependencyFactory $df;

    public function __construct(EntityManagerInterface $em)
    {
        $this->df = DependencyFactory::fromEntityManager(
            new ConfigurationArray([
                'table_storage' => ['table_name' => 'tb_migracoes'],
                'migrations_paths' => ['TipoBox\\Migracoes' => TB_NUCLEO . '/src/Migracoes'],
                'all_or_nothing' => false,
                'transactional' => false,
            ]),
            new ExistingEntityManager($em),
        );
    }

    /** @return list<string> versões aplicadas agora */
    public function migrar(): array
    {
        $this->df->getMetadataStorage()->ensureInitialized();
        $versao = $this->df->getVersionAliasResolver()->resolveVersionAlias('latest');
        $plano = $this->df->getMigrationPlanCalculator()->getPlanUntilVersion($versao);
        if (count($plano) === 0) {
            return [];
        }
        $this->df->getMigrator()->migrate($plano, new MigratorConfiguration());
        $aplicadas = [];
        foreach ($plano->getItems() as $item) {
            $aplicadas[] = (string) $item->getVersion();
        }
        return $aplicadas;
    }

    public function pendentes(): int
    {
        $this->df->getMetadataStorage()->ensureInitialized();
        return count($this->df->getMigrationStatusCalculator()->getNewMigrations());
    }
}
