/**
 * Envia um e-mail de teste com as configurações do arquivo .env.
 * Uso: npm run mail:test -- destinatario@exemplo.com
 */
import "dotenv/config";
import { sendPasswordResetEmail } from "../server/mail";

const recipient = process.argv[2];
const missing = ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "MAIL_FROM"].filter(name => !process.env[name]);

if (!recipient?.includes("@")) {
  console.error("Informe o destinatário: npm run mail:test -- destinatario@exemplo.com");
  process.exitCode = 1;
} else if (missing.length > 0) {
  console.error(`Falta preencher no .env: ${missing.join(", ")}`);
  process.exitCode = 1;
} else {
  try {
    await sendPasswordResetEmail(recipient, "teste", "pt");
    console.log(`O servidor aceitou o e-mail para ${recipient}. Confira a caixa de entrada e o spam.`);
    console.log("O link deste teste não troca nenhuma senha.");
  } catch (error) {
    console.error("O envio falhou:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
