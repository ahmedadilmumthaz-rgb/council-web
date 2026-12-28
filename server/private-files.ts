import type { NextFunction, Request, Response } from 'express';
import { sessionUser } from './auth';
import type { PermissionKey } from './authz';
import { prisma } from './prisma';

// Exactly the names storeAttachmentFile produces. Anything else is refused, so a
// different spelling of a private file cannot slip past the lookup below.
const STORED_NAME = /^\/att-[0-9a-f]{20}\.[a-z]+$/;

/** The permission needed to read a file, or null when it is public. */
async function privatePermission(file: string): Promise<PermissionKey | null> {
  const [document, report, sittingFile, publicationFile] = await Promise.all([
    prisma.document.findFirst({ where: { file, visibility: { not: 'public' } }, select: { id: true } }),
    prisma.report.findFirst({ where: { file, isPublished: false }, select: { id: true } }),
    prisma.sittingAttachment.findFirst({ where: { file, sitting: { isPublic: false } }, select: { id: true } }),
    prisma.publicationAttachment.findFirst({ where: { file, publication: { status: 'draft' } }, select: { id: true } }),
  ]);
  if (document) return 'documents.manage';
  if (report) return 'reports.manage';
  if (sittingFile) return 'sittings.manage';
  return publicationFile ? 'publications.manage' : null;
}

export async function guardAttachment(req: Request, res: Response, next: NextFunction): Promise<void> {
  const notFound = () => void res.status(404).json({ error: 'Not found.' });
  if (!STORED_NAME.test(req.path)) return notFound();

  const permission = await privatePermission(req.path.slice(1));
  if (!permission) return next();
  if (!(await sessionUser(req))?.permissions.includes(permission)) return notFound();
  res.setHeader('Cache-Control', 'private, no-store');
  next();
}
