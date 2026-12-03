#!/usr/bin/env bash
# Respaldo diario de la base de datos. Programar con: crontab -e  ->  0 2 * * * /opt/inventapyme/deploy/respaldo.sh
# Opcional: exportar S3_BUCKET=nombre-del-bucket para copiar el respaldo a Amazon S3 (requiere AWS CLI configurado).
set -euo pipefail
APP="${APP_DIR:-/opt/inventapyme}"; DEST="${BACKUP_DIR:-/var/backups/inventapyme}"; mkdir -p "$DEST"
set -a; . "$APP/.env"; set +a
ARCH="$DEST/inventapyme_$(date +%F_%H%M).sql.gz"
MYSQL_PWD="${DB_PASS:-}" mysqldump -h "${DB_HOST:-localhost}" -u "${DB_USER:-root}" --single-transaction "${DB_NAME:-inventapyme}" | gzip > "$ARCH"
[ -s "$ARCH" ] || { echo "Respaldo vacío" >&2; exit 1; }
[ -n "${S3_BUCKET:-}" ] && aws s3 cp "$ARCH" "s3://$S3_BUCKET/respaldos/"
find "$DEST" -name 'inventapyme_*.sql.gz' -mtime +14 -delete
echo "Respaldo creado: $ARCH"
