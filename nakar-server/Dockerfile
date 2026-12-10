FROM node:24-alpine AS builder

RUN apk add --no-cache python3 make g++ linux-headers

WORKDIR /nakar-core

COPY nakar-core/package.json nakar-core/package-lock.json nakar-core/.npmrc ./
RUN npm ci

COPY nakar-core/src ./src
COPY nakar-core/tsconfig.json ./
RUN npm run build
RUN npm prune --omit=dev

WORKDIR /app

COPY nakar-server/package.json nakar-server/package-lock.json nakar-server/.npmrc ./
RUN npm ci

COPY nakar-server/config ./config
COPY nakar-server/database ./database
COPY nakar-server/src ./src
COPY nakar-server/types ./types
COPY nakar-server/babel.config.js ./
COPY nakar-server/tsconfig.json ./

RUN NODE_ENV=production npm run build
RUN npm prune --omit=dev

FROM node:24-alpine AS production
WORKDIR /app

COPY nakar-server/package.json nakar-server/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /nakar-core/package.json /nakar-core/package.json
COPY --from=builder /nakar-core/artifacts/dist/ /nakar-core/artifacts/dist/
COPY --from=builder /nakar-core/node_modules/ /nakar-core/node_modules/
COPY nakar-server/public/robots.txt ./public/robots.txt
COPY nakar-server/favicon.ico ./
# Unpack dist folder so strapi will find src dir to run
COPY --from=builder /app/dist ./

EXPOSE 80
EXPOSE 81

HEALTHCHECK \
    --interval=10m \
    --timeout=5s \
    --start-period=120s \
    --start-interval=5s \
    CMD wget -O - -S "http://127.0.0.1:${STRAPI_PORT:-80}/_health"

ENV NODE_ENV=production

CMD ["node", "node_modules/@strapi/strapi/bin/strapi.js", "start"]
