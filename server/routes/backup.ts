import { Router, type NextFunction } from 'express';
import multer from 'multer';
import { audit } from '../audit';
import { requireSuperAdmin } from '../auth';
import { MAX_BACKUP_BYTES, createBackup, restoreBackup } from '../backup';
import { ApiError } from '../validation';

export const backupRouter = Router();

const backupUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BACKUP_BYTES, files: 1 },
}).single('backup');

backupRouter.get('/', requireSuperAdmin, async (_req, res, next) => {
  try {
    const { zip, manifest } = await createBackup();
    const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
    await audit(res.locals.user, 'backup.download', 'system', null, {
      tables: Object.keys(manifest.tables).length,
      uploads: manifest.uploads,
      createdAt: manifest.createdAt,
    });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="gazette-backup-${stamp}.zip"`);
    res.setHeader('Content-Length', String(zip.byteLength));
    res.setHeader('Cache-Control', 'no-store');
    res.send(zip);
  } catch (error) {
    next(error);
  }
});

backupRouter.post('/restore', requireSuperAdmin, (req, res, next: NextFunction) => {
  backupUpload(req, res, (error: unknown) => {
    if (error) {
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        next(new ApiError(413, 'Backup file is too large (maximum 250 MB).'));
        return;
      }
      next(new ApiError(400, 'Backup upload failed.'));
      return;
    }
    if (!req.file) {
      next(new ApiError(400, 'Choose a backup file (.zip) to restore.'));
      return;
    }
    void (async () => {
      const summary = await restoreBackup(req.file!.buffer);
      await audit(res.locals.user, 'backup.restore', 'system', null, { ...summary });
      res.json({ ok: true, ...summary });
    })().catch(next);
  });
});
