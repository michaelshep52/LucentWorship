# Build on the builder's native CPU; the output is static browser code.
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:24-alpine AS runtime
ENV NODE_ENV=production PORT=8080
WORKDIR /app
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node desktop/server.cjs desktop/http-security.cjs ./desktop/
COPY --chown=node:node server ./server
COPY --chown=node:node server/data-placeholder /data/.keep
COPY --chown=node:node LICENSE THIRD-PARTY-NOTICES.md THIRD-PARTY-LICENSES.txt ./
VOLUME ["/data"]
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD ["node", "server/healthcheck.cjs"]
CMD ["node", "server/container.cjs"]
