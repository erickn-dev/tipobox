# Como fazer um site TipoBox

Leia antes de criar ou mudar um tema (`modelos/*/tema`, `central/clientes/*/tema`) ou um `tipobox.json`.
A organização dos arquivos está em `_base/README.md`.

## Regra das listas

**Tudo o que se repete no site precisa poder ser adicionado, apagado, ocultado e reordenado no `/tb-admin`.**
Se há dois ou mais iguais lado a lado (benefícios, passos, planos, perguntas, logos, fotos, selos), é lista.

| O que se repete | Use | O painel dá |
|---|---|---|
| Tem título e mais algum campo (texto, imagem, preço) | um **tipo** no `tipobox.json` + `tb_itens('tipo')` | tela própria, arrastar, ocultar, arquivar |
| É só um texto curto (o que inclui, tipos de negócio) | campo **`lista`** + `tema_linhas(...)` | linhas que se arrastam |
| São só fotos | campo **`galeria`** | fotos que se arrastam |
| São seções da página | **blocos** em `tema/blocos.php` | arrastar no editor da página |

### No `tipobox.json`

```json
"beneficio": {
  "nome": "Benefícios", "singular": "Benefício", "icone": "sparkles",
  "campos": [
    { "nome": "descricao", "rotulo": "Descrição", "tipo": "texto_longo", "obrigatorio": true },
    { "nome": "recursos", "rotulo": "O que inclui", "tipo": "lista" }
  ]
}
```

`ordem` diz quem decide a ordem no site. Sem ele, é `manual`.

| `ordem` | Quando | No painel |
|---|---|---|
| `manual` | quase sempre | arrasta |
| `recentes` | posts e notícias (o tipo `post` já é assim) | avisa que é por data |
| `automatica` | o tema ordena por um campo (ex.: horário) | mostra o texto de `ordem_ajuda` |

### Na seção do tema

```php
<?php /** @var TipoBox\Bloco $bloco */ $itens = tb_itens('beneficio'); if (!$itens) return; ?>
<ul><?php foreach ($itens as $i): ?><li><?= tb_e($i->titulo) ?></li><?php endforeach; ?></ul>
```

E ligue o tipo ao bloco em `tema/blocos.php`: `'conteudo' => ['beneficio' => true]`. Sem isso, a lista não aparece dentro do editor da página.

### Não faça

- **Campos numerados** (`titulo1`, `titulo2`, `t3`): o cliente não adiciona, não apaga e não troca. Vire tipo.
- **Lista escrita no PHP** (`foreach (['Rápido', 'Seguro'] as ...)`) com texto que o cliente possa querer mudar.
- **`usort`/`sort` em cima de `tb_itens`** num tipo `manual`: o cliente arrasta e nada muda. Se a regra é do tema, declare `"ordem": "automatica"`.
- **`texto_longo` com "um por linha"** na ajuda. Use `lista`.
- **Visual que só funciona com N itens** ou preso ao conteúdo de um item. A lista pode ter 1 ou 12, em qualquer ordem. Variação visual vai pela posição (`$n % 3`), não pelo título.
- **`limite` escondido**: se a seção só mostra 4, diga na descrição do bloco.

### Exceção

Uma sequência em que cada passo tem uma ilustração própria, feita em código (ex.: um "Como funciona" em que cada passo tem a sua animação), pode ter campos fixos: trocar a ordem separaria o texto do desenho. Deixe um comentário no `blocos.php` dizendo isso.

## Antes de entregar

No `/tb-admin`, para **cada** lista do site:

1. Arraste o último item para o primeiro lugar e confira no site.
2. Adicione um item e apague outro. O layout aguenta?
3. Oculte todos. A seção some sem deixar buraco?
4. Abra a página no editor e veja se a lista aparece dentro da seção dela.
