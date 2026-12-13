FROM node:22.22.2-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22.22.2-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DATA_FILE=/app/.runtime/store.json
COPY --from=build /app/package.json ./
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
COPY --from=build /app/shared ./shared
COPY --from=build /app/data ./data
RUN mkdir .runtime && chown node:node .runtime
USER node
EXPOSE 3000
CMD ["node", "server/index.ts"]
