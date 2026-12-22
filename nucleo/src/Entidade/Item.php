<?php
declare(strict_types=1);

namespace TipoBox\Entidade;

use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'tb_itens')]
#[ORM\UniqueConstraint(name: 'uniq_tipo_slug', columns: ['tipo', 'slug'])]
#[ORM\Index(name: 'idx_tipo_publicado', columns: ['tipo', 'publicado'])]
class Item
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    public ?int $id = null;

    #[ORM\Column(length: 60)]
    public string $tipo;

    #[ORM\Column(length: 190)]
    public string $slug;

    #[ORM\Column(length: 255)]
    public string $titulo;

    /** @var array<string,mixed> */
    #[ORM\Column(type: 'json')]
    public array $campos = [];

    #[ORM\Column]
    public bool $publicado = false;

    #[ORM\Column]
    public int $ordem = 0;

    #[ORM\Column(name: 'seo_titulo', length: 255, nullable: true)]
    public ?string $seoTitulo = null;

    #[ORM\Column(name: 'seo_descricao', length: 500, nullable: true)]
    public ?string $seoDescricao = null;

    #[ORM\Column(name: 'seo_imagem', length: 255, nullable: true)]
    public ?string $seoImagem = null;

    #[ORM\Column(name: 'criado_em')]
    public \DateTimeImmutable $criadoEm;

    #[ORM\Column(name: 'atualizado_em')]
    public \DateTimeImmutable $atualizadoEm;

    #[ORM\Column(name: 'publicado_em', nullable: true)]
    public ?\DateTimeImmutable $publicadoEm = null;

    public function __construct(string $tipo)
    {
        $this->tipo = $tipo;
        $this->criadoEm = new \DateTimeImmutable();
        $this->atualizadoEm = $this->criadoEm;
    }

    public function campo(string $nome, mixed $padrao = null): mixed
    {
        return $this->campos[$nome] ?? $padrao;
    }

    public function json(): array
    {
        return [
            'id' => $this->id,
            'tipo' => $this->tipo,
            'slug' => $this->slug,
            'titulo' => $this->titulo,
            'campos' => (object) $this->campos,
            'publicado' => $this->publicado,
            'ordem' => $this->ordem,
            'seo' => ['titulo' => $this->seoTitulo, 'descricao' => $this->seoDescricao, 'imagem' => $this->seoImagem],
            'criado_em' => $this->criadoEm->format(DATE_ATOM),
            'atualizado_em' => $this->atualizadoEm->format(DATE_ATOM),
            'publicado_em' => $this->publicadoEm?->format(DATE_ATOM),
        ];
    }
}
