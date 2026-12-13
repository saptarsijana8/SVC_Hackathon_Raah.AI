import argon2 from "argon2";
import { prisma } from "../src/db.js";

const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

try {
  if (!email || !name || !password) throw new Error("Set BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_NAME and BOOTSTRAP_ADMIN_PASSWORD for this one-time command.");
  if (password.length < 12 || !/\d/.test(password)) throw new Error("The initial admin password must be at least 12 characters and include a number.");
  const activeAdmins = await prisma.user.count({ where: { role: "ADMIN", status: "ACTIVE", deletedAt: null } });
  if (activeAdmins) throw new Error("An active administrator already exists; bootstrap is only for the first administrator.");
  if (await prisma.user.findUnique({ where: { email } })) throw new Error("That email already belongs to an account. Choose a new address; this command will not change existing roles.");
  await prisma.user.create({
    data: {
      email,
      name,
      role: "ADMIN",
      emailVerifiedAt: new Date(),
      passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
    },
  });
  console.log("Created the first administrator account for " + email + ". Sign in and remove the bootstrap credentials from your shell or secret store.");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Administrator bootstrap failed.");
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
