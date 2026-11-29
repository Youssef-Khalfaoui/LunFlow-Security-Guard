#!/bin/bash
# =============================================================================
# Lunflow SecureData — MongoDB bootstrap
# Executed automatically by the official mongo image ONLY on first start
# (empty data volume), via /docker-entrypoint-initdb.d.
# Uses the root init account exclusively for provisioning. The application
# never uses root.
# =============================================================================
set -euo pipefail

SRC=/lunflow-db
run() {
  echo ">>> $1"
  mongosh --quiet \
    --username "$MONGO_INITDB_ROOT_USERNAME" \
    --password "$MONGO_INITDB_ROOT_PASSWORD" \
    --authenticationDatabase admin \
    --file "$SRC/$1"
}

run validators/collections.js
run indexes/indexes.js
run roles/create-roles.js
run users/create-users.js
run seed/01-business-data.js
run seed/02-app-users.js
run seed/03-application-roles.js
echo ">>> Lunflow SecureData bootstrap complete."
