#!/bin/sh
set -eu

umask 077

: "${MINIO_ENDPOINT:?MINIO_ENDPOINT is required}"
: "${MINIO_ROOT_USER:?MINIO_ROOT_USER is required}"
: "${MINIO_ROOT_PASSWORD:?MINIO_ROOT_PASSWORD is required}"
: "${MINIO_ACCESS_KEY:?MINIO_ACCESS_KEY is required}"
: "${MINIO_SECRET_KEY:?MINIO_SECRET_KEY is required}"
: "${MINIO_BUCKET_DOCUMENTS:?MINIO_BUCKET_DOCUMENTS is required}"
: "${MINIO_BUCKET_MEDIA:?MINIO_BUCKET_MEDIA is required}"
: "${MINIO_BUCKET_SIGNATURES:?MINIO_BUCKET_SIGNATURES is required}"

fail() {
  printf 'MinIO initialization failed: %s\n' "$1" >&2
  exit 1
}

validate_bucket_name() {
  bucket_name=$1
  bucket_length=${#bucket_name}

  if [ "$bucket_length" -lt 3 ] || [ "$bucket_length" -gt 63 ]; then
    fail "bucket names must contain between 3 and 63 characters"
  fi

  case "$bucket_name" in
    *[!a-z0-9.-]*|*..*|*.-*|*-.*)
      fail "bucket names must use lowercase letters, numbers, dots or hyphens"
      ;;
  esac

  case "$bucket_name" in
    [a-z0-9]*[a-z0-9])
      ;;
    *)
      fail "bucket names must start and end with a letter or number"
      ;;
  esac
}

if [ "$MINIO_ROOT_USER" = "$MINIO_ACCESS_KEY" ]; then
  fail "the application access key must be distinct from the root user"
fi

if [ "$MINIO_ROOT_PASSWORD" = "$MINIO_SECRET_KEY" ]; then
  fail "the application secret must be distinct from the root password"
fi

if [ "${#MINIO_ROOT_PASSWORD}" -lt 32 ] || [ "${#MINIO_SECRET_KEY}" -lt 32 ]; then
  fail "root and application secrets must contain at least 32 characters"
fi

if [ "$MINIO_BUCKET_DOCUMENTS" = "$MINIO_BUCKET_MEDIA" ] ||
   [ "$MINIO_BUCKET_DOCUMENTS" = "$MINIO_BUCKET_SIGNATURES" ] ||
   [ "$MINIO_BUCKET_MEDIA" = "$MINIO_BUCKET_SIGNATURES" ]; then
  fail "documents, media and signatures must use distinct buckets"
fi

validate_bucket_name "$MINIO_BUCKET_DOCUMENTS"
validate_bucket_name "$MINIO_BUCKET_MEDIA"
validate_bucket_name "$MINIO_BUCKET_SIGNATURES"

alias_name=rentease
attempt=1
until mc alias set \
  "$alias_name" \
  "$MINIO_ENDPOINT" \
  "$MINIO_ROOT_USER" \
  "$MINIO_ROOT_PASSWORD" >/dev/null 2>&1; do
  if [ "$attempt" -ge 30 ]; then
    fail "the MinIO service did not become available"
  fi

  attempt=$((attempt + 1))
  sleep 2
done

for bucket_name in \
  "$MINIO_BUCKET_DOCUMENTS" \
  "$MINIO_BUCKET_MEDIA" \
  "$MINIO_BUCKET_SIGNATURES"; do
  mc mb --ignore-existing "$alias_name/$bucket_name" >/dev/null
  mc anonymous set none "$alias_name/$bucket_name" >/dev/null
done

mc version enable "$alias_name/$MINIO_BUCKET_DOCUMENTS" >/dev/null
mc version enable "$alias_name/$MINIO_BUCKET_SIGNATURES" >/dev/null

policy_path=/tmp/rentease-app-policy.json
sed \
  -e "s/__DOCUMENTS_BUCKET__/$MINIO_BUCKET_DOCUMENTS/g" \
  -e "s/__MEDIA_BUCKET__/$MINIO_BUCKET_MEDIA/g" \
  -e "s/__SIGNATURES_BUCKET__/$MINIO_BUCKET_SIGNATURES/g" \
  /opt/rentease-minio/policy.template.json >"$policy_path"

# Both commands are idempotent: adding an existing user rotates its secret,
# and creating an existing named policy replaces its document.
mc admin user add \
  "$alias_name" \
  "$MINIO_ACCESS_KEY" \
  "$MINIO_SECRET_KEY" >/dev/null
mc admin policy create \
  "$alias_name" \
  rentease-app \
  "$policy_path" >/dev/null
mc admin policy attach \
  "$alias_name" \
  rentease-app \
  --user "$MINIO_ACCESS_KEY" >/dev/null

printf 'MinIO initialized: private buckets and application policy are ready.\n'
