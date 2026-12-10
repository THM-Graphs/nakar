FROM node:24 AS deps
WORKDIR /app

COPY nakar-client-web/package.json nakar-client-web/package-lock.json nakar-client-web/.npmrc ./
RUN npm ci

FROM deps AS builder

COPY nakar-client-web/public/logo.png ./public/logo.png
RUN echo "VERSION=$(npm run version --silent)" > ./public/.env
COPY nakar-client-web/src ./src
COPY nakar-client-web/src-gen ./src-gen
COPY nakar-client-web/index.html ./
COPY nakar-client-web/tsconfig.app.json ./
COPY nakar-client-web/tsconfig.json ./
COPY nakar-client-web/tsconfig.node.json ./
COPY nakar-client-web/vite.config.ts ./
RUN npm run build

FROM nginx:1-alpine

WORKDIR /usr/share/nginx/html
COPY --from=builder /app/dist ./
COPY nakar-client-web/docker/100-create-env-file.sh /docker-entrypoint.d
COPY nakar-client-web/docker/default.conf /etc/nginx/conf.d/default.conf
RUN chmod +x /docker-entrypoint.d/100-create-env-file.sh

HEALTHCHECK \
    --interval=10m \
    --timeout=5s \
    --start-period=60s \
    --start-interval=5s \
    CMD wget -O - -S http://127.0.0.1:80/

EXPOSE 80
