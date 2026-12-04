FROM node:24-alpine AS build
WORKDIR /app
COPY src/bridgeway-web/package*.json ./
RUN npm ci
COPY src/bridgeway-web/ ./
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV BRIDGEWAY_API_ORIGIN=http://bridgeway-api
ARG BRIDGEWAYREFER_API_ORIGIN
ENV BRIDGEWAYREFER_API_ORIGIN=$BRIDGEWAYREFER_API_ORIGIN
COPY --from=build /app/package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY --from=build /app/server.mjs ./server.mjs
EXPOSE 3000
CMD ["node", "server.mjs"]
