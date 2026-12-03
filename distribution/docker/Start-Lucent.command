#!/bin/sh
set -eu
cd "$(dirname "$0")"
if ! command -v docker >/dev/null 2>&1; then echo 'Install a Docker-compatible runtime, or use a Lucent desktop download instead.'; exit 1; fi
LUCENT_DOCKER_ENDPOINT=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}' 2>/dev/null || true)}
case "$LUCENT_DOCKER_ENDPOINT" in unix://*|npipe://*|tcp://127.0.0.1:*|tcp://localhost:*) ;; *) echo 'Select a local Docker context before starting Lucent. This launcher does not deploy to remote Docker hosts.'; exit 1;; esac
if ! docker info >/dev/null 2>&1; then echo 'Start your Docker-compatible runtime, then open this launcher again.'; exit 1; fi
case "$(uname -m)" in arm64|aarch64) LUCENT_CPU=arm64;; x86_64|amd64) LUCENT_CPU=amd64;; *) echo 'This CPU is not included in this download.'; exit 1;; esac
if test -f "lucent-worship-linux-$LUCENT_CPU.tar"; then docker load -i "lucent-worship-linux-$LUCENT_CPU.tar"; fi
docker tag "lucent-worship:linux-$LUCENT_CPU" lucent-worship:local
docker compose -p lucent -f compose.yaml -f compose.lan.yaml up -d --no-build --pull never
LUCENT_TRIES=0
until docker compose -p lucent -f compose.yaml -f compose.lan.yaml exec -T lucent node server/healthcheck.cjs >/dev/null 2>&1; do
 LUCENT_TRIES=$((LUCENT_TRIES + 1))
 if test "$LUCENT_TRIES" -ge 30; then echo 'Lucent did not become ready. Check your runtime and port 8080, then retry. Your saved volume was retained.'; exit 1; fi
 sleep 1
done
echo 'Lucent is ready: http://127.0.0.1:8080/local-library'
if LUCENT_CODE=$(docker compose -p lucent -f compose.yaml -f compose.lan.yaml exec -T lucent node server/setup-code.cjs 2>/dev/null); then printf 'Initial setup code: %s\n' "$LUCENT_CODE"; else echo 'Already paired. Use your paired controller or Pair another device in Lucent.'; fi
echo 'For a phone, open the host computer network address on port 8080. Keep the host awake and use the same local network.'
if command -v open >/dev/null 2>&1; then open 'http://127.0.0.1:8080/local-library' || echo 'Open the address above in your browser.'; elif command -v xdg-open >/dev/null 2>&1; then xdg-open 'http://127.0.0.1:8080/local-library' >/dev/null 2>&1 || echo 'Open the address above in your browser.'; fi
