#!/bin/bash
# Engega aquí mateix un Supabase de prova i hi fa el recorregut sencer amb navegadors de debò (prova.py).
#   ./banc.sh              base de dades neta, servidors i proves
#   ./banc.sh engega       només la base de dades neta i els servidors: el fòrum queda a http://localhost:8080
#   ./banc.sh atura        ho atura tot
#   CAPTURES=/tmp/cap ./banc.sh     a més, desa captures de cada pantalla
# Cal Linux x86-64 amb postgresql-16, node 20 o més nou, i python3 amb playwright i chromium. La resta s'ho baixa.
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd); ARREL=$(cd "$AQUI/../.." && pwd)
export BANC=${BANC:-/tmp/forum-banc} PGHOST=${BANC:-/tmp/forum-banc}/pg PGPORT=5544 DB=forum
export SECRET=super-secret-jwt-token-with-at-least-32-characters-long
AUTH=v2.201.0 REST=v14.5 DENO=v2.1.4 STORAGE=v1.112.54 BIN=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1)
mkdir -p "$BANC/pg"; cd "$BANC"

atura() { for p in porta gotrue postgrest deno storage; do [ -f $p.pid ] && kill "$(cat $p.pid)" 2>/dev/null || true; rm -f $p.pid; done; return 0; }
com_postgres() { if [ "$(id -u)" = 0 ]; then su postgres -c "$1"; else bash -c "$1"; fi; }
espera() { for _ in $(seq 60); do curl -sf -o /dev/null "$1" && return 0; sleep .25; done; echo "No respon: $1"; return 1; }
atura
if [ "${1:-}" = atura ]; then com_postgres "$BIN/pg_ctl -D $BANC/pg/dades -m fast stop" >/dev/null 2>&1 || true; echo "Aturat."; exit 0; fi

# ---------- Programes: els mateixos que fa servir Supabase ----------
[ -x gotrue/auth ] || { mkdir -p gotrue; curl -fsSL "https://github.com/supabase/auth/releases/download/$AUTH/auth-$AUTH-x86.tar.gz" | tar xz -C gotrue; }
[ -x postgrest ] || curl -fsSL "https://github.com/PostgREST/postgrest/releases/download/$REST/postgrest-$REST-linux-static-x86-64.tar.xz" | tar xJ
[ -x deno ] || { curl -fsSL -o deno.zip "https://github.com/denoland/deno/releases/download/$DENO/deno-x86_64-unknown-linux-gnu.zip"; unzip -qo deno.zip; rm deno.zip; }
# Storage no té cap programa fet: se'n baixa el codi. Demana Node 26 i npm 12, que surten d'npm; de les capçaleres per compilar fs-xattr en val qualsevol Node
[ -d n26 ] || { mkdir n26; echo '{"private":true}' > n26/package.json; (cd n26 && npm install --silent node@26 npm@12); }
N26="$BANC/n26/node_modules/node/bin:$BANC/n26/node_modules/.bin:$PATH"
[ -f storage/node_modules/fs-xattr/build/Release/xattr.node ] || {
  [ -d storage ] || git clone -q --depth 1 -b $STORAGE https://github.com/supabase/storage
  CAP=$(node -p 'require("path").resolve(process.execPath,"../..")')
  (cd storage && PATH=$N26 npm ci --ignore-scripts --no-audit --no-fund --silent && cd node_modules/fs-xattr && PATH=$N26 node "$BANC/n26/node_modules/npm/node_modules/node-gyp/bin/node-gyp.js" rebuild --nodedir="$CAP" > "$BANC/xattr.log" 2>&1)
}
[ -d node_modules/ws ] || { echo '{"private":true}' > package.json; npm install --silent ws pg; }

