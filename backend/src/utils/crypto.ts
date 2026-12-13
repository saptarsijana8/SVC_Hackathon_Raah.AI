import crypto from "node:crypto";

export const sha256 = (v: string | Buffer) => crypto.createHash("sha256").update(v).digest("hex");
export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString("base64url");
export const sixDigitCode = () => crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
export const safeEqual = (a: string, b: string) => {
  const A = Buffer.from(a), B = Buffer.from(b);
  return A.length === B.length && crypto.timingSafeEqual(A, B);
};
