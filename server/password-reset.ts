import { createHash, randomBytes } from 'node:crypto';
import { env } from './env';

export function generatePasswordResetToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Reset tokens are stored only as SHA-256 hashes, never in plain text. */
export function hashPasswordResetToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resetPasswordUrl(baseUrl: string, token: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/reset-password?token=${encodeURIComponent(token)}`;
}

export function passwordResetMessage(input: {
  name: string;
  username: string;
  url: string;
  expiresMinutes?: number;
}): { subject: string; text: string; html: string } {
  const minutes = input.expiresMinutes ?? env.passwordResetTtlMinutes;
  const greeting = input.name.trim() || input.username;
  const subject = 'Reset your Nellaidhoo Council staff password';
  const text = [
    `Hello ${greeting},`,
    '',
    'A password reset was requested for your staff account on the Nellaidhoo Council website.',
    '',
    `Open this link to choose a new password (valid for ${minutes} minutes):`,
    input.url,
    '',
    'This link can be used once. If you did not request a password reset, you can ignore this email and your password will stay the same.',
    '',
    'Nellaidhoo Council',
  ].join('\n');

  const safeGreeting = escapeHtml(greeting);
  const safeUrl = escapeHtml(input.url);
  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f6f8f9;font-family:Arial,sans-serif;color:#1b242c;line-height:1.55;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #eceff1;border-radius:16px;padding:28px;">
      <h1 style="margin:0 0 12px;font-size:20px;color:#1f5168;">Nellaidhoo Council staff portal</h1>
      <p style="margin:0 0 12px;">Hello ${safeGreeting},</p>
      <p style="margin:0 0 16px;">A password reset was requested for your staff account. Click the button below to choose a new password.</p>
      <p style="margin:0 0 20px;">
        <a href="${safeUrl}" style="display:inline-block;background:#1f5168;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:999px;">Reset password</a>
      </p>
      <p style="margin:0 0 12px;font-size:13px;color:#52606c;">This link is valid for ${minutes} minutes and can be used once. If the button does not work, copy this link into your browser:</p>
      <p style="margin:0 0 16px;font-size:13px;word-break:break-all;"><a href="${safeUrl}" style="color:#1f5168;">${safeUrl}</a></p>
      <p style="margin:0;font-size:13px;color:#52606c;">If you did not request this, you can ignore this email and your password will stay the same.</p>
    </div>
  </body>
</html>`;

  return { subject, text, html };
}
