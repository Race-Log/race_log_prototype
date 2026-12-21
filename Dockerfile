FROM node:22-bookworm AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package*.json ./
COPY prisma/schema.prisma prisma/
RUN npx --yes npm@11.21.3 ci --no-audit --no-fund && npx prisma generate
FROM deps AS build
COPY . .
RUN npm run build
FROM deps AS runtime
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app/.next .next
COPY prisma prisma
COPY lib lib
COPY public public
COPY next.config.ts tsconfig.json ./
USER node
EXPOSE 3000
CMD ["sh","-c","npm run migrate && npm run seed && exec node node_modules/next/dist/bin/next start -H 0.0.0.0"]
