<?php
// Ajudantes do tema Evento. Os comuns estão em funcoes-base.php.

/** O item único "Evento", com padrões se ainda não foi cadastrado. */
function tema_evento(): array
{
    static $e = null;
    if ($e !== null) {
        return $e;
    }
    $i = tb_itens('evento', ['limite' => 1])[0] ?? null;
    $c = fn (string $k, $p = null) => $i?->campo($k) ?: $p;
    return $e = [
        'titulo' => $i?->titulo ?? tb_site('nome'),
        'edicao' => $c('edicao'),
        'subtitulo' => $c('subtitulo', tb_site('descricao')),
        'inicio' => $c('data_inicio') ? new DateTimeImmutable($c('data_inicio') . ' ' . ($c('horario') ?: '08:00')) : null,
        'fim' => $c('data_fim') ? new DateTimeImmutable($c('data_fim')) : null,
        'horario' => $c('horario'),
        'cidade' => $c('cidade'),
        'local_nome' => $c('local_nome'),
        'endereco' => $c('endereco'),
        'como_chegar' => $c('como_chegar'),
        'imagem' => $c('imagem'),
        'video' => $c('video'),
        'cta_texto' => $c('cta_texto', 'Garantir ingresso'),
        'cta_link' => $c('cta_link', '#ingressos'),
        'sobre_titulo' => $c('sobre_titulo'),
        'sobre_texto' => $c('sobre_texto'),
        'numeros' => tema_pares($c('numeros')),
        'chamada_final' => $c('chamada_final', 'Garanta sua vaga'),
    ];
}

const TEMA_MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const TEMA_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** Partes da data para o passe do topo: ['dias' => '12–14', 'mes' => 'março de 2027']. */
function tema_data_partes(?DateTimeImmutable $ini, ?DateTimeImmutable $fim): ?array
{
    if (!$ini) {
        return null;
    }
    $mes = fn (DateTimeImmutable $d) => TEMA_MESES[(int) $d->format('n') - 1];
    if (!$fim || $fim->format('Y-m-d') === $ini->format('Y-m-d')) {
        return ['dias' => $ini->format('j'), 'mes' => $mes($ini) . ' de ' . $ini->format('Y')];
    }
    if ($ini->format('Y-m') === $fim->format('Y-m')) {
        return ['dias' => $ini->format('j') . '–' . $fim->format('j'), 'mes' => $mes($ini) . ' de ' . $ini->format('Y')];
    }
    return ['dias' => $ini->format('j/n') . '–' . $fim->format('j/n'), 'mes' => $mes($ini) . ' a ' . $mes($fim) . ' de ' . $fim->format('Y')];
}

/** "12 a 14 de março de 2027" */
function tema_periodo(?DateTimeImmutable $ini, ?DateTimeImmutable $fim): string
{
    $p = tema_data_partes($ini, $fim);
    return $p ? str_replace('–', ' a ', $p['dias']) . ' de ' . $p['mes'] : 'Data em breve';
}
