import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const FONT_DIR = path.resolve(process.cwd(), 'uploads', 'fonts');
mkdirSync(FONT_DIR, { recursive: true });

export interface FontFormat {
  ext: 'woff2' | 'woff' | 'ttf' | 'otf';
  cssFormat: 'woff2' | 'woff' | 'truetype' | 'opentype';
}

export const MAX_FONT_BYTES = 5 * 1024 * 1024;

export const FONT_SLOTS = ['title', 'subtitle', 'heading', 'body', 'dhivehi'] as const;
export type FontSlotName = (typeof FONT_SLOTS)[number];

export function isFontSlot(value: string): value is FontSlotName {
  return (FONT_SLOTS as readonly string[]).includes(value);
}

function startsWith(buffer: Buffer, bytes: number[]): boolean {
  if (buffer.length < bytes.length) return false;
  return bytes.every((byte, index) => buffer[index] === byte);
}

/**
 * Reads the font's signature instead of trusting the uploaded filename or MIME
 * type, so only real font binaries are stored and served.
 */
export function detectFontFormat(buffer: Buffer): FontFormat | null {
  if (startsWith(buffer, [0x77, 0x4f, 0x46, 0x32])) {
    return { ext: 'woff2', cssFormat: 'woff2' };
  }
  if (startsWith(buffer, [0x77, 0x4f, 0x46, 0x46])) {
    return { ext: 'woff', cssFormat: 'woff' };
  }
  if (startsWith(buffer, [0x4f, 0x54, 0x54, 0x4f])) {
    return { ext: 'otf', cssFormat: 'opentype' };
  }
  if (startsWith(buffer, [0x00, 0x01, 0x00, 0x00, 0x00])) {
    return { ext: 'ttf', cssFormat: 'truetype' };
  }
  // Some TTF files use 'true' (Apple) signature.
  if (startsWith(buffer, [0x74, 0x72, 0x75, 0x65])) {
    return { ext: 'ttf', cssFormat: 'truetype' };
  }
  return null;
}

/** Strips paths and control characters, then caps the display name. */
export function fontDisplayName(originalName: string): string {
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
  return cleaned.length > 0 ? cleaned : 'Custom font';
}

export async function storeFontFile(buffer: Buffer, format: FontFormat, slot = 'font'): Promise<string> {
  const safeSlot = slot.replace(/[^a-z]/g, '') || 'font';
  const fileName = `${safeSlot}-${randomBytes(8).toString('hex')}.${format.ext}`;
  await writeFile(path.join(FONT_DIR, fileName), buffer, { flag: 'wx' });
  return fileName;
}

export async function removeFontFile(fileName: string | null | undefined): Promise<void> {
  if (!fileName || path.basename(fileName) !== fileName) return;
  try {
    await unlink(path.join(FONT_DIR, fileName));
  } catch (error) {
    // Restoring the default typography must still succeed if the old file is
    // locked (common on Windows) or already gone. The database no longer
    // references it, so it can never be served through the settings again.
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.warn(`Could not remove font file ${fileName}:`, (error as Error).message);
    }
  }
}

export function fontUrl(fileName: string): string {
  return `/api/fonts/${encodeURIComponent(fileName)}`;
}
