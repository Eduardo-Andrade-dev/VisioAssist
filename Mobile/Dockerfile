# Build da versão Web do Expo; o aplicativo Android continua sendo executado fora do Docker.
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm install --no-audit --no-fund

COPY . .
ARG EXPO_PUBLIC_WEBHOOK_URL=http://localhost:5678/webhook/SEU-ID-DO-WEBHOOK
ENV EXPO_PUBLIC_WEBHOOK_URL=${EXPO_PUBLIC_WEBHOOK_URL}

RUN npx expo export --platform web

FROM nginx:alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
