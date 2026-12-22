<?php
declare(strict_types=1);

namespace TipoBox\Entidade;

use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'tb_midias')]
class Midia
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    public ?int $id = null;

    /** Caminho relativo a uploads/, ex.: 2026/12/ab12cd.webp */
    #[ORM\Column(length: 255)]
    public string $arquivo;

    #[ORM\Column(name: 'nome_original', length: 255)]
    public string $nomeOriginal;

    #[ORM\Column(length: 60)]
    public string $mime;

    #[ORM\Column]
    public int $tamanho;

    #[ORM\Column(nullable: true)]
    public ?int $largura = null;

    #[ORM\Column(nullable: true)]
    public ?int $altura = null;

    #[ORM\Column(name: 'criado_em')]
    public \DateTimeImmutable $criadoEm;

    public function __construct()
    {
        $this->criadoEm = new \DateTimeImmutable();
    }

    public function url(): string
    {
        return '/uploads/' . $this->arquivo;
    }

    public function json(): array
    {
        return [
            'id' => $this->id,
            'url' => $this->url(),
            'nome' => $this->nomeOriginal,
            'mime' => $this->mime,
            'tamanho' => $this->tamanho,
            'largura' => $this->largura,
            'altura' => $this->altura,
        ];
    }
}
