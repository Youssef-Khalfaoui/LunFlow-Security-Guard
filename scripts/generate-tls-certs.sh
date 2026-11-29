#!/usr/bin/env bash
# Generates a local CA and MongoDB server TLS certificate for Lunflow SecureData.
# Private keys are git-ignored. Run before `docker compose up`.
set -euo pipefail
cd "$(dirname "$0")/.."
CERT_DIR="database/certs"
mkdir -p "$CERT_DIR"

if [[ -f "$CERT_DIR/mongodb.pem" && -f "$CERT_DIR/ca.crt" && "${1:-}" != "--force" ]]; then
  echo "TLS certificates already exist in $CERT_DIR (use --force to regenerate)."
  exit 0
fi

# 1. Local Root CA
openssl genrsa -out "$CERT_DIR/ca.key" 2048 2>/dev/null
openssl req -x509 -new -nodes -key "$CERT_DIR/ca.key" -sha256 -days 365 \
  -subj "/C=TN/ST=Sfax/O=Lunflow SecureData Academic/CN=Lunflow-Local-CA" \
  -out "$CERT_DIR/ca.crt" 2>/dev/null

# 2. MongoDB Server Cert with SAN (localhost, 127.0.0.1, container name)
cat > "$CERT_DIR/server.ext" << 'EOF'
authorityKeyIdentifier=keyid,issuer
basicConstraints=CA:FALSE
keyUsage = digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = @alt_names

[alt_names]
DNS.1 = localhost
DNS.2 = lunflow-securedata-mongo
IP.1 = 127.0.0.1
EOF

openssl genrsa -out "$CERT_DIR/server.key" 2048 2>/dev/null
openssl req -new -key "$CERT_DIR/server.key" \
  -subj "/C=TN/ST=Sfax/O=Lunflow SecureData Academic/CN=127.0.0.1" \
  -out "$CERT_DIR/server.csr" 2>/dev/null
openssl x509 -req -in "$CERT_DIR/server.csr" -CA "$CERT_DIR/ca.crt" -CAkey "$CERT_DIR/ca.key" \
  -CAcreateserial -out "$CERT_DIR/server.crt" -days 365 -sha256 -extfile "$CERT_DIR/server.ext" 2>/dev/null

cat "$CERT_DIR/server.crt" "$CERT_DIR/server.key" > "$CERT_DIR/mongodb.pem"
rm -f "$CERT_DIR/server.csr" "$CERT_DIR/server.ext" "$CERT_DIR/ca.srl"
chmod 644 "$CERT_DIR/ca.crt" "$CERT_DIR/mongodb.pem"
chmod 600 "$CERT_DIR/ca.key" "$CERT_DIR/server.key"
echo "TLS certificates generated in $CERT_DIR (CA + MongoDB server PEM)."
