#!/usr/bin/env bash
# Instala um site TipoBox numa VPS com Ubuntu ou Debian.
#   sudo bash instalar-vps.sh                      pergunta tudo
#   sudo bash instalar-vps.sh --zip=site.zip --dominio=site.com.br
# Outras opções: --banco=sqlite|mariadb|externo --web=nginx|apache --https=sim|nao --www=sim|nao --firewall=sim|nao --backup=sim|nao --email=... --sim (não pergunta nada)
# Banco externo: --db-host= --db-porta= --db-nome= --db-usuario= e a senha na variável TIPOBOX_DB_SENHA
# Rodar de novo com o mesmo domínio mantém o conteúdo e só refaz a configuração do servidor.
set -uo pipefail

LOG=/var/log/tipobox-instalar.log
ZIP="" LINK="" DOMINIO="" WEB="" HTTPS="" WWW="" FIREWALL="" BACKUP="" EMAIL="" SIM="" TEM_DOMINIO="" BANCO=""
DB_HOST="" DB_PORTA=3306 DB_NOME="" DB_USUARIO="" DB_SENHA=${TIPOBOX_DB_SENHA:-}
for a in "$@"; do
  v="${a#*=}"
  case "$a" in
    --zip=*) ZIP=$v ;; --link=*) LINK=$v ;; --dominio=*) DOMINIO=$v; TEM_DOMINIO=1 ;; --web=*) WEB=$v ;;
    --https=*) HTTPS=$v ;; --www=*) WWW=$v ;; --firewall=*) FIREWALL=$v ;; --backup=*) BACKUP=$v ;;
    --banco=*) BANCO=$v ;; --db-host=*) DB_HOST=$v ;; --db-porta=*) DB_PORTA=$v ;; --db-nome=*) DB_NOME=$v ;; --db-usuario=*) DB_USUARIO=$v ;;
    --email=*) EMAIL=$v ;; --sim) SIM=1 ;;
    *) echo "Opção desconhecida: $a"; exit 1 ;;
  esac
done

# ---------- tela ----------
N=$'\e[0m' F=$'\e[1m' C=$'\e[2m' VD=$'\e[32m' VM=$'\e[31m'
titulo() { printf '\n%s%s%s\n' "$F" "$1" "$N"; }
info() { printf '  %s\n' "$1"; }
feito() { printf '  %s✓%s %s\n' "$VD" "$N" "$1"; }
parar() { printf '\n%sNão deu para continuar.%s %s\n' "$VM" "$N" "$1"; exit 1; }
trap 'printf "\e[?25h"' EXIT

# As perguntas leem do terminal, mesmo quando o script chega por "curl | bash"
if { exec 3</dev/tty; } 2>/dev/null; then :; else exec 3<&0; [ -n "$SIM" ] || parar "Rode num terminal, ou passe as opções com --sim."; fi

tecla() { # setas viram "cima" e "baixo"
  local k r
  IFS= read -rsn1 k <&3 || parar "O terminal fechou."
  if [ "$k" = $'\e' ]; then
    IFS= read -rsn2 -t 0.2 r <&3 || r=""
    case "$r" in "[A"|"OA") k=cima ;; "[B"|"OB") k=baixo ;; *) k=esc ;; esac
  fi
  TECLA=$k
}

# escolher "Pergunta" <posição inicial> "opção" "opção"...  →  RESP (0, 1, ...)
escolher() {
  local p=$1 i n; RESP=$2; shift 2; n=$#
  titulo "$p"; printf '  %sSetas para mudar, Enter para confirmar%s\n\e[?25l' "$C" "$N"
  while :; do
    i=0
    for o in "$@"; do
      if [ $i = "$RESP" ]; then printf '\e[2K  %s› %s%s\n' "$F" "$o" "$N"; else printf '\e[2K    %s\n' "$o"; fi
      i=$((i + 1))
    done
    tecla
    case "$TECLA" in
      cima) RESP=$(((RESP + n - 1) % n)) ;;
      baixo) RESP=$(((RESP + 1) % n)) ;;
      "") printf '\e[?25h'; return ;;
    esac
    printf '\e[%dA' "$n"
  done
}

# marcar "Pergunta" "1|texto" "0|texto"...  →  MARCAS=(1 0 ...)
marcar() {
  local p=$1 i n pos=0 m; shift; n=$#; MARCAS=()
  for o in "$@"; do MARCAS+=("${o%%|*}"); done
  titulo "$p"; printf '  %sEspaço marca ou desmarca, Enter confirma%s\n\e[?25l' "$C" "$N"
  while :; do
    i=0
    for o in "$@"; do
      [ "${MARCAS[$i]}" = 1 ] && m="[x]" || m="[ ]"
      if [ $i = $pos ]; then printf '\e[2K  %s› %s %s%s\n' "$F" "$m" "${o#*|}" "$N"; else printf '\e[2K    %s %s\n' "$m" "${o#*|}"; fi
      i=$((i + 1))
    done
    tecla
    case "$TECLA" in
      cima) pos=$(((pos + n - 1) % n)) ;;
      baixo) pos=$(((pos + 1) % n)) ;;
      " ") MARCAS[$pos]=$((1 - MARCAS[$pos])) ;;
      "") printf '\e[?25h'; return ;;
    esac
    printf '\e[%dA' "$n"
  done
}

