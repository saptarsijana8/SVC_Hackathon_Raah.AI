FROM node:22-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package*.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci
COPY tsconfig*.json ./
COPY src ./src
RUN npx prisma generate && npm run build
ENV NODE_ENV=production
EXPOSE 4000
# Apply migrations, then start the API
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
