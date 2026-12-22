<?php
declare(strict_types=1);

namespace TipoBox;

final class ErroHttp extends \RuntimeException
{
    public function __construct(public readonly int $status, string $mensagem, public readonly array $extra = [])
    {
        parent::__construct($mensagem);
    }
}