perguntar() { titulo "$1"; [ -z "${2:-}" ] || printf '  %s%s%s\n' "$C" "$2" "$N"; printf '  › '; IFS= read -r RESP <&3 || parar "O terminal fechou."; RESP=$(printf %s "$RESP" | tr -d '[:space:]'); }

# rodar "o que está fazendo" comando...
rodar() {
  local t=$1; shift
  printf '  … %s' "$t"
  if "$@" >>"$LOG" 2>&1; then printf '\r\e[2K'; feito "$t"; else
    printf '\r\e[2K'; info "$VM✗$N $t"; echo; tail -n 15 "$LOG" | sed 's/^/    /'
    parar "O registro completo está em $LOG. Corrija e rode de novo."
  fi
}

servico() { # servico reload|restart|enable nome
  if [ -d /run/systemd/system ]; then
    [ "$1" = enable ] && { systemctl enable --now "$2"; return; }
    systemctl "$1" "$2"
  else
    [ "$1" = enable ] && { service "$2" status >/dev/null 2>&1 || service "$2" start; return; }
    service "$2" "$1"
  fi
}

# ---------- a VPS serve? ----------
printf '\n%sInstalador do TipoBox%s\n' "$F" "$N"
[ "$(id -u)" = 0 ] || parar "Rode como administrador: sudo bash $0"
. /etc/os-release 2>/dev/null || true
case "${ID:-}" in ubuntu|debian) ;; *) parar "Este instalador é para Ubuntu ou Debian. Aqui é ${PRETTY_NAME:-outro sistema}." ;; esac
: >"$LOG"; chmod 600 "$LOG"
export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a
rodar "Preparando a instalação" apt-get update
rodar "Ferramentas básicas" apt-get install -y curl unzip ca-certificates iproute2 cron
IP=$(curl -4 -s -m 8 https://api.ipify.org || true)
[[ "$IP" =~ ^[0-9.]+$ ]] || IP=$(hostname -I 2>/dev/null | awk '{print $1}')
PORTA_SSH=$(printf %s "${SSH_CONNECTION:-}" | awk '{print $4}'); PORTA_SSH=${PORTA_SSH:-22}

# ---------- o zip ----------
conferir_zip() {
  local l; [ -f "$1" ] || { PROBLEMA="Não achei o arquivo $1."; return 1; }
  l=$(unzip -Z1 "$1" 2>/dev/null) || { PROBLEMA="Este arquivo não é um zip válido. O envio pode ter sido cortado."; return 1; }
  if ! grep -qx tipobox/bootstrap.php <<<"$l"; then PROBLEMA="Este zip não é de um site TipoBox."; return 1; fi
  if ! grep -qx index.php <<<"$l" || ! grep -qx tema/rotas.php <<<"$l" || ! grep -qx tipobox/vendor/autoload.php <<<"$l"; then
    PROBLEMA="Este zip é de atualização, não traz o site completo. Na central, use Gerar zip."; return 1; fi
  if ! grep -qx instalacao.json <<<"$l" && ! grep -qx instalar.php <<<"$l"; then
    PROBLEMA="Este zip é de atualização, falta o instalador. Na central, use Gerar zip."; return 1; fi
}

baixar_link() {
  [[ "$1" =~ ^https?:// ]] || { PROBLEMA="O link precisa começar com https://"; return 1; }
  ZIP=$(mktemp /tmp/tipobox-XXXXXX.zip); APAGAR_ZIP=$ZIP
  info "Baixando…"
  curl -fL -m 900 --progress-bar -o "$ZIP" "$1" || { PROBLEMA="Não consegui baixar deste link."; return 1; }
}

esperar_envio() {
  local pasta quem f a b marca
  quem=${SUDO_USER:-root}; pasta=$(getent passwd "$quem" | cut -d: -f6); marca=$(mktemp)
  titulo "Envie o zip do seu computador"
  info "Abra outro terminal no seu computador, na pasta do zip, e rode:"
  printf '\n    %sscp%s site.zip %s@%s:%s/%s\n\n' "$F" "$([ "$PORTA_SSH" = 22 ] || printf ' -P %s' "$PORTA_SSH")" "$quem" "$IP" "$pasta" "$N"
  info "Troque site.zip pelo nome do arquivo. Vou continuar sozinho quando ele chegar."
  while :; do
    f=$(find "$pasta" -maxdepth 1 -name '*.zip' -newercm "$marca" 2>/dev/null | head -1)
    if [ -n "$f" ]; then
      a=$(stat -c %s "$f"); sleep 2; b=$(stat -c %s "$f")
      if [ "$a" = "$b" ] && conferir_zip "$f"; then rm -f "$marca"; ZIP=$f; feito "Chegou: $(basename "$f")"; return 0; fi
    fi
    sleep 2
  done
}

APAGAR_ZIP="" PROBLEMA=""
trap 'printf "\e[?25h"; [ -z "$APAGAR_ZIP" ] || rm -f "$APAGAR_ZIP"; [ -z "${TMP_SITE:-}" ] || rm -rf "$TMP_SITE"' EXIT
if [ -n "$LINK" ]; then baixar_link "$LINK" || parar "$PROBLEMA"; fi
if [ -n "$ZIP" ]; then conferir_zip "$ZIP" || parar "$PROBLEMA"; fi
while [ -z "$ZIP" ]; do
  [ -z "$SIM" ] || parar "Informe --zip= ou --link=."
  ACHADOS=(); for f in ./*.zip; do conferir_zip "$f" && ACHADOS+=("$f"); done
  OPS=(); for f in ${ACHADOS[@]+"${ACHADOS[@]}"}; do OPS+=("Usar $(basename "$f"), que já está aqui"); done
  escolher "Onde está o zip do site?" 0 ${OPS[@]+"${OPS[@]}"} "No meu computador, quero enviar agora" "Num link para baixar"
  if [ "$RESP" -lt "${#ACHADOS[@]}" ]; then ZIP=${ACHADOS[$RESP]}
  elif [ "$RESP" = "${#ACHADOS[@]}" ]; then esperar_envio
  else perguntar "Qual é o link?" "Precisa baixar direto, sem página no meio"; baixar_link "$RESP" && conferir_zip "$ZIP" || { info "$PROBLEMA"; ZIP=""; }
  fi
done
ZIP=$(readlink -f "$ZIP")

# ---------- escolhas ----------
OCUPA=$(ss -Hltnp 'sport = :80' 2>/dev/null | grep -oE '"[^"]+"' | head -1 | tr -d '"')
case "$OCUPA" in
  ""|nginx|apache2) ;;
  *) parar "A porta 80 já está em uso por \"$OCUPA\". Desligue esse programa ou use outra VPS." ;;
esac
if [ -z "$WEB" ]; then
  if [ -n "$SIM" ]; then WEB=$([ "$OCUPA" = apache2 ] && echo apache || echo nginx)
  elif [ -n "$OCUPA" ]; then
    WEB=$([ "$OCUPA" = apache2 ] && echo apache || echo nginx)
    titulo "Servidor web"; info "O $WEB já roda nesta VPS, vou usar ele."
  else
    escolher "Qual servidor web você quer usar?" 0 "Nginx   (mais leve, recomendado)" "Apache"
    [ "$RESP" = 0 ] && WEB=nginx || WEB=apache
  fi
fi
case "$WEB" in nginx|apache) ;; *) parar "Use --web=nginx ou --web=apache." ;; esac
if { [ "$OCUPA" = nginx ] && [ "$WEB" = apache ]; } || { [ "$OCUPA" = apache2 ] && [ "$WEB" = nginx ]; }; then
  parar "Esta VPS já usa o $OCUPA na porta 80. Escolha ele, ou desligue antes."
fi

limpar_dominio() { printf %s "$1" | tr 'A-Z' 'a-z' | sed -E 's#^https?://##; s#/.*$##; s#^www\.##'; }
while :; do
  if [ -z "$TEM_DOMINIO" ]; then
    [ -z "$SIM" ] || parar "Informe --dominio= (vazio para abrir pelo IP)."
    perguntar "Qual é o domínio do site?" "Ex.: minhaloja.com.br. Deixe vazio para testar pelo IP ($IP), sem HTTPS"; DOMINIO=$RESP
  fi
  DOMINIO=$(limpar_dominio "$DOMINIO")
  [ -z "$DOMINIO" ] || [[ "$DOMINIO" =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z0-9-]{2,}$ ]] && break
  [ -z "$SIM" ] || parar "Domínio inválido: $DOMINIO"
  info "Domínio inválido: $DOMINIO"; TEM_DOMINIO=""
done

CHAVE=${DOMINIO:-site-ip}; NOME=$(printf %s "$CHAVE" | tr -c 'a-z0-9-' '-'); RAIZ=/var/www/$CHAVE
RESUMO=$(printf %s "$CHAVE" | sha1sum | cut -c1-10); USUARIO=tb-$RESUMO
EXISTE=""; [ ! -f "$RAIZ/config.php" ] || EXISTE=1
# Instalação que parou no meio: os arquivos vieram do zip, mas o site ainda não tinha sido aberto
PELA_METADE=""; [ -n "$EXISTE" ] || [ ! -f "$RAIZ/tipobox/VERSION" ] || PELA_METADE=1
[ -n "$EXISTE$PELA_METADE" ] || [ ! -e "$RAIZ" ] || [ -z "$(ls -A "$RAIZ" 2>/dev/null)" ] || parar "A pasta $RAIZ já existe e não é um site TipoBox. Não vou mexer nela."

perguntar_senha() { titulo "$1"; printf '  %sNão aparece enquanto você digita%s\n  › ' "$C" "$N"; IFS= read -rs RESP <&3 || parar "O terminal fechou."; echo; }
dados_do_banco() {
  while :; do perguntar "Endereço do banco" "Ex.: localhost, ou o que o seu provedor informou"; DB_HOST=$RESP; [ -z "$DB_HOST" ] || break; done
  perguntar "Porta" "Vazio usa 3306"; DB_PORTA=${RESP:-3306}
  while :; do perguntar "Nome do banco" "Ele já precisa existir, de preferência vazio"; DB_NOME=$RESP; [ -z "$DB_NOME" ] || break; done
  while :; do perguntar "Usuário do banco"; DB_USUARIO=$RESP; [ -z "$DB_USUARIO" ] || break; done
  perguntar_senha "Senha do banco"; DB_SENHA=$RESP
}
if [ -z "$EXISTE" ]; then
  if [ -z "$BANCO" ]; then
    if [ -n "$SIM" ]; then BANCO=sqlite; else
      escolher "Qual banco de dados?" 0 "SQLite    (um arquivo, sem nada para cuidar, recomendado)" "MariaDB   (compatível com MySQL; eu instalo e crio o banco aqui)" "MySQL ou MariaDB que eu já tenho"
      case "$RESP" in 0) BANCO=sqlite ;; 1) BANCO=mariadb ;; 2) BANCO=externo ;; esac
    fi
  fi
  case "$BANCO" in sqlite|mariadb) ;;
    externo) [ -n "$DB_HOST" ] || { [ -z "$SIM" ] || parar "Informe --db-host, --db-nome e --db-usuario."; dados_do_banco; } ;;
    *) parar "Use --banco=sqlite, mariadb ou externo." ;;
  esac
  if [ "$BANCO" != sqlite ] && ! grep -qF "\$dados['db']" <<<"$(unzip -p "$ZIP" tipobox/src/Instalador.php)"; then
    parar "Este zip é de uma versão que só instala com SQLite. Gere o zip de novo na central, ou escolha SQLite."
  fi
fi

bit() { [ "$1" = nao ] && echo 0 || echo 1; }
if [ -z "$SIM" ]; then
  if [ -n "$DOMINIO" ]; then
    marcar "O que mais você quer?" "$(bit "$HTTPS")|HTTPS grátis (Let's Encrypt), com renovação automática" "$([ "$WWW" = sim ] && echo 1 || echo 0)|Abrir também por www.$DOMINIO" \
      "$(bit "$BACKUP")|Backup diário do conteúdo, guardando 7 dias" "$(bit "$FIREWALL")|Firewall liberando só SSH e o site"
    HTTPS=${MARCAS[0]} WWW=${MARCAS[1]} BACKUP=${MARCAS[2]} FIREWALL=${MARCAS[3]}
  else
    marcar "O que mais você quer?" "$(bit "$BACKUP")|Backup diário do conteúdo, guardando 7 dias" "$(bit "$FIREWALL")|Firewall liberando só SSH e o site"
    HTTPS=0 WWW=0 BACKUP=${MARCAS[0]} FIREWALL=${MARCAS[1]}
  fi
else
  HTTPS=$(bit "$HTTPS"); WWW=$([ "$WWW" = sim ] && echo 1 || echo 0); BACKUP=$(bit "$BACKUP"); FIREWALL=$(bit "$FIREWALL")
  [ -n "$DOMINIO" ] || HTTPS=0 WWW=0
fi

NOMES=("$DOMINIO"); [ "$WWW" = 0 ] || NOMES+=("www.$DOMINIO")
# O certificado só sai se o domínio já apontar para cá
while [ "$HTTPS" = 1 ]; do
  FORA=""
  for n in "${NOMES[@]}"; do grep -qxF "$IP" <<<"$(getent ahostsv4 "$n" | awk '{print $1}')" || FORA="$FORA $n"; done
  [ -n "$FORA" ] || break
  [ -z "$SIM" ] || break
  titulo "O domínio ainda não aponta para esta VPS"
  info "Falta:$FORA"
  info "No painel onde você comprou o domínio, crie um registro A apontando para $IP. Pode levar alguns minutos."
  escolher "E agora?" 0 "Já apontei, conferir de novo" "Continuar sem HTTPS por enquanto" "Tentar o HTTPS mesmo assim (ex.: uso Cloudflare)"
  case "$RESP" in 1) HTTPS=0 ;; 2) break ;; esac
done
if [ "$HTTPS" = 1 ] && [ -z "$EMAIL" ] && [ -z "$SIM" ]; then
  perguntar "Seu e-mail, para o Let's Encrypt avisar se o certificado for vencer" "Opcional. Ao continuar, você aceita os termos em letsencrypt.org/repository"; EMAIL=$RESP
fi

versao_php() { apt-cache policy php-fpm | sed -nE 's/.*(Candidate|Candidato): ([0-9]+:)?([0-9]+\.[0-9]+).*/\3/p'; }
export LC_ALL=C.UTF-8
PHPV=$(versao_php); EXTRA_PHP=""
if [ -z "$PHPV" ] || ! dpkg --compare-versions "$PHPV" ge 8.2; then
  [ "$ID" = ubuntu ] || parar "O PHP deste Debian é antigo (${PHPV:-nenhum}). Use Debian 12 ou mais novo."
  PHPV=8.4 EXTRA_PHP=1
fi

sn() { [ "$1" = 1 ] && echo sim || echo não; }
titulo "Confira"
info "Site:      ${DOMINIO:-http://$IP}$([ "$WWW" = 1 ] && echo " e www.$DOMINIO")"
info "Arquivo:   $(basename "$ZIP")$([ -z "$EXISTE" ] || echo " (não será usado: este site já existe, o conteúdo fica)")"
info "Servidor:  $WEB com PHP $PHPV$([ -z "$EXTRA_PHP" ] || echo " (do repositório ppa:ondrej/php, o do sistema é antigo)")"
case "$BANCO" in "") info "Banco:     o que o site já usa" ;; sqlite) info "Banco:     SQLite" ;; mariadb) info "Banco:     MariaDB, instalado aqui" ;; externo) info "Banco:     $DB_NOME em $DB_HOST:$DB_PORTA" ;; esac
info "HTTPS:     $(sn "$HTTPS")   Backup: $(sn "$BACKUP")   Firewall: $(sn "$FIREWALL")"
info "Pasta:     $RAIZ"
if [ -z "$SIM" ]; then escolher "Posso instalar?" 0 "Sim, instalar" "Não, sair"; [ "$RESP" = 0 ] || { info "Nada foi instalado."; exit 0; }; fi

