import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const LOGO_DIR = path.resolve(process.cwd(), 'uploads', 'logos');
mkdirSync(LOGO_DIR, { recursive: true });

export interface LogoFormat {
  ext: 'png' | 'jpg' | 'webp' | 'svg';
  mime: string;
}

export const MAX_LOGO_BYTES = 2 * 1024 * 1024;
export const MAX_SHARE_BYTES = 5 * 1024 * 1024;

function startsWith(buffer: Buffer, bytes: number[]): boolean {
  if (buffer.length < bytes.length) return false;
  return bytes.every((byte, index) => buffer[index] === byte);
}

export function detectLogoFormat(buffer: Buffer): LogoFormat | null {
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47])) return { ext: 'png', mime: 'image/png' };
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return { ext: 'jpg', mime: 'image/jpeg' };
  if (
    startsWith(buffer, [0x52, 0x49, 0x46, 0x46]) &&
    buffer.length >= 12 &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  const head = buffer.subarray(0, 512).toString('utf8').trimStart().toLowerCase();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) {
    return { ext: 'svg', mime: 'image/svg+xml' };
  }
  return null;
}

export function logoDisplayName(originalName: string): string {
  const base = path.basename(originalName).replace(/\.[^.]+$/, '');
  const cleaned = Array.from(base)
    .filter((char) => {
      const code = char.codePointAt(0) ?? 0;
      return code >= 32 && code !== 127;
    })
    .join('')
    .replace(/[<>"'&]/g, '')
    .trim()
    .slice(0, 80);
  return cleaned.length > 0 ? cleaned : 'Site logo';
}

export async function storeLogoFile(buffer: Buffer, format: LogoFormat): Promise<string> {
  const fileName = `logo-${randomBytes(8).toString('hex')}.${format.ext}`;
  await writeFile(path.join(LOGO_DIR, fileName), buffer, { flag: 'wx' });
  return fileName;
}

export async function storeShareImageFile(buffer: Buffer, format: LogoFormat): Promise<string> {
  const fileName = `share-${randomBytes(8).toString('hex')}.${format.ext}`;
  await writeFile(path.join(LOGO_DIR, fileName), buffer, { flag: 'wx' });
  return fileName;
}

/** Share images live in the same directory as logos; removal is identical. */
export const removeShareImageFile = removeLogoFile;

export async function removeLogoFile(fileName: string | null | undefined): Promise<void> {
  if (!fileName || path.basename(fileName) !== fileName) return;
  try {
    await unlink(path.join(LOGO_DIR, fileName));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

export function logoUrl(fileName: string): string {
  return `/api/logos/${encodeURIComponent(fileName)}`;
}
