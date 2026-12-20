#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
docker compose version >/dev/null
sh scripts/configurar.sh
docker compose config --quiet
docker compose up -d --build --wait --wait-timeout 180
port=${WEB_PORT:-$(sed -n 's/^WEB_PORT=//p' .env)}
echo "Tienda disponible en http://localhost:${port:-8080}"
echo "Consulta ADMIN_EMAIL y ADMIN_PASSWORD en .env para el primer acceso."
