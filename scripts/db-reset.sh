#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ -f .env ]] || ./scripts/generate-env.sh
./scripts/generate-tls-certs.sh
docker compose down -v
docker compose up -d
echo "Waiting for MongoDB bootstrap to complete..."
for i in $(seq 1 90); do
  if docker logs lunflow-securedata-mongo 2>&1 | grep -q "Lunflow SecureData bootstrap complete"; then
    for j in $(seq 1 30); do
      docker exec lunflow-securedata-mongo mongosh --quiet --tls --tlsCAFile /etc/mongo-certs/ca.crt --eval "db.adminCommand('ping').ok" >/dev/null 2>&1 && break
      sleep 1
    done
    sleep 2
    echo "MongoDB ready."
    docker logs lunflow-securedata-mongo 2>&1 | grep -E '^(>>>|  [+~]|Collections|Indexes|Custom|Database users|Synthetic)'
    exit 0
  fi
  if docker logs lunflow-securedata-mongo 2>&1 | grep -qE 'TypeError|MongoServerError|Error:'; then
    echo "Bootstrap FAILED:"; docker logs lunflow-securedata-mongo 2>&1 | grep -vE '^\{"t"' | tail -20; exit 1
  fi
  sleep 2
done
echo "Timed out waiting for bootstrap"; exit 1
