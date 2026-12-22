<div align="center">

<img src=".github/imagens/logo.svg" width="72" alt="">

# TipoBox

Sites em PHP que o dono consegue editar sozinho

[![Versão](https://img.shields.io/github/v/release/erickn-dev/tipobox?filter=v*&label=vers%C3%A3o&color=171717)](https://github.com/erickn-dev/tipobox/releases/latest)
![PHP 8.2+](https://img.shields.io/badge/PHP-8.2%2B-777BB4?logo=php&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![SQLite ou MySQL](https://img.shields.io/badge/banco-SQLite%20ou%20MySQL-4479A1)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/imagens/editor-dark.png">
  <img src=".github/imagens/editor-light.png" alt="Editor de página: seções à esquerda, prévia do site à direita">
</picture>

O desenvolvedor cria o visual e define o que pode ser editado. O dono do site entra em `/tb-admin` e troca textos, fotos e a ordem das seções, vendo o resultado antes de publicar.

A hospedagem só precisa de PHP. O painel já vai compilado e o banco pode ser um arquivo SQLite.

## Central: crie os sites no seu computador

Um app para Windows e Linux que cria o site a partir de um modelo, liga e desliga, edita, guarda no GitHub e gera o zip para a hospedagem. Também deixa uma IA (Claude Code, Cursor e outras) montar o site por você.

**Baixar:** abra as [versões](https://github.com/erickn-dev/tipobox/releases?q=central&expanded=true) e pegue o `.exe` (Windows) ou o `.AppImage` (Linux). Depois ela se atualiza sozinha.

O app não tem assinatura paga, então o Windows avisa na primeira vez: clique em "Mais informações" e "Executar assim mesmo". No Linux, marque o arquivo como executável.

## O que tem

| | |
|---|---|
| **Editor de página** | Arrastar, ocultar, adicionar e editar seções, com prévia ao lado |
| **Conteúdo sob medida** | Cada site define os próprios tipos: produtos, palestrantes, posts, perguntas |
| **Arquivo** | O que é apagado fica guardado e pode voltar para o mesmo lugar |
| **Usuários** | Contas de suporte e de cliente, com permissões diferentes |
| **Atualização com um clique** | O painel avisa, confere a assinatura e troca só o que mudou |
| **SEO e redes sociais** | Título, descrição, ícone e imagem de compartilhamento, com prévia. Sitemap e RSS |

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/imagens/usuarios-dark.png">
  <img src=".github/imagens/usuarios-light.png" alt="Tela de usuários, com quem tem acesso ao painel">
</picture>

## Como funciona

```mermaid
flowchart LR
  dono(Dono do site) --> painel["/tb-admin<br>React"]
  painel --> api["/api<br>PHP"]
  api --> banco[(SQLite ou MySQL)]
  visita(Visitante) --> tema["Tema<br>PHP"]
  tema --> banco
```

O visitante recebe HTML pronto, sem depender do React nem da API.

### Uma seção editável

O tema declara os campos em `tema/blocos.php`:

```php
'chamada' => [
    'nome' => 'Chamada',
    'icone' => 'megaphone',
    'campos' => [
        ['nome' => 'titulo', 'rotulo' => 'Título', 'tipo' => 'texto', 'padrao' => 'Vamos conversar?'],
        ['nome' => 'link', 'rotulo' => 'Botão', 'tipo' => 'link'],
    ],
],
```

E desenha em `tema/secoes/chamada.php`. O formulário no painel aparece sozinho.

```php
<section>
    <h2><?= htmlspecialchars($bloco->campo('titulo')) ?></h2>
</section>
```

## Pastas

| Aqui | No site | O que é |
|---|---|---|
| [`nucleo/`](nucleo) | `tipobox/` | API, login, banco com Doctrine, blocos e atualizador |
| [`painel/`](painel) | `tb-admin/` | Painel em React, TypeScript, TanStack Router e shadcn/ui |
| [`central/`](central) | não vai | App que cria e cuida dos sites (Electron, TanStack Start) |
| [`modelos/`](modelos) | `tema/` | Modelos prontos: SaaS, evento e portfólio |

O tema, o conteúdo e a configuração são de cada site e não ficam neste repositório.

## Atualizações

As versões saem em [Releases](https://github.com/erickn-dev/tipobox/releases). Quando há uma nova, o suporte vê o botão no pé do menu do painel. Ao clicar, o site:

1. baixa a versão (se a hospedagem não alcança o GitHub, o navegador baixa e entrega ao site) e confere a assinatura Ed25519 e o tamanho do arquivo;
2. guarda uma cópia do banco, se for SQLite;
3. troca só os arquivos diferentes e, se a troca falhar, volta ao que era.

Tema, textos, fotos, senhas e `.htaccess` não são alterados.

## Licença

[MIT](LICENSE). As bibliotecas de animação que vão nos modelos têm as próprias licenças: veja [`modelos/_base/tema/assets/vendor`](modelos/_base/tema/assets/vendor/LEIAME.md).
