<div align="center">

<img src=".github/imagens/logo.svg" width="72" alt="">

# TipoBox

PHP websites your clients can edit themselves

[![Version](https://img.shields.io/github/v/release/erickn-dev/tipobox?label=version&color=171717)](https://github.com/erickn-dev/tipobox/releases/latest)
![PHP 8.2+](https://img.shields.io/badge/PHP-8.2%2B-777BB4?logo=php&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![SQLite or MySQL](https://img.shields.io/badge/database-SQLite%20or%20MySQL-4479A1)

**[Website](https://erickn-dev.github.io/tipobox/)**

English · [Português](README.pt-BR.md)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/imagens/editor-dark.png">
  <img src=".github/imagens/editor-light.png" alt="Page editor: sections on the left, site preview on the right">
</picture>

The developer builds the design and decides what can be edited. The site owner logs in at `/tb-admin` and changes text, photos and the order of the sections, seeing the result before publishing.

Hosting only needs PHP. The panel comes already built, and the database can be a single SQLite file.

## Getting started

Download [TipoBox Central](https://github.com/erickn-dev/tipobox-central), the Windows and Linux app that creates sites from a template, edits them and generates the zip for your hosting. This repository is what goes inside each site.

The interface of the panel and of the app is in Portuguese.

## What it has

| | |
|---|---|
| **Page editor** | Drag, hide, add and edit sections, with the preview alongside |
| **Content that fits** | Each site defines its own types: products, speakers, posts, questions |
| **Archive** | Deleted items are kept and can go back to the same place |
| **Users** | Support and client accounts, with different permissions |
| **One-click updates** | The panel lets you know, checks the signature and replaces only what changed |
| **SEO and social media** | Title, description, icon and sharing image, with a preview. Sitemap and RSS |

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/imagens/usuarios-dark.png">
  <img src=".github/imagens/usuarios-light.png" alt="Users screen, showing who has access to the panel">
</picture>

## How it works

```mermaid
flowchart LR
  dono(Site owner) --> painel["/tb-admin<br>React"]
  painel --> api["/api<br>PHP"]
  api --> banco[(SQLite or MySQL)]
  visita(Visitor) --> tema["Theme<br>PHP"]
  tema --> banco
```

Visitors get ready-made HTML that does not depend on React or the API.

### An editable section

The theme declares the fields in `tema/blocos.php`:

```php
'chamada' => [
    'nome' => 'Call to action',
    'icone' => 'megaphone',
    'campos' => [
        ['nome' => 'titulo', 'rotulo' => 'Title', 'tipo' => 'texto', 'padrao' => 'Shall we talk?'],
        ['nome' => 'link', 'rotulo' => 'Button', 'tipo' => 'link'],
    ],
],
```

And renders them in `tema/secoes/chamada.php`. The form in the panel appears on its own.

```php
<section>
    <h2><?= htmlspecialchars($bloco->campo('titulo')) ?></h2>
</section>
```

Folder, function and field names are in Portuguese: `campos` are fields, `rotulo` is the label, `padrao` is the default value.

## Folders

| Here | In the site | What it is |
|---|---|---|
| [`nucleo/`](nucleo) | `tipobox/` | API, login, database with Doctrine, blocks and updater |
| [`painel/`](painel) | `tb-admin/` | Panel in React, TypeScript, TanStack Router and shadcn/ui |

The theme, content and configuration belong to each site and are not kept in this repository.

## Updates

Versions are published in [Releases](https://github.com/erickn-dev/tipobox/releases). When there is a new one, support accounts see the button at the bottom of the panel menu. After a click, the site:

1. downloads the version (if the hosting cannot reach GitHub, the browser downloads it and hands it to the site) and checks the Ed25519 signature and the file size;
2. keeps a copy of the database, if it is SQLite;
3. replaces only the files that differ and, if that fails, goes back to how it was.

Theme, text, photos, passwords and `.htaccess` are not changed.

## License

[MIT](LICENSE)
