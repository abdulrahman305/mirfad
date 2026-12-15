import "server-only";

import nodemailer from "nodemailer";
import { AuthConfigurationError, createOpaqueToken } from "./auth";

type AccountEmailKind = "verify" | "reset";

function getEmailConfiguration() {
  const host = process.env.EMAIL_SERVER_HOST;
  const port = Number(process.env.EMAIL_SERVER_PORT);
  const user = process.env.EMAIL_SERVER_USER;
  const password = process.env.EMAIL_SERVER_PASSWORD;
  const from = process.env.EMAIL_FROM;
  const appUrl = process.env.APP_URL;

  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 ||
      !user || !password || !from || !appUrl) {
    throw new AuthConfigurationError("Configure the SMTP and APP_URL settings before sending account email.");
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(appUrl);
  } catch {
    throw new AuthConfigurationError("APP_URL must be a valid absolute URL.");
  }
  if (process.env.NODE_ENV === "production" && baseUrl.protocol !== "https:") {
    throw new AuthConfigurationError("APP_URL must use HTTPS in production.");
  }

  return { host, port, user, password, from, baseUrl };
}

export function assertEmailDeliveryConfigured(): void {
  getEmailConfiguration();
}

export async function sendAccountEmail(
  recipient: string,
  kind: AccountEmailKind,
  token: string
): Promise<void> {
  const config = getEmailConfiguration();
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    requireTLS: config.port !== 465,
    auth: { user: config.user, pass: config.password }
  });

  const path = kind === "verify" ? "/verify-email" : "/reset-password";
  const link = new URL(path, config.baseUrl);
  link.searchParams.set("token", token);
  const subject = kind === "verify" ? "Verify your MIRFAD email" : "Reset your MIRFAD password";
  const action = kind === "verify" ? "verify your email address" : "reset your password";
  const text = `Use this secure link to ${action}: ${link.toString()}\n\nThis link expires in 30 minutes. If you did not request it, ignore this message.`;

  try {
    await transporter.sendMail({ from: config.from, to: recipient, subject, text });
  } finally {
    transporter.close();
  }
}

export function newAccountToken(): string {
  return createOpaqueToken();
}
