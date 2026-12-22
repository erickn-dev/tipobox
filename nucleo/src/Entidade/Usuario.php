<?php
declare(strict_types=1);

namespace TipoBox\Entidade;

use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'tb_usuarios')]
class Usuario
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    public ?int $id = null;

    #[ORM\Column(length: 190, unique: true)]
    public string $email;

    #[ORM\Column(length: 120)]
    public string $nome;

    #[ORM\Column(name: 'senha_hash', length: 255)]
    public string $senhaHash;

    #[ORM\Column(name: 'criado_em')]
    public \DateTimeImmutable $criadoEm;

    #[ORM\Column(name: 'ultimo_login', nullable: true)]
    public ?\DateTimeImmutable $ultimoLogin = null;

    /** "suporte": quem fez o site (acessa tudo). "cliente": o dono do site (criado no primeiro acesso). */
    #[ORM\Column(length: 20, options: ['default' => 'cliente'])]
    public string $papel = self::CLIENTE;

    public const SUPORTE = 'suporte';
    public const CLIENTE = 'cliente';

    public function __construct(string $email, string $nome, string $senha)
    {
        $this->email = mb_strtolower(trim($email));
        $this->nome = $nome;
        $this->definirSenha($senha);
        $this->criadoEm = new \DateTimeImmutable();
    }

    /** Admin que a central já mandou com a senha em hash (instalação automática). */
    public static function comHash(string $email, string $nome, string $hash): self
    {
        $u = self::semValidarSenha($email, $nome, bin2hex(random_bytes(8)));
        $u->senhaHash = $hash;
        return $u;
    }

    /** Para a conta automática de dev (Auth::contaDev): aceita qualquer senha. */
    public static function semValidarSenha(string $email, string $nome, string $senha): self
    {
        $u = new self($email, $nome, str_repeat('x', 8));
        $u->senhaHash = password_hash($senha, PASSWORD_DEFAULT);
        return $u;
    }

    public function definirSenha(string $senha): void
    {
        if (mb_strlen($senha) < 8) {
            throw new \InvalidArgumentException('A senha precisa ter pelo menos 8 caracteres.');
        }
        $this->senhaHash = password_hash($senha, PASSWORD_DEFAULT);
    }

    public function confere(string $senha): bool
    {
        return password_verify($senha, $this->senhaHash);
    }

    public function json(): array
    {
        return ['id' => $this->id, 'email' => $this->email, 'nome' => $this->nome, 'papel' => $this->papel];
    }
}
