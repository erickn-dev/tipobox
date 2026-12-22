<?php
declare(strict_types=1);

namespace TipoBox;

/** Um bloco da página. A seção do tema (tema/secoes/<tipo>.php) recebe este objeto em $bloco. */
final class Bloco
{
    /** @param array<string,mixed> $campos só o que foi salvo; o resto vem do padrão do tema */
    public function __construct(
        public readonly string $id,
        public readonly string $tipo,
        public readonly array $def,
        public array $campos = [],
        public bool $oculto = false,
    ) {
    }

    /** Valor salvo ou o padrão do tema. Campo apagado pelo cliente fica vazio (não volta ao padrão). */
    public function campo(string $nome, mixed $padrao = null): mixed
    {
        if (array_key_exists($nome, $this->campos)) {
            return $this->campos[$nome] ?? $padrao;
        }
        foreach ($this->def['campos'] as $c) {
            if ($c['nome'] === $nome) {
                return $c['padrao'] ?? $padrao;
            }
        }
        return $padrao;
    }

    public function json(): array
    {
        $campos = [];
        foreach ($this->def['campos'] as $c) {
            $campos[$c['nome']] = $this->campo($c['nome']);
        }
        return ['id' => $this->id, 'tipo' => $this->tipo, 'oculto' => $this->oculto, 'campos' => (object) $campos];
    }
}
