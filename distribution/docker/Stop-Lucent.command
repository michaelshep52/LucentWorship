#!/bin/sh
set -eu
cd "$(dirname "$0")"
LUCENT_DOCKER_ENDPOINT=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}' 2>/dev/null || true)}
case "$LUCENT_DOCKER_ENDPOINT" in unix://*|npipe://*|tcp://127.0.0.1:*|tcp://localhost:*) ;; *) echo 'Select the local Docker context used to start Lucent.'; exit 1;; esac
docker compose -p lucent -f compose.yaml -f compose.lan.yaml stop
echo 'Lucent stopped. Saved services and pairing remain in the data volume.'
