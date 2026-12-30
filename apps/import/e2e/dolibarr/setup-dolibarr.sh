#!/usr/bin/env bash
# Enable Dolibarr modules + API key (expects web on :80, MariaDB on host :3306, DB dolidb).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
DOLI_URL="${DOLI_URL:-http://127.0.0.1}"
DB_USER="${DOLI_DB_USER:-dolidbuser}"
DB_PASS="${DOLI_DB_PASSWORD:-dolidbpass}"
DB_NAME="${DOLI_DB_NAME:-dolidb}"

if ! curl -sf -m3 "$DOLI_URL/" >/dev/null; then
  echo "setup-dolibarr: Dolibarr not reachable at $DOLI_URL" >&2
  exit 1
fi

sudo docker exec dolibarr-web-1 php -r '
define("NOCSRFCHECK",1); define("NOTOKENRENEWAL",1);
require "/var/www/html/master.inc.php";
require_once DOL_DOCUMENT_ROOT."/core/lib/admin.lib.php";
require_once DOL_DOCUMENT_ROOT."/user/class/user.class.php";
$mods=["modSociete","modProduct","modStock","modPropale","modCommande","modFacture","modFournisseur","modBanque","modApi"];
foreach($mods as $m){ activateModule($m); }
$user=new User($db); $user->fetch(1);
foreach($mods as $m){
  require_once DOL_DOCUMENT_ROOT."/core/modules/$m.class.php";
  $o=new $m($db);
  if(method_exists($o,"insert_permissions")) $o->insert_permissions($user,1);
}
' >/dev/null

APIKEY="${DOLI_API_KEY:-$(python3 -c 'import secrets; print(secrets.token_hex(16))')}"
sudo mariadb "$DB_NAME" -e "UPDATE llx_user SET api_key='${APIKEY}' WHERE login='admin';"
printf '%s\n' "$APIKEY" >"$ROOT/.dolibarr-api-key"
echo "setup-dolibarr: ok (api key in $ROOT/.dolibarr-api-key)"
curl -sf "$DOLI_URL/api/index.php/status" -H "DOLAPIKEY: $APIKEY" | jq -r '.success.dolibarr_version // .'