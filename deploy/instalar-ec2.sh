#!/usr/bin/env bash
# Instalación en un servidor Ubuntu (por ejemplo, una instancia EC2). Uso: sudo bash deploy/instalar-ec2.sh <dominio> <correo>
# Requisitos previos: el proyecto clonado en /opt/inventapyme, el archivo .env creado y la base de datos (RDS o local) con schema.sql cargado.
# NOTA: este script no se probó en un servidor real; revíselo y ejecútelo paso a paso la primera vez.
set -euo pipefail
DOM="${1:?Indique el dominio}"; MAIL="${2:?Indique un correo para el certificado}"; APP=/opt/inventapyme
[ -f "$APP/.env" ] || { echo "Falta $APP/.env (copie .env.example y complételo)"; exit 1; }
apt-get update && apt-get install -y nginx certbot python3-certbot-nginx git curl mysql-client
curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y nodejs
npm install -g pm2
cd "$APP" && npm ci --omit=dev
NODE_ENV=production pm2 start deploy/ecosystem.config.js && pm2 save && pm2 startup systemd -u "${SUDO_USER:-ubuntu}" --hp "/home/${SUDO_USER:-ubuntu}" || true
sed "s/__DOMINIO__/$DOM/" deploy/nginx.conf > /etc/nginx/sites-available/inventapyme
ln -sf /etc/nginx/sites-available/inventapyme /etc/nginx/sites-enabled/inventapyme && rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
certbot --nginx -d "$DOM" -m "$MAIL" --agree-tos --no-eff-email -n --redirect
chmod +x deploy/respaldo.sh && (crontab -l 2>/dev/null; echo "0 2 * * * $APP/deploy/respaldo.sh >> /var/log/inventapyme-respaldo.log 2>&1") | crontab -
echo "Listo: https://$DOM  |  Verifique: curl https://$DOM/api/health"
