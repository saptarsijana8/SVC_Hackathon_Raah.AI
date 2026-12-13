import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./db.js";
import { log } from "./utils/logger.js";

const app = createApp();
const server = app.listen(env.PORT, () => log.info(`Raah.AI API listening on :${env.PORT}`, { env: env.NODE_ENV }));

const shutdown = async () => {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