# ---------- instalar ----------
titulo "Instalando"
if [ -n "$EXTRA_PHP" ]; then
  rodar "Repositório do PHP" bash -c 'apt-get install -y software-properties-common && add-apt-repository -y ppa:ondrej/php && apt-get update'
fi
rodar "PHP $PHPV" apt-get install -y "php$PHPV"-{fpm,cli,sqlite3,mysql,mbstring,zip,curl,xml,intl}
if [ "$WEB" = nginx ]; then rodar "Nginx" apt-get install -y nginx; else
  rodar "Apache" apt-get install -y apache2
  rodar "Módulos do Apache" a2enmod proxy_fcgi setenvif rewrite headers
fi
PHP=php$PHPV

# ---------- banco ----------
testar_banco() {
  DB_HOST=$DB_HOST DB_PORTA=$DB_PORTA DB_NOME=$DB_NOME DB_USUARIO=$DB_USUARIO DB_SENHA=$DB_SENHA "$PHP" -r '
    try { new PDO("mysql:host=".getenv("DB_HOST").";port=".getenv("DB_PORTA").";dbname=".getenv("DB_NOME"), getenv("DB_USUARIO"), getenv("DB_SENHA"), [PDO::ATTR_TIMEOUT => 8]); }
    catch (PDOException $e) { echo $e->getMessage(), "\n"; exit(1); }'
}
criar_banco() {
  local cli; cli=$(command -v mariadb || command -v mysql) || return 1
  DB_HOST=localhost DB_PORTA=3306 DB_NOME=tb_$RESUMO DB_USUARIO=tb_$RESUMO
  DB_SENHA=$(head -c 24 /dev/urandom | base64 | tr -d '/+=')
  "$cli" <<SQL
CREATE DATABASE IF NOT EXISTS $DB_NOME CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$DB_USUARIO'@'localhost' IDENTIFIED BY '$DB_SENHA';
ALTER USER '$DB_USUARIO'@'localhost' IDENTIFIED BY '$DB_SENHA';
GRANT ALL PRIVILEGES ON $DB_NOME.* TO '$DB_USUARIO'@'localhost';
SQL
}
if [ "$BANCO" = mariadb ]; then
  if ! command -v mariadbd >/dev/null && ! command -v mysqld >/dev/null; then
    [ -z "$(ss -Hltn 'sport = :3306')" ] || parar "Outro programa já usa a porta 3306. Rode de novo e escolha o banco que você já tem."
    rodar "MariaDB" apt-get install -y mariadb-server
  fi
  if [ -e /etc/init.d/mariadb ] || [ -e /lib/systemd/system/mariadb.service ]; then rodar "Ligando o MariaDB" servico enable mariadb; else rodar "Ligando o MySQL" servico enable mysql; fi
  rodar "Criando o banco do site" criar_banco
  rodar "Testando o banco" testar_banco
