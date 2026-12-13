import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { log } from "../utils/logger.js";

let transport: ReturnType<typeof nodemailer.createTransport> | undefined;

/** Sends one-time account mail through configured SMTP. Console mode is development-only fallback. */
export async function sendMail(to: string, subject: string, body: string): Promise<void> {
  if (env.EMAIL_MODE === "smtp") {
    transport ??= nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    });
    await transport.sendMail({ from: env.EMAIL_FROM, to, subject, text: body });
    log.info("mail delivered", { to, subject });
    return;
  }
  if (env.NODE_ENV === "production") throw new Error("Email delivery is not configured; set EMAIL_MODE=smtp");
  log.info("mail (development console fallback; not delivered)", { to, subject });
  console.log(`\n--- DEV MAIL to ${to}: ${subject}\n${body}\n---\n`);
}
