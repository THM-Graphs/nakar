FROM node:24-alpine AS deps
WORKDIR /app

RUN apk add --no-cache python3 make g++ linux-headers

COPY package.json package-lock.json .npmrc ./
RUN npm ci --install-links=true

FROM deps AS production-deps
RUN npm prune --omit=dev

FROM deps AS builder

COPY config ./config
COPY database ./database
COPY src ./src
COPY types ./types
COPY babel.config.js ./
COPY tsconfig.json ./

RUN NODE_ENV=production npm run build

FROM node:24-alpine AS production
WORKDIR /app

COPY package.json package-lock.json ./
COPY --from=production-deps /app/node_modules ./node_modules
COPY public/robots.txt ./public/robots.txt
COPY favicon.ico ./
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
