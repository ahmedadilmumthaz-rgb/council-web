import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const MEDIA_DIR = path.resolve(process.cwd(), 'uploads', 'media');
mkdirSync(MEDIA_DIR, { recursive: true });

export const MAX_MEDIA_BYTES = 25 * 1024 * 1024;

export type MediaKind = 'image' | 'video' | 'other';

function startsWith(buffer: Buffer, bytes: number[]): boolean {
  if (buffer.length < bytes.length) return false;
  return bytes.every((byte, index) => buffer[index] === byte);
}

function ascii(buffer: Buffer, start: number, end: number): string {
  return buffer.toString('ascii', start, end);
}

export function detectMedia(buffer: Buffer, originalName: string): { ext: string; mime: string; kind: MediaKind } | null {
  const extMatch = /\.([a-z0-9]+)$/i.exec(originalName.trim());
  const ext = (extMatch?.[1] ?? '').toLowerCase();

  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47])) return { ext: 'png', mime: 'image/png', kind: 'image' };
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return { ext: 'jpg', mime: 'image/jpeg', kind: 'image' };
  if (startsWith(buffer, [0x47, 0x49, 0x46, 0x38])) return { ext: 'gif', mime: 'image/gif', kind: 'image' };
  if (startsWith(buffer, [0x52, 0x49, 0x46, 0x46]) && buffer.length >= 12 && ascii(buffer, 8, 12) === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp', kind: 'image' };
  }
  if (ext === 'svg') {
    const head = ascii(buffer, 0, 512).trimStart().toLowerCase();
    if (head.startsWith('<svg') || head.startsWith('<?xml')) return { ext: 'svg', mime: 'image/svg+xml', kind: 'image' };
  }

  if (buffer.length >= 12 && ascii(buffer, 4, 8) === 'ftyp') return { ext: 'mp4', mime: 'video/mp4', kind: 'video' };
  if (startsWith(buffer, [0x1a, 0x45, 0xdf, 0xa3])) return { ext: 'webm', mime: 'video/webm', kind: 'video' };

  return null;
}

export function mediaDisplayName(originalName: string): string {
  const base = path.basename(originalName);
  const cleaned = Array.from(base)
    .filter((char) => {
      const code = char.codePointAt(0) ?? 0;
      return code >= 32 && code !== 127;
    })
    .join('')
    .replace(/[<>"'&]/g, '')
    .trim()
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : 'Media';
}

export async function storeMediaFile(buffer: Buffer, ext: string): Promise<string> {
  const fileName = `med-${randomBytes(10).toString('hex')}.${ext}`;
  await writeFile(path.join(MEDIA_DIR, fileName), buffer, { flag: 'wx' });
  return fileName;
}

export async function removeMediaFile(fileName: string | null | undefined): Promise<void> {
  if (!fileName || path.basename(fileName) !== fileName) return;
  try {
    await unlink(path.join(MEDIA_DIR, fileName));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

export function mediaUrl(fileName: string): string {
  return `/api/media/${encodeURIComponent(fileName)}`;
}
