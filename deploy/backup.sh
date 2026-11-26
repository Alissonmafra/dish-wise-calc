#!/usr/bin/env bash
# Backup diário do banco da Precificação (auth + public), 14 dias de retenção.
# Instalado no cron da VPS: 15 3 * * * /root/compose/dish-wise-calc/web/deploy/backup.sh
set -euo pipefail
OUT=/root/backups/dish-wise-calc
mkdir -p "$OUT"
docker exec dwc_db pg_dump -U supabase_admin -d postgres -Fc -n public -n auth > "$OUT/dwc_$(date +%F).dump"
find "$OUT" -name 'dwc_*.dump' -mtime +14 -delete