# ---------- Base de dades ----------
[ "$(id -u)" = 0 ] && chown -R postgres "$BANC/pg"
[ -d pg/dades ] || com_postgres "$BIN/initdb -D $BANC/pg/dades -U supabase_admin -A trust -E UTF8 --locale=C.UTF-8" > initdb.log
com_postgres "$BIN/pg_ctl -D $BANC/pg/dades status" > /dev/null 2>&1 || com_postgres "$BIN/pg_ctl -D $BANC/pg/dades -o '-p $PGPORT -k $BANC/pg -c wal_level=logical' -l $BANC/pg/log -w start" > /dev/null
S="psql -X -v ON_ERROR_STOP=1 -q -U supabase_admin"
$S -d postgres <<SQL
set client_min_messages = error;
drop database if exists $DB with (force); create database $DB template template0 encoding 'UTF8';
do \$\$ begin
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create role authenticator login noinherit; grant anon, authenticated, service_role to authenticator;
  create role supabase_auth_admin login createrole; create role postgres login createdb createrole replication bypassrls;
exception when duplicate_object then null; end \$\$;
do \$\$ begin create role supabase_storage_admin login createrole noinherit; exception when duplicate_object then null; end \$\$;
grant anon, authenticated, service_role to supabase_storage_admin; grant supabase_storage_admin to postgres;
SQL
# Com és un projecte acabat de crear, abans d'executar-hi res: «postgres» no és superusuari
$S -d $DB <<SQL
grant create, connect on database $DB to supabase_auth_admin, postgres;
create schema auth authorization supabase_auth_admin; alter role supabase_auth_admin in database $DB set search_path = 'auth';
create schema storage authorization supabase_storage_admin; grant create on database $DB to supabase_storage_admin; alter role supabase_storage_admin in database $DB set search_path = 'storage';
grant usage, create on schema public to postgres; grant usage on schema public to anon, authenticated, service_role;
create publication supabase_realtime; alter publication supabase_realtime owner to postgres;
alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant all on sequences to anon, authenticated, service_role;
SQL

# ---------- Entrada (GoTrue), configurada com diu README.md per al projecte de debò ----------
export GOTRUE_API_HOST=127.0.0.1 PORT=9999 API_EXTERNAL_URL=http://localhost:8080/auth/v1 GOTRUE_SITE_URL=http://localhost:8080 \
  GOTRUE_URI_ALLOW_LIST='http://localhost:8080/**' GOTRUE_DB_DRIVER=postgres GOTRUE_DB_NAMESPACE=auth \
  DATABASE_URL="postgres://supabase_auth_admin@localhost:$PGPORT/$DB?sslmode=disable" GOTRUE_DB_MIGRATIONS_PATH="$BANC/gotrue/migrations" \
  GOTRUE_JWT_SECRET=$SECRET GOTRUE_JWT_EXP="${JWT_EXP:-3600}" GOTRUE_JWT_AUD=authenticated GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated \
  GOTRUE_JWT_ADMIN_ROLES=service_role GOTRUE_DISABLE_SIGNUP="${ALTES_TANCADES:-true}" GOTRUE_EXTERNAL_EMAIL_ENABLED=true GOTRUE_MAILER_AUTOCONFIRM=false \
  GOTRUE_SMTP_HOST=127.0.0.1 GOTRUE_SMTP_PORT=2525 GOTRUE_SMTP_ADMIN_EMAIL=forum@step-quiz.net GOTRUE_SMTP_SENDER_NAME='Fòrum de problemes' \
  GOTRUE_SMTP_MAX_FREQUENCY=1s GOTRUE_RATE_LIMIT_EMAIL_SENT=1000 GOTRUE_MAILER_EXTERNAL_HOSTS=localhost,127.0.0.1 \
  GOTRUE_MAILER_TEMPLATES_RECOVERY=http://localhost:8080/__correu/contrasenya.html GOTRUE_MAILER_SUBJECTS_RECOVERY='La teva contrasenya del fòrum de problemes' \
  GOTRUE_MAILER_TEMPLATES_INVITE=http://localhost:8080/__correu/invitacio.html GOTRUE_MAILER_SUBJECTS_INVITE='Ja pots entrar al fòrum de problemes' \
  GOTRUE_EXTERNAL_GITLAB_ENABLED=true GOTRUE_EXTERNAL_GITLAB_CLIENT_ID=prova GOTRUE_EXTERNAL_GITLAB_SECRET=prova \
  GOTRUE_EXTERNAL_GITLAB_URL=http://localhost:9100 GOTRUE_EXTERNAL_GITLAB_REDIRECT_URI=http://localhost:8080/auth/v1/callback
