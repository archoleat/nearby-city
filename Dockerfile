FROM node:26-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY src src
COPY sql sql
COPY data data
USER node
ENV HOST=0.0.0.0
CMD ["node", "src/server.ts"]
