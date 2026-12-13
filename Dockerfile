# Builder
FROM node:26-alpine3.25 AS builder

WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/server/package.json ./apps/server/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY packages/common/package.json ./packages/common/package.json

RUN npm ci

COPY turbo.json .
COPY apps ./apps
COPY packages ./packages

RUN npm run build

# The server requires @koinsight/common at run time, but the runtime stage gets no
# workspace sources: compile the package to CommonJS.
RUN npx tsc -p packages/common/tsconfig.json --module commonjs --composite false --declaration false --outDir /app/common-runtime \
  && sed '/"type": "module",/d' packages/common/package.json > /app/common-runtime/package.json

# Production dependencies of the server, with the compiled package in place of the workspace link
FROM builder AS deps

RUN npm ci --omit=dev --workspace=server \
  && rm node_modules/@koinsight/common \
  && mv /app/common-runtime node_modules/@koinsight/common \
  && mkdir -p apps/server/node_modules \
  && rm -rf node_modules/better-sqlite3/deps \
  && find node_modules/better-sqlite3/prebuilds -type f ! -name 'linuxmusl-*' -delete

# Runner: only the node binary, no npm, yarn or compiler
FROM alpine:3.25 AS runner

RUN apk upgrade --no-cache && apk add --no-cache libstdc++
COPY --from=builder /usr/local/bin/node /usr/local/bin/node

WORKDIR /app
RUN mkdir -p /app/data

COPY --from=deps /app/node_modules /app/node_modules
COPY --from=deps /app/apps/server/node_modules /app/apps/server/node_modules
COPY --from=builder /app/apps/server/dist /app/apps/server/dist
COPY --from=builder /app/apps/web/dist /app/apps/web/dist
COPY plugins ./plugins

ENV NODE_ENV="production"
ENV DATA_PATH="/app/data"
ENV MAX_FILE_SIZE_MB="100"

CMD ["node", "./apps/server/dist/app.js"]
