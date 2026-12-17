set -euo pipefail

CONFIG_DIR=/etc/payments-api
ENV_FILE="$CONFIG_DIR/api.env"
CA_FILE="$CONFIG_DIR/rds.pem"
CONTAINER_CA=/etc/ssl/rds.pem
CA_MOUNT="type=bind,source=$CA_FILE,target=$CONTAINER_CA,readonly"
CONTAINER=payments-api
PREVIOUS=payments-api-previous
SECRETS=(
  GATEWAY_PUBLIC_KEY
  GATEWAY_PRIVATE_KEY
  GATEWAY_INTEGRITY_SECRET
  GATEWAY_EVENTS_SECRET
  TRANSACTION_ACCESS_SECRET
)

read_secret() {
  aws ssm get-parameter --with-decryption --name "$PARAMETER_PATH/$1" \
    --query Parameter.Value --output text
}

extract_certificate() {
  local parts
  parts=$(mktemp -d)
  awk -v prefix="$parts/" '/BEGIN CERTIFICATE/ { n++ } n { print > (prefix n ".pem") }' "$1"
  for part in "$parts"/*.pem; do
    if [[ "$(openssl x509 -in "$part" -noout -subject)" == *"$DATABASE_CA"* ]]; then
      install -m 644 "$part" "$CA_FILE"
      rm -rf "$parts"
      return 0
    fi
  done
  echo "Certificate not found: $DATABASE_CA" >&2
  return 1
}

dnf install -y -q docker openssl
systemctl enable --now docker

install -d -m 755 "$CONFIG_DIR"
bundle=$(mktemp)
curl -fsS --retry 5 -o "$bundle" \
  "https://truststore.pki.rds.amazonaws.com/$AWS_DEFAULT_REGION/$AWS_DEFAULT_REGION-bundle.pem"
extract_certificate "$bundle"
rm -f "$bundle"

password=$(read_secret DATABASE_PASSWORD)
if [[ ! "$password" =~ ^[A-Za-z0-9]+$ ]]; then
  echo 'DATABASE_PASSWORD must be alphanumeric' >&2
  exit 1
fi
database="postgresql://$DATABASE_USER:$password@$DATABASE_HOST:5432/$DATABASE_NAME"
app_url="$database?sslmode=verify-full&sslrootcert=$CONTAINER_CA"
migrate_url="$database?sslmode=require&sslaccept=strict&sslcert=$CONTAINER_CA"

install -m 600 /dev/null "$ENV_FILE"
{
  echo NODE_ENV=production
  echo PORT=3000
  echo TRUSTED_PROXY_HOPS=1
  echo SWAGGER_ENABLED=true
  echo "CORS_ORIGINS=$WEB_ORIGIN"
  echo "GATEWAY_BASE_URL=$GATEWAY_BASE_URL"
  echo "SENTRY_DSN=$SENTRY_DSN"
  echo "SENTRY_RELEASE=$SENTRY_RELEASE"
  echo "DATABASE_URL=$app_url"
} >>"$ENV_FILE"
for name in "${SECRETS[@]}"; do
  value=$(read_secret "$name")
  echo "$name=$value" >>"$ENV_FILE"
done

aws ecr get-login-password |
  docker login --username AWS --password-stdin "${API_IMAGE%%/*}"
docker pull -q "$API_IMAGE"
docker pull -q "$MIGRATE_IMAGE"

DATABASE_URL="$migrate_url" \
  docker run --rm -e DATABASE_URL --mount "$CA_MOUNT" "$MIGRATE_IMAGE"
DATABASE_URL="$app_url" \
  docker run --rm -e DATABASE_URL --mount "$CA_MOUNT" "$MIGRATE_IMAGE" \
  pnpm exec prisma db seed

if docker container inspect "$CONTAINER" >/dev/null 2>&1; then
  docker rm -f "$PREVIOUS" >/dev/null 2>&1 || true
  docker stop "$CONTAINER" >/dev/null
  docker rename "$CONTAINER" "$PREVIOUS"
fi
docker run -d --name "$CONTAINER" --restart unless-stopped \
  --env-file "$ENV_FILE" --mount "$CA_MOUNT" --publish 3000:3000 \
  --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges \
  --log-driver awslogs --log-opt "awslogs-region=$AWS_DEFAULT_REGION" \
  --log-opt "awslogs-group=$LOG_GROUP" "$API_IMAGE"

for _ in {1..30}; do
  if curl -fsS -o /dev/null http://127.0.0.1:3000/api/health; then
    docker rm -f "$PREVIOUS" >/dev/null 2>&1 || true
    docker image prune -af >/dev/null
    echo 'API is healthy'
    exit 0
  fi
  sleep 2
done

docker logs --tail 50 "$CONTAINER" >&2 || true
docker rm -f "$CONTAINER" >/dev/null
if docker container inspect "$PREVIOUS" >/dev/null 2>&1; then
  docker rename "$PREVIOUS" "$CONTAINER"
  docker start "$CONTAINER" >/dev/null
fi
exit 1
