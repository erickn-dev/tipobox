# TipoBox

Gestor de sites em PHP, com painel em React. Este repositório é a parte que roda no servidor de cada site:

- `nucleo/`: PHP 8.2+ (API, login, banco com Doctrine, blocos de página, atualizador). No site vira a pasta `tipobox/`.
- `painel/`: o `/tb-admin`, em React + TypeScript. No site vira a pasta `tb-admin/`, já compilado.

## Atualizações

Cada versão sai em [Releases](https://github.com/erickn-dev/tipobox/releases), com o zip pronto e um `versao.json` assinado (Ed25519).
O painel de cada site mostra o aviso para o suporte e instala com um clique: confere a assinatura e cada arquivo, troca só o que mudou e, se algo falhar na troca, volta ao que era.
Tema, conteúdo, fotos e configuração do site não são alterados.
