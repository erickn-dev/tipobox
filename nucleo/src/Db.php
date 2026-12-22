<?php
declare(strict_types=1);

namespace TipoBox;

use Doctrine\DBAL\DriverManager;
use Doctrine\ORM\EntityManager;
use Doctrine\ORM\ORMSetup;
use Symfony\Component\Cache\Adapter\ArrayAdapter;
use Symfony\Component\Cache\Adapter\FilesystemAdapter;

final class Db
{
    private static ?EntityManager $em = null;

    /** Caminho do arquivo SQLite (relativo à raiz do site). */
    public static function arquivoSqlite(array $db): string
    {
        return TB_RAIZ . '/' . ltrim((string) ($db['arquivo'] ?? 'dados/site.sqlite'), '/');
    }

    /**
     * @param array{driver?:string,arquivo?:string,host?:string,porta?:int,nome?:string,usuario?:string,senha?:string} $db
     *   driver "sqlite" (padrão em site novo) ou "mysql" (sites antigos / opção do instalador)
     */
    public static function conexao(array $db): \Doctrine\DBAL\Connection
    {
        if (($db['driver'] ?? 'mysql') === 'sqlite') {
            $con = DriverManager::getConnection(['driver' => 'pdo_sqlite', 'path' => self::arquivoSqlite($db)]);
            // WAL: leitores não travam enquanto alguém salva; espera até 5 s se o arquivo estiver ocupado
            $con->executeStatement('PRAGMA busy_timeout = 5000');
            $con->executeStatement('PRAGMA journal_mode = WAL');
            $con->executeStatement('PRAGMA foreign_keys = ON');
            return $con;
        }
        return DriverManager::getConnection([
            'driver' => 'pdo_mysql',
            'host' => $db['host'],
            'port' => (int) ($db['porta'] ?? 3306),
            'dbname' => $db['nome'],
            'user' => $db['usuario'],
            'password' => $db['senha'],
            'charset' => 'utf8mb4',
        ]);
    }

    public static function em(): EntityManager
    {
        if (self::$em === null) {
            $dev = Config::debug();
            $cache = $dev ? new ArrayAdapter() : new FilesystemAdapter('tipobox', 0, TB_RAIZ . '/cache/doctrine');
            $cfg = ORMSetup::createAttributeMetadataConfiguration(
                [TB_NUCLEO . '/src/Entidade'],
                $dev,
                TB_RAIZ . '/cache/proxies',
                $cache,
            );
            self::$em = new EntityManager(self::conexao(Config::get('db')), $cfg);
        }
        return self::$em;
    }
}
