# ---- Stage 1: Build ----
FROM node:20-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Angular compiles public runtime configuration into the browser bundle.
# Pass these values from the GitHub development/production environment.
ARG API_URL
ARG OAUTH_GOOGLE_CLIENT_ID
ENV API_URL=${API_URL}
ENV OAUTH_GOOGLE_CLIENT_ID=${OAUTH_GOOGLE_CLIENT_ID}
RUN npm run build:ci

# ---- Stage 2: Production ----
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=build /app/dist/jetkarir-web ./dist/jetkarir-web

ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

CMD ["node", "dist/jetkarir-web/server/server.mjs"]