elif [ "$BANCO" = externo ]; then
  [ "$BACKUP" = 0 ] || rodar "Cliente do banco, para o backup" apt-get install -y mariadb-client
  until ERRO=$(testar_banco 2>&1); do
    info "$VM✗$N O banco recusou a conexão: $ERRO"
    [ -z "$SIM" ] || parar "Confira os dados do banco."
    dados_do_banco
  done
  feito "Conexão com o banco"
fi

# Cada site roda com um usuário próprio: um não lê os arquivos do outro
id "$USUARIO" >/dev/null 2>&1 || rodar "Usuário do site" useradd --system --home-dir "$RAIZ" --no-create-home --shell /usr/sbin/nologin "$USUARIO"
SOQUETE=/run/php/tipobox-$NOME.sock
cat >"/etc/php/$PHPV/fpm/pool.d/tipobox-$NOME.conf" <<FIM
[$NOME]
user = $USUARIO
group = $USUARIO
listen = $SOQUETE
listen.owner = www-data
listen.group = www-data
pm = ondemand
pm.max_children = 10
pm.process_idle_timeout = 30s
php_admin_value[upload_max_filesize] = 70M
php_admin_value[post_max_size] = 72M
php_admin_value[memory_limit] = 256M
php_admin_value[max_execution_time] = 300
php_admin_flag[expose_php] = off
FIM

