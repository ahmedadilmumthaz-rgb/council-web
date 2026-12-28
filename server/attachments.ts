import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const ATTACHMENT_DIR = path.resolve(process.cwd(), 'uploads', 'attachments');
mkdirSync(ATTACHMENT_DIR, { recursive: true });

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

const ALLOWED: Record<string, { ext: string; mime: string }> = {
  'application/pdf': { ext: 'pdf', mime: 'application/pdf' },
  'image/png': { ext: 'png', mime: 'image/png' },
  'image/jpeg': { ext: 'jpg', mime: 'image/jpeg' },
  'image/webp': { ext: 'webp', mime: 'image/webp' },
  'text/plain': { ext: 'txt', mime: 'text/plain' },
  'text/csv': { ext: 'csv', mime: 'text/csv' },
  'application/msword': { ext: 'doc', mime: 'application/msword' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
    ext: 'docx',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  'application/vnd.ms-excel': { ext: 'xls', mime: 'application/vnd.ms-excel' },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': {
    ext: 'xlsx',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  'application/vnd.ms-powerpoint': { ext: 'ppt', mime: 'application/vnd.ms-powerpoint' },
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': {
    ext: 'pptx',
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  },
};

function startsWith(buffer: Buffer, bytes: number[]): boolean {
  if (buffer.length < bytes.length) return false;
  return bytes.every((byte, index) => buffer[index] === byte);
}

function detectBySignature(buffer: Buffer): { ext: string; mime: string } | null {
  if (startsWith(buffer, [0x25, 0x50, 0x44, 0x46])) return ALLOWED['application/pdf'];
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47])) return ALLOWED['image/png'];
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return ALLOWED['image/jpeg'];
  if (
    startsWith(buffer, [0x52, 0x49, 0x46, 0x46]) &&
    buffer.length >= 12 &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return ALLOWED['image/webp'];
  }
  // ZIP-based Office Open XML (docx/xlsx/pptx) starts with PK
  if (startsWith(buffer, [0x50, 0x4b, 0x03, 0x04])) return { ext: 'zip', mime: 'application/zip' };
  // OLE compound (doc/xls/ppt)
  if (startsWith(buffer, [0xd0, 0xcf, 0x11, 0xe0])) return { ext: 'ole', mime: 'application/octet-stream' };
  return null;
}

function extFromName(name: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(name.trim());
  return (m?.[1] ?? '').toLowerCase();
}

export function detectAttachment(
  buffer: Buffer,
  originalName: string,
  _claimedMime: string,
): { ext: string; mime: string } | null {
  const ext = extFromName(originalName);
  const sig = detectBySignature(buffer);

  // Plain text/csv: no strong signature; allow by extension and basic sanity.
  if (ext === 'txt') {
    const sample = buffer.subarray(0, 1024);
    if (sample.includes(0)) return null;
    return ALLOWED['text/plain'];
  }
  if (ext === 'csv') {
    const sample = buffer.subarray(0, 1024);
    if (sample.includes(0)) return null;
    return ALLOWED['text/csv'];
  }

  if (sig?.mime === 'application/pdf' && ext === 'pdf') return sig;
  if (sig?.mime === 'image/png' && ext === 'png') return sig;
  if (sig?.mime === 'image/jpeg' && (ext === 'jpg' || ext === 'jpeg')) return sig;
  if (sig?.mime === 'image/webp' && ext === 'webp') return sig;

  // ZIP-based OOXML
  if (sig?.ext === 'zip') {
    if (ext === 'docx') return ALLOWED['application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (ext === 'xlsx') return ALLOWED['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
    if (ext === 'pptx') return ALLOWED['application/vnd.openxmlformats-officedocument.presentationml.presentation'];
    return null;
  }
  // OLE
  if (sig?.ext === 'ole') {
    if (ext === 'doc') return ALLOWED['application/msword'];
    if (ext === 'xls') return ALLOWED['application/vnd.ms-excel'];
    if (ext === 'ppt') return ALLOWED['application/vnd.ms-powerpoint'];
    return null;
  }

  return null;
}

export function attachmentDisplayName(originalName: string): string {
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
  return cleaned.length > 0 ? cleaned : 'Attachment';
}

export async function storeAttachmentFile(buffer: Buffer, ext: string): Promise<string> {
  const fileName = `att-${randomBytes(10).toString('hex')}.${ext}`;
  await writeFile(path.join(ATTACHMENT_DIR, fileName), buffer, { flag: 'wx' });
  return fileName;
}

export async function removeAttachmentFile(fileName: string | null | undefined): Promise<void> {
  if (!fileName || path.basename(fileName) !== fileName) return;
  try {
    await unlink(path.join(ATTACHMENT_DIR, fileName));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

export function attachmentUrl(fileName: string): string {
  return `/api/attachments/${encodeURIComponent(fileName)}`;
}
