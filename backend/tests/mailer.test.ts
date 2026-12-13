import { afterEach, describe, expect, it, vi } from "vitest";

const { sendMessage, createTransport } = vi.hoisted(() => ({
  sendMessage: vi.fn().mockResolvedValue({ messageId: "test-message" }),
  createTransport: vi.fn(() => ({ sendMail: sendMessage })),
}));

vi.mock("nodemailer", () => ({ default: { createTransport } }));

describe("SMTP mail delivery", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    createTransport.mockClear();
    sendMessage.mockClear();
  });

  it("sends one-time messages using the configured SMTP transport", async () => {
    vi.stubEnv("EMAIL_MODE", "smtp");
    vi.stubEnv("SMTP_HOST", "smtp.example.test");
    vi.stubEnv("SMTP_PORT", "465");
    vi.stubEnv("SMTP_SECURE", "true");
    vi.stubEnv("SMTP_USER", "account");
    vi.stubEnv("SMTP_PASS", "test-secret");
    vi.stubEnv("EMAIL_FROM", "Raah.AI <noreply@example.test>");
    vi.resetModules();
    const { sendMail } = await import("../src/services/mailer.js");

    await sendMail("student@example.test", "Verify your email", "654321");

    expect(createTransport).toHaveBeenCalledWith({
      host: "smtp.example.test",
      port: 465,
      secure: true,
      auth: { user: "account", pass: "test-secret" },
    });
    expect(sendMessage).toHaveBeenCalledWith({
      from: "Raah.AI <noreply@example.test>",
      to: "student@example.test",
      subject: "Verify your email",
      text: "654321",
    });
  });
});
