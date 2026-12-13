# Builder
FROM node:22-alpine AS builder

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
# workspace sources: put a CommonJS build of the package in place of the workspace link.
RUN npx tsc -p packages/common/tsconfig.json --module commonjs --composite false --declaration false --outDir /app/common-runtime \
  && rm node_modules/@koinsight/common \
  && mv /app/common-runtime node_modules/@koinsight/common

# Runner
FROM node:22-alpine AS runner

WORKDIR /app
RUN mkdir -p /app/data

COPY --from=builder /app/node_modules /app/node_modules
COPY --from=builder /app/apps/server/dist /app/apps/server/dist
COPY --from=builder /app/apps/web/dist /app/apps/web/dist
COPY plugins ./plugins

ENV NODE_ENV="production"
ENV DATA_PATH="/app/data"
ENV MAX_FILE_SIZE_MB="100"

CMD ["node", "./apps/server/dist/app.js"]
