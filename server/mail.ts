import nodemailer from "nodemailer";
import type { Locale } from "@shared/locale";

const isProduction = process.env.NODE_ENV === "production";

function getBaseUrl(): string | undefined {
  // Never built from the request: a forged Host header would send the link to another site.
  const configured = process.env.APP_URL?.replace(/\/+$/, "");
  return configured || (isProduction ? undefined : `http://localhost:${process.env.PORT || "5000"}`);
}

function hasMailServer(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.MAIL_FROM);
}

export function isPasswordRecoveryAvailable(): boolean {
  return Boolean(getBaseUrl()) && (hasMailServer() || !isProduction);
}

const RESET_EMAIL = {
  pt: {
    subject: "Redefinir sua senha no Seuke",
    body: (link: string) =>
      `Olá!\n\nRecebemos um pedido para redefinir a senha da sua conta no Seuke. Para criar uma nova senha, abra o link abaixo. Ele vale por 1 hora e só pode ser usado uma vez.\n\n${link}\n\nSe você não fez esse pedido, ignore este e-mail. Sua senha continua a mesma.\n`,
  },
  en: {
    subject: "Reset your Seuke password",
    body: (link: string) =>
      `Hello!\n\nWe received a request to reset the password for your Seuke account. To create a new password, open the link below. It is valid for 1 hour and can only be used once.\n\n${link}\n\nIf you did not make this request, ignore this email. Your password has not changed.\n`,
  },
} satisfies Record<Locale, unknown>;

export async function sendPasswordResetEmail(to: string, token: string, locale: Locale) {
  // The token goes after "#" so browsers never send it to servers or in referrers.
  const link = `${getBaseUrl()}/reset-password#token=${token}`;

  if (!hasMailServer()) {
    if (isProduction) throw new Error("SMTP_HOST and MAIL_FROM must be set to send email");
    console.log(`[mail] No SMTP server configured. Password reset link: ${link}`);
    return;
  }

  const port = Number(process.env.SMTP_PORT || "587");
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: isProduction && port !== 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
    connectionTimeout: 15_000,
  });
  const { subject, body } = RESET_EMAIL[locale];
  await transport.sendMail({ from: process.env.MAIL_FROM, to, subject, text: body(link) });
}
