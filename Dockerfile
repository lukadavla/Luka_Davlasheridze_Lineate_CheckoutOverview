# Builds the storefront.
FROM node:24-alpine AS client
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci
COPY client client
RUN npm run build

# Runs the API, which also serves the storefront.
FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci --omit=dev --workspace server && npm cache clean --force
COPY server server
COPY --from=client /app/client/dist client/dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=5s --timeout=3s --start-period=20s \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/api/health || exit 1
# "exec" makes Node the main process, so it receives the stop signal and can finish open requests.
CMD ["sh", "-c", "npm run db:setup -w server && exec node server/src/server.js"]
