// M-3: production must refuse insecure cookie settings; nginx must ship the security headers.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

const PROD = {
  NODE_ENV: "production", COOKIE_SECURE: "true", EMAIL_MODE: "smtp", SMTP_HOST: "smtp.example.test", SMTP_USER: "u", SMTP_PASS: "p",
  EXPOSE_DEV_TOKENS: "false", ALLOW_BEARER_AUTH: "false",
};

async function loadEnv(overrides: Record<string, string | undefined>) {
  vi.resetModules();
  for (const [k, v] of Object.entries({ ...PROD, ...overrides })) vi.stubEnv(k, v as string | undefined);
  const exit = vi.spyOn(process, "exit").mockImplementation(((code?: number) => { throw new Error(`exit:${code}`); }) as never);
  vi.spyOn(console, "error").mockImplementation(() => {});
  try { return { mod: await import("../src/config/env.js"), exit }; }
  catch (e) { return { error: (e as Error).message, exit }; }
}
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("M-3 production startup guard", () => {
  it("exits when NODE_ENV=production and COOKIE_SECURE is false", async () => {
    const r = await loadEnv({ COOKIE_SECURE: "false" });
    expect(r.error).toBe("exit:1");
  });
  it("exits when COOKIE_SECURE is not set at all in production", async () => {
    const r = await loadEnv({ COOKIE_SECURE: undefined });
    expect(r.error).toBe("exit:1");
  });
  it("starts in production with COOKIE_SECURE=true", async () => {
    const r = await loadEnv({});
    expect(r.error).toBeUndefined();
    expect(r.mod!.env.COOKIE_SECURE).toBe(true);
  });
  it("does not require COOKIE_SECURE outside production (local dev/test over http)", async () => {
    const r = await loadEnv({ NODE_ENV: "development", COOKIE_SECURE: "false", EMAIL_MODE: "console" });
    expect(r.error).toBeUndefined();
  });
  it("refuses the test-only bearer path in production (M-4)", async () => {
    expect((await loadEnv({ ALLOW_BEARER_AUTH: "true" })).error).toBe("exit:1");
  });
  it("refuses SameSite=None without Secure", async () => {
    const r = await loadEnv({ NODE_ENV: "development", COOKIE_SECURE: "false", COOKIE_SAMESITE: "none", EMAIL_MODE: "console" });
    expect(r.error).toBe("exit:1");
  });
});

describe("M-3 nginx security headers", () => {
  const headers = readFileSync(new URL("../../frontend/security-headers.conf", import.meta.url), "utf8");
  const site = readFileSync(new URL("../../frontend/nginx.conf", import.meta.url), "utf8");
  it.each(["Content-Security-Policy", "X-Frame-Options", "Referrer-Policy", "Strict-Transport-Security", "X-Content-Type-Options"])("sets %s", (h) => {
    expect(headers).toMatch(new RegExp(`add_header ${h} `));
  });
  it("CSP is self-only and forbids framing and third-party origins", () => {
    const csp = headers.match(/Content-Security-Policy "([^"]+)"/)![1];
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toMatch(/https?:|\*|unsafe-inline|unsafe-eval/);
  });
  it("every location that sets headers includes the shared file (nginx drops inherited add_header otherwise)", () => {
    const locations = site.split(/\n\s*location /).slice(1);
    expect(locations.length).toBeGreaterThanOrEqual(3);
    for (const l of locations) expect(l).toContain("include /etc/nginx/security-headers.conf;");
  });
  it("the Dockerfile ships the header file next to the site config", () => {
    expect(readFileSync(new URL("../../frontend/Dockerfile", import.meta.url), "utf8")).toContain("security-headers.conf /etc/nginx/security-headers.conf");
  });
  it("the app no longer loads fonts from Google", () => {
    expect(readFileSync(new URL("../../frontend/src/index.css", import.meta.url), "utf8")).not.toContain("googleapis");
  });
});
