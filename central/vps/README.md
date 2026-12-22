# Instalar um site numa VPS

Funciona em Ubuntu 22.04 ou mais novo e Debian 12 ou mais novo.

## Do seu computador

```bash
bin/tipobox vps
```

Ele pergunta qual site, o acesso (ex.: `root@123.45.67.89`) e o domínio. Gera o zip, envia por SSH e abre o instalador na VPS.
A senha da VPS é digitada no próprio SSH; o TipoBox não guarda.

O zip leva o conteúdo **deste computador**. O que foi editado no site já publicado não vem junto.

## Direto na VPS

Copie `instalar-vps.sh` para lá e rode:

```bash
sudo bash instalar-vps.sh
```

Sem `--zip`, ele oferece três caminhos: usar um zip que já está na VPS, esperar você enviar um, ou baixar de um link.

## O que ele pergunta

- Servidor web: Nginx ou Apache
- Banco: SQLite, MariaDB (instala e cria o banco) ou um MySQL/MariaDB que já existe
- Domínio (vazio abre pelo IP, sem HTTPS)
- HTTPS, www, backup diário e firewall

Depois instala o PHP e o que faltar, abre o site uma vez e confere se senhas e banco estão fechados para a internet.

## Bom saber

- Antes do HTTPS, o domínio precisa apontar para o IP da VPS.
- Rodar de novo no mesmo domínio conserta a configuração e mantém o conteúdo.
- Vários sites cabem na mesma VPS: rode uma vez por domínio.
- Site em `/var/www/<dominio>`, backups de 7 dias em `/var/backups/tipobox/<dominio>`, registro em `/var/log/tipobox-instalar.log`.