if [ -z "$EXISTE" ]; then
  TMP_SITE=$(mktemp -d /var/www/.tipobox-XXXXXX)
  rodar "Extraindo o site" unzip -qo "$ZIP" -d "$TMP_SITE"
else
  TMP_SITE=""
fi

# Endereço certo no tipobox.json (links, SEO e imagem das redes sociais)
ESQUEMA=$([ "$HTTPS" = 1 ] && echo https || echo http)
ajustar_url() {
  "$PHP" -r '$f=$argv[1]; $j=json_decode(file_get_contents($f), true, 64, JSON_THROW_ON_ERROR); $j["site"]["url"]=$argv[2]; file_put_contents($f, json_encode($j, JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES)."\n");' "$1/tipobox.json" "$2"
}
# Sem HTTPS, o .htaccess não pode mandar todo mundo para https
ajustar_htaccess() {
  local h=$1/.htaccess o=$1/.htaccess.original
  [ -f "$h" ] || return 0
  [ -f "$o" ] || cp "$h" "$o"
  if [ "$ESQUEMA" = https ]; then cp "$o" "$h"; else sed '/# Sempre https/,/R=302\]/d' "$o" >"$h"; fi
}
arrumar() { ajustar_url "$1" "$ESQUEMA://${DOMINIO:-$IP}" && ajustar_htaccess "$1"; }
ALVO=${TMP_SITE:-$RAIZ}