gotrue/auth migrate > gotrue-migra.log 2>&1 || { tail -5 gotrue-migra.log; exit 1; }
$S -d $DB -c "grant usage on schema auth to postgres, anon, authenticated, service_role; grant all on all tables in schema auth to postgres; grant execute on all functions in schema auth to postgres, anon, authenticated, service_role"

# ---------- Storage, amb els fitxers en una carpeta. En engegar-se, crea les seves taules ----------
firma() { node -e 'const c=require("crypto"),b=(x)=>Buffer.from(x).toString("base64url"),s=b(`{"alg":"HS256","typ":"JWT"}`)+"."+b(`{"role":"${process.argv[1]}","exp":4000000000}`);console.log(s+"."+c.createHmac("sha256",process.env.SECRET).update(s).digest("base64url"))' "$1"; }
SERVEI=$(firma service_role); rm -rf fitxers; mkdir fitxers
(cd storage && PATH=$N26 SERVER_HOST=127.0.0.1 SERVER_PORT=5100 SERVER_ADMIN_PORT=5101 AUTH_JWT_SECRET=$SECRET AUTH_JWT_ALGORITHM=HS256 ANON_KEY=$(firma anon) SERVICE_KEY=$SERVEI \
  DATABASE_URL="postgres://supabase_storage_admin@127.0.0.1:$PGPORT/$DB" DB_INSTALL_ROLES=false DB_SUPER_USER=postgres STORAGE_BACKEND=file STORAGE_FILE_BACKEND_PATH="$BANC/fitxers" FILE_STORAGE_BACKEND_PATH="$BANC/fitxers" \
  STORAGE_S3_BUCKET=forum STORAGE_S3_REGION=local TENANT_ID=forum IMAGE_TRANSFORMATION_ENABLED=false PG_QUEUE_ENABLE=false S3_PROTOCOL_ENABLED=false \
  exec nohup node --import tsx src/start/server.ts > "$BANC/storage.log" 2>&1) & echo $! > storage.pid
espera http://127.0.0.1:5100/status || { tail -5 storage.log; exit 1; }
$S -d $DB -c "grant usage on schema storage to postgres, anon, authenticated, service_role; grant all on all tables in schema storage to postgres"

[ -n "${ABANS_SQL:-}" ] && $S -d $DB -c "$ABANS_SQL"
for f in "$ARREL"/sql/fase-${FASES:-*}.sql; do psql -X -v ON_ERROR_STOP=1 -q -U postgres -d $DB -f "$f"; done      # FASES=1 imita la web nova amb la base de dades vella

# ---------- Servidors ----------
MODULS="$BANC/package.json" nohup node "$AQUI/porta.mjs" > porta.log 2>&1 & echo $! > porta.pid
nohup gotrue/auth serve > gotrue.log 2>&1 & echo $! > gotrue.pid
printf 'db-uri = "postgres://authenticator@localhost:%s/%s"\ndb-schemas = "public"\ndb-anon-role = "anon"\ndb-max-rows = 1000\njwt-secret = "%s"\nserver-port = 3000\nserver-host = "127.0.0.1"\n' $PGPORT $DB $SECRET > postgrest.conf
nohup ./postgrest postgrest.conf > postgrest.log 2>&1 & echo $! > postgrest.pid
export CLAU_MARYAM=clau-de-prova-de-la-maryam-0123456789abcdef
SUPABASE_URL=http://localhost:8080 SUPABASE_SERVICE_ROLE_KEY=$SERVEI \
  nohup ./deno run --no-lock --allow-net --allow-env "$ARREL/supabase/functions/maryam/index.ts" > deno.log 2>&1 & echo $! > deno.pid
for _ in $(seq 60); do curl -s -o /dev/null http://127.0.0.1:8000/ && break; sleep .25; done
espera http://localhost:8080/ && espera http://127.0.0.1:9999/health && espera http://127.0.0.1:3000/
[ "${1:-}" = engega ] && { echo "El fòrum és a http://localhost:8080 (base de dades buida)."; exit 0; }
python3 "$AQUI/prova.py"
