FROM oven/bun:1.4.5-alpine AS dependencies
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --production --frozen-lockfile --ignore-scripts

FROM node:26-alpine
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY package.json ./
COPY src src
COPY sql sql
COPY data data
USER node
ENV HOST=0.0.0.0
CMD ["node", "src/server.ts"]