# Conta (se o zip não trouxe uma) e banco vão no instalacao.json: a primeira visita lê, instala e apaga
if [ -z "$EXISTE" ]; then
  CONTA="" SENHA=""
  if [ ! -f "$ALVO/instalacao.json" ]; then
    [ -z "$SIM" ] || parar "Este zip não traz a conta de acesso. Rode sem --sim."
    while :; do perguntar "E-mail para entrar no painel"; CONTA=$RESP; [[ "$CONTA" == *@*.* ]] && break; done
    while :; do perguntar_senha "Senha do painel, com pelo menos 8 caracteres"; SENHA=$RESP; [ "${#SENHA}" -ge 8 ] && break; done
  fi
  preparar_instalacao() {
    umask 077
    BANCO=$BANCO DB_HOST=$DB_HOST DB_PORTA=$DB_PORTA DB_NOME=$DB_NOME DB_USUARIO=$DB_USUARIO DB_SENHA=$DB_SENHA CONTA=$CONTA SENHA=$SENHA "$PHP" -r '
      $f = $argv[1]; $e = fn ($c) => (string) getenv($c);
      $j = is_file($f) ? json_decode(file_get_contents($f), true, 16, JSON_THROW_ON_ERROR) : ["admin" => ["email" => $e("CONTA"), "nome" => "Admin", "senha_hash" => password_hash($e("SENHA"), PASSWORD_DEFAULT)]];
      if ($e("BANCO") !== "sqlite") $j["db"] = ["driver" => "mysql", "host" => $e("DB_HOST"), "porta" => (int) $e("DB_PORTA"), "nome" => $e("DB_NOME"), "usuario" => $e("DB_USUARIO"), "senha" => $e("DB_SENHA")];
      file_put_contents($f, json_encode($j, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));' "$ALVO/instalacao.json"
    local r=$?; umask 022; return $r
  }
  rodar "Conta e banco" preparar_instalacao
fi
rodar "Endereço do site" arrumar "$ALVO"
permissoes() {
  chown -R "$USUARIO:$USUARIO" "$1" && chmod 755 "$1" || return 1
  local f; for f in config.php instalacao.json conteudo.json; do [ ! -f "$1/$f" ] || chmod 600 "$1/$f" || return 1; done
  mkdir -p "$1/dados" "$1/cache" "$1/uploads" && chown "$USUARIO:$USUARIO" "$1/dados" "$1/cache" "$1/uploads" && chmod 700 "$1/dados" "$1/cache"
}
rodar "Permissões" permissoes "$ALVO"

IPV6=""; [ ! -s /proc/net/if_inet6 ] || IPV6=1
if [ "$WEB" = nginx ]; then
  PADRAO=""; [ -n "$DOMINIO" ] || { PADRAO=" default_server"; rm -f /etc/nginx/sites-enabled/default; }
  cat >"/etc/nginx/sites-available/tipobox-$NOME" <<FIM
# TipoBox: $CHAVE (feito pelo instalar-vps.sh; faz o mesmo que o .htaccess faz no Apache)
server {
    listen 80$PADRAO;
$([ -z "$IPV6" ] || echo "    listen [::]:80$PADRAO;")
    server_name ${DOMINIO:-_}$([ "$WWW" = 0 ] || echo " www.$DOMINIO");
    root $RAIZ;
    index index.php;
    client_max_body_size 72m;
    server_tokens off;

    location ^~ /.well-known/ { try_files \$uri =404; }

    # Segredos e internos nunca são servidos
    location ~ ^/(config\.php|tipobox\.json|instalacao\.json|conteudo\.json|conteudo-inicial\.json|instalar\.php|tb-implantar\.php|cache|dados|tipobox|backup)(/|\$) { return 403; }
    location ~ /\. { return 403; }

    # Arquivos enviados: só leitura, nada é executado
    location ^~ /uploads/ { try_files \$uri =404; }

    # Painel
    location ^~ /tb-admin { try_files \$uri /tb-admin/index.html; }

    location / { try_files \$uri /index.php\$is_args\$args; }
    location = /index.php {
        include fastcgi_params;
        fastcgi_param SCRIPT_FILENAME \$document_root/index.php;
        fastcgi_param HTTP_PROXY "";
        fastcgi_read_timeout 300s;
        fastcgi_pass unix:$SOQUETE;
    }
    location ~ \.php\$ { return 403; }
}
FIM
  ln -sfn "/etc/nginx/sites-available/tipobox-$NOME" "/etc/nginx/sites-enabled/tipobox-$NOME"
  TESTE=(nginx -t) SERVICO=nginx
