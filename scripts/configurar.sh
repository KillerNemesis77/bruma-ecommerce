#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
if [ -e .env ]; then
  echo "Se conserva la configuración existente en .env."
  exit 0
fi
command -v openssl >/dev/null || { echo "Se requiere openssl para generar credenciales." >&2; exit 1; }
umask 077
admin=$(openssl rand -hex 16)
owner=$(openssl rand -hex 24)
db=$(openssl rand -hex 24)
migrator=$(openssl rand -hex 24)
set -C
cat >.env <<ENV
POSTGRES_PASSWORD=$owner
MIGRATION_PASSWORD=$migrator
DB_PASSWORD=$db
ADMIN_EMAIL=admin@bruma.test
ADMIN_PASSWORD=$admin
WEB_PORT=8080
DEMO_DATA=true
SECURE_COOKIE=false
ENV
echo "Se creó .env con contraseñas aleatorias. Mantenlo fuera de Git."
