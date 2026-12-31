import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { env } from './env';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

type MailMode = 'smtp' | 'outbox' | 'console' | 'none';

let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;

export function mailMode(): MailMode {
  if (env.mailOutboxDir) return 'outbox';
  if (env.smtpHost) return 'smtp';
  if (!env.isProduction) return 'console';
  return 'none';
}

export function isMailConfigured(): boolean {
  return mailMode() !== 'none';
}

export async function sendMail(message: MailMessage): Promise<void> {
  const mode = mailMode();
  if (mode === 'none') {
    throw new Error('Email delivery is not configured. Set SMTP_HOST or MAIL_OUTBOX_DIR.');
  }

  if (mode === 'outbox') {
    await mkdir(env.mailOutboxDir, { recursive: true });
    const file = path.join(env.mailOutboxDir, `${Date.now()}-${randomUUID()}.json`);
    const payload = { ...message, createdAt: new Date().toISOString() };
    await writeFile(file, JSON.stringify(payload, null, 2), 'utf8');
    return;
  }

  if (mode === 'console') {
    console.log(`\n[mail:console] To: ${message.to}\nSubject: ${message.subject}\n${message.text}\n`);
    return;
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      ...(env.smtpUser ? { auth: { user: env.smtpUser, pass: env.smtpPass } } : {}),
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }

  await transporter.sendMail({
    from: env.mailFrom,
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });
}