else
  [ -n "$DOMINIO" ] || a2dissite 000-default >>"$LOG" 2>&1 || true
  cat >"/etc/apache2/sites-available/tipobox-$NOME.conf" <<FIM
# TipoBox: $CHAVE (feito pelo instalar-vps.sh)
<VirtualHost *:80>
    ServerName ${DOMINIO:-$IP}
$([ "$WWW" = 0 ] || echo "    ServerAlias www.$DOMINIO")
    DocumentRoot $RAIZ
    ProxyTimeout 300
    <Directory $RAIZ>
        AllowOverride All
        Options FollowSymLinks
        Require all granted
    </Directory>
    <FilesMatch "\.php\$">
        SetHandler "proxy:unix:$SOQUETE|fcgi://tipobox-$NOME"
    </FilesMatch>
    # Arquivos enviados: nada é executado. Internos: fechados mesmo se o .htaccess sumir
    <DirectoryMatch "^$RAIZ/uploads/">
        <FilesMatch "\.(php[0-9]?|phtml|phar)\$">
            Require all denied
        </FilesMatch>
    </DirectoryMatch>
    <DirectoryMatch "^$RAIZ/(dados|cache|tipobox|backup)(/|\$)">
        Require all denied
    </DirectoryMatch>
</VirtualHost>
FIM
  rodar "Ativando o site" a2ensite "tipobox-$NOME"
  TESTE=(apache2ctl configtest) SERVICO=apache2
fi
rodar "Conferindo a configuração" "${TESTE[@]}"
if [ -n "$TMP_SITE" ]; then
  if [ -n "$PELA_METADE" ]; then
    # Guarda em vez de apagar: pode ser um zip que a pessoa extraiu à mão
    VELHA=/var/backups/tipobox/incompleto-$NOME-$(date +%Y%m%d%H%M%S)
    install -d -m 700 /var/backups/tipobox "$VELHA"
    rodar "Guardando a instalação incompleta" mv "$RAIZ" "$VELHA/"
  fi
  [ ! -d "$RAIZ" ] || rmdir "$RAIZ" || parar "A pasta $RAIZ não está vazia."
  rodar "Colocando o site no lugar" mv "$TMP_SITE" "$RAIZ"; TMP_SITE=""
fi
rodar "Ligando o PHP" servico enable "php$PHPV-fpm"
ligar_php() {
  local s="/run/php/tipobox-$NOME.sock"
  rm -f "$s"; servico restart "php$PHPV-fpm" || true
  for _ in 1 2 3 4 5; do
    for _ in 1 2 3; do [ ! -S "$s" ] || return 0; sleep 1; done
    servico start "php$PHPV-fpm" || true
  done
  echo "O PHP não abriu $s"; return 1
}
rodar "Recarregando o PHP" ligar_php
rodar "Ligando o $WEB" servico enable "$SERVICO"
rodar "Recarregando o $WEB" servico reload "$SERVICO"

if [ "$FIREWALL" = 1 ]; then
  firewall() {
    apt-get install -y ufw && ufw allow "$PORTA_SSH/tcp" && ufw allow 80/tcp && ufw allow 443/tcp || return 1
    local p; for p in $(ss -Hltnp 2>/dev/null | grep '"sshd"' | awk '{print $4}' | sed 's/.*://' | sort -u); do ufw allow "$p/tcp" || return 1; done
    ufw --force enable
  }
  # Algumas VPS baratas não deixam ligar firewall: avisa e segue com o site
  printf '  … Firewall'
  if firewall >>"$LOG" 2>&1; then printf '\r\e[2K'; feito "Firewall (SSH na porta $PORTA_SSH, 80 e 443)"
  else printf '\r\e[2K'; info "$VM✗$N O firewall não ligou nesta VPS. O site segue sem ele; use o do seu provedor."; ufw --force disable >>"$LOG" 2>&1 || true; fi
fi

SEM_HTTPS=""
if [ "$HTTPS" = 1 ]; then
  rodar "Certbot" apt-get install -y certbot "python3-certbot-$WEB"
  DS=(); for n in "${NOMES[@]}"; do DS+=(-d "$n"); done
  if [ -n "$EMAIL" ]; then CONTATO=(-m "$EMAIL"); else CONTATO=(--register-unsafely-without-email); fi
  printf '  … Certificado HTTPS'
  # shellcheck disable=SC2086
  if certbot "--$WEB" "${DS[@]}" "${CONTATO[@]}" --agree-tos -n --redirect --expand --keep-until-expiring ${TIPOBOX_CERTBOT:-} >>"$LOG" 2>&1; then
    printf '\r\e[2K'; feito "Certificado HTTPS"
  else
    printf '\r\e[2K'; info "$VM✗$N O certificado não saiu. O site fica sem HTTPS por enquanto."
    SEM_HTTPS=1 ESQUEMA=http
    rodar "Ajustando o site para http" arrumar "$RAIZ"; chown "$USUARIO:$USUARIO" "$RAIZ/tipobox.json" "$RAIZ/.htaccess" 2>/dev/null
    servico reload "$SERVICO" >>"$LOG" 2>&1
  fi
