# Disposable verification client only; this is not the Lucent runtime image.
FROM node:24-alpine
RUN apk add --no-cache chromium
WORKDIR /workspace
