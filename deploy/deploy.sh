#!/usr/bin/env bash
# Publica a Precificação (dish-wise-calc) na VPS.
# Uso: deploy/deploy.sh   (roda da raiz do repo ou de qualquer lugar)
#
# Na primeira vez cria /root/compose/dish-wise-calc/.env com segredos novos
# (APP_DOMAIN vem da variável de ambiente APP_DOMAIN, se passada).
# Migrações de supabase/migrations são aplicadas uma única vez cada
# (controle na tabela public._deploy_migrations).
set -euo pipefail
cd "$(dirname "$0")/.."

# Central de Ajuda: refaz imagens, Atlas e manual quando alguma tela mudou. Tela sem guia ou
# botão citado que sumiu barra a publicação (FORCAR=1 publica assim mesmo).
if ! npm run -s ajuda:conferir; then
  npm run -s ajuda || [ "${FORCAR:-}" = 1 ] || { echo "Ajuda com problemas (acima). Corrija src/ajuda ou scripts/ajuda, ou rode com FORCAR=1."; exit 1; }
fi

HOST=root@187.77.230.93
KEY=~/.ssh/vps_hostinger_mafraads
DIR=/root/compose/dish-wise-calc
SSH="ssh -i $KEY $HOST"

$SSH "mkdir -p $DIR/web"
rsync -az --delete -e "ssh -i $KEY" \
  --exclude node_modules --exclude dist --exclude .git \
  --exclude .env --exclude .lovable \
  ./ "$HOST:$DIR/web/"

$SSH "APP_DOMAIN='${APP_DOMAIN:-}' bash -s" <<'REMOTE'
set -euo pipefail
DIR=/root/compose/dish-wise-calc
cd $DIR

if [ ! -f .env ]; then
  [ -n "$APP_DOMAIN" ] || { echo "Primeiro deploy: rode com APP_DOMAIN=<dominio> deploy/deploy.sh"; exit 1; }
  JWT_SECRET=$(openssl rand -hex 32)
  jwt() {
    python3 - "$JWT_SECRET" "$1" <<'PY'
import sys, json, hmac, hashlib, base64, time
b = lambda d: base64.urlsafe_b64encode(d).rstrip(b"=").decode()
secret, role = sys.argv[1], sys.argv[2]
h = b(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
p = b(json.dumps({"role": role, "iss": "supabase", "iat": int(time.time()), "exp": int(time.time()) + 10 * 365 * 86400}).encode())
s = b(hmac.new(secret.encode(), f"{h}.{p}".encode(), hashlib.sha256).digest())
print(f"{h}.{p}.{s}")
PY
  }
  (umask 077; cat > .env <<EOF
APP_DOMAIN=$APP_DOMAIN
POSTGRES_PASSWORD=$(openssl rand -hex 24)
JWT_SECRET=$JWT_SECRET
ANON_KEY=$(jwt anon)
SERVICE_ROLE_KEY=$(jwt service_role)
RESEND_API_KEY=
EOF
  )
  echo ".env criado"
fi
if [ -n "$APP_DOMAIN" ]; then sed -i "s/^APP_DOMAIN=.*/APP_DOMAIN=$APP_DOMAIN/" .env; fi
# O compose dá prioridade ao ambiente sobre o .env; daqui em diante vale o .env.
unset APP_DOMAIN

cp web/deploy/docker-compose.yml docker-compose.yml
mkdir -p volumes/api volumes/db
cp web/deploy/kong.yml volumes/api/kong.yml
# Scripts de inicialização do Postgres da Supabase (os mesmos do conexoes-wa)
[ -f volumes/db/roles.sql ] || cp /root/compose/conexoes-wa/volumes/db/*.sql volumes/db/
chmod 755 volumes volumes/db volumes/api; chmod 644 volumes/db/*.sql volumes/api/kong.yml

docker compose up -d db
until docker exec dwc_db pg_isready -U postgres -h localhost >/dev/null 2>&1; do sleep 2; done
until docker exec dwc_db psql -U supabase_admin -d postgres -tAc "select 1 from pg_namespace where nspname='auth'" 2>/dev/null | grep -q 1; do sleep 2; done

# GoTrue cria o schema auth na primeira subida; as migrações dependem de auth.users.
docker compose up -d auth
until [ "$(docker inspect -f '{{.State.Health.Status}}' dwc_auth)" = healthy ]; do sleep 2; done

PSQL="docker exec -i dwc_db psql -v ON_ERROR_STOP=1 -U supabase_admin -d postgres -q"
echo "create table if not exists public._deploy_migrations (name text primary key, applied_at timestamptz default now()); revoke all on public._deploy_migrations from anon, authenticated;" | $PSQL
for f in $(ls web/supabase/migrations/*.sql | sort); do
  n=$(basename "$f")
  if ! docker exec dwc_db psql -U supabase_admin -d postgres -tAc "select 1 from public._deploy_migrations where name='$n'" | grep -q 1; then
    echo "migração: $n"
    { echo "begin;"; cat "$f"; echo "insert into public._deploy_migrations(name) values ('$n'); commit;"; } | $PSQL
  fi
done
echo "notify pgrst, 'reload schema';" | $PSQL

docker compose up -d --build --remove-orphans
REMOTE
echo "Deploy feito: https://$($SSH "grep ^APP_DOMAIN= /root/compose/dish-wise-calc/.env | cut -d= -f2")"