fi

# ---------- primeira visita e conferência ----------
ANFITRIAO=${DOMINIO:-$IP}; PORTA=$([ "$ESQUEMA" = https ] && echo 443 || echo 80)
visitar() { curl -s -k -m 60 -o "${2:-/dev/null}" -w '%{http_code}' --resolve "$ANFITRIAO:$PORTA:127.0.0.1" "$ESQUEMA://$ANFITRIAO$1"; }

RESPOSTA=$(mktemp)
abrir() { local c; for _ in 1 2 3 4 5; do c=$(visitar / "$RESPOSTA"); [ "$c" != 200 ] || return 0; sleep 2; done; echo "A página inicial respondeu $c"; head -c 400 "$RESPOSTA"; tail -n 5 "/var/log/$SERVICO/error.log" 2>/dev/null; return 1; }
rodar "Abrindo o site pela primeira vez" abrir
[ -f "$RAIZ/config.php" ] && chmod 600 "$RAIZ/config.php"
rm -f "$RESPOSTA" "$RAIZ/instalar.php" "$RAIZ/instalacao.json" "$RAIZ/conteudo.json"
painel() { [ "$(visitar /tb-admin/)" = 200 ] && [ "$(visitar /api/sessao)" = 200 ]; }
rodar "Conferindo o painel" painel
for p in /config.php /dados/site.sqlite /tipobox.json /tipobox/VERSION /tipobox/src/App.php /cache/ /tema/rotas.php /.htaccess /.htaccess.original; do
  c=$(visitar "$p")
  case "$c" in 403|404) ;; *)
    rm -f "/etc/nginx/sites-enabled/tipobox-$NOME" "/etc/apache2/sites-enabled/tipobox-$NOME"*.conf; servico reload "$SERVICO" >>"$LOG" 2>&1
    parar "O arquivo $p ficou aberto na internet (resposta $c). Tirei o site do ar por segurança." ;;
  esac
done
feito "Banco, senhas e arquivos internos fechados"

if [ "$BACKUP" = 1 ]; then
  cat >"/etc/cron.daily/tipobox-$NOME" <<FIM
#!/bin/sh
# Backup diário de $CHAVE: banco, imagens, configuração e visual. Guarda 7 dias.
set -e
umask 077
D=/var/backups/tipobox/$CHAVE
T=\$(mktemp -d)
trap 'rm -rf "\$T"' EXIT
mkdir -p "\$D"
cd "$RAIZ"
$PHP -r '
  \$db = (require "config.php")["db"]; [, \$t] = \$argv;
  if (\$db["driver"] === "sqlite") { \$p = new PDO("sqlite:" . \$db["arquivo"]); \$p->exec("VACUUM INTO " . \$p->quote("\$t/site.sqlite")); exit; }
  \$q = fn (\$v) => "\"" . addcslashes(\$v, chr(34) . chr(92)) . "\"";
  file_put_contents("\$t/acesso.cnf", "[client]\nhost=" . \$q(\$db["host"]) . "\nport={\$db["porta"]}\nuser=" . \$q(\$db["usuario"]) . "\npassword=" . \$q(\$db["senha"]) . "\n");
  file_put_contents("\$t/nome", \$db["nome"]);
' "\$T"
if [ -f "\$T/acesso.cnf" ]; then
  "\$(command -v mariadb-dump || command -v mysqldump)" --defaults-extra-file="\$T/acesso.cnf" --single-transaction --no-tablespaces "\$(cat "\$T/nome")" >"\$T/banco.sql"
  B=banco.sql
else
  B=site.sqlite
fi
tar -czf "\$T/copia.tgz" -C "\$T" "\$B" -C "$RAIZ" config.php tipobox.json tema uploads
mv "\$T/copia.tgz" "\$D/\$(date +%F).tgz"
find "\$D" -name '*.tgz' -mtime +7 -delete
FIM
  chmod 755 "/etc/cron.daily/tipobox-$NOME"
  rodar "Primeiro backup" "/etc/cron.daily/tipobox-$NOME"
  servico enable cron >>"$LOG" 2>&1 || true
fi

titulo "Pronto"
info "Site:     $ESQUEMA://$ANFITRIAO"
info "Painel:   $ESQUEMA://$ANFITRIAO/tb-admin"
info "Pasta:    $RAIZ"
[ "$BACKUP" = 0 ] || info "Backups:  /var/backups/tipobox/$CHAVE"
[ -z "$SEM_HTTPS" ] || info "HTTPS:    confira se o domínio aponta para $IP e rode este instalador de novo. O conteúdo fica."
[ -n "$DOMINIO" ] && [ "$HTTPS" = 0 ] && info "HTTPS:    rode este instalador de novo com o domínio apontado para $IP. O conteúdo fica."
[ -n "$DOMINIO" ] || info "Sem HTTPS, senhas passam abertas pela rede. Use só para testar."
echo
exit 0
