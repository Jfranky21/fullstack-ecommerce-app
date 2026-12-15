#!/usr/bin/env bash
# Démarre PostgreSQL 16 avec SSL (exigé par db/index.js) et attend qu'il soit prêt.
set -euo pipefail
docker run -d --name pg -p 5432:5432 \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=ecommerce \
  postgres:16 -c ssl=on \
  -c ssl_cert_file=/etc/ssl/certs/ssl-cert-snakeoil.pem \
  -c ssl_key_file=/etc/ssl/private/ssl-cert-snakeoil.key
for i in $(seq 1 30); do
  if docker exec pg pg_isready -h 127.0.0.1 -U postgres; then
    exit 0
  fi
  sleep 2
done
echo "PostgreSQL n'a pas démarré à temps" >&2
exit 1
