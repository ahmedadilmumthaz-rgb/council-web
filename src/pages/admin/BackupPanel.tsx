import { useRef, useState } from 'react';
import { AlertTriangle, Download, Loader2, RotateCcw, ShieldCheck, Upload } from 'lucide-react';
import { adminApi, errorMessage } from '../../lib/api';
import type { BackupRestoreSummary } from '../../lib/types';

const MAX_NOTE = 'Maximum archive size: 250 MB.';

export function BackupPanel() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BackupRestoreSummary | null>(null);

  const choose = (picked: File | null) => {
    setFile(picked);
    setError(null);
    setResult(null);
  };

  const restore = async () => {
    if (!file || !confirmed) return;
    if (!window.confirm('Restore this backup? All content and site settings on this site will be replaced with the backup.')) {
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const summary = await adminApi.backup.restore(file);
      setResult(summary);
      setFile(null);
      setConfirmed(false);
      if (inputRef.current) inputRef.current.value = '';
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-6 space-y-4">
      <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
            <ShieldCheck size={18} />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-ink-900">Backup &amp; restore</h2>
            <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-500">
              Create a full backup of this site’s content and settings — site settings, pages, publications, announcements,
              news, events, people, organisation structure, terms, committees, sittings, resolutions, documents, reports,
              services, galleries, forms, navigation and uploaded files (logos, fonts, media and attachments).
            </p>
            <p className="mt-2 max-w-3xl text-xs leading-relaxed text-ink-500">
              User accounts, roles, permissions and the audit log are not included in the backup and are never overwritten
              on restore, so production logins stay intact. A backup can be downloaded from the development site and
              restored on production after the same application version and database migrations are deployed.
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
          <div className="flex items-center gap-2">
            <Download size={17} className="text-primary-700" />
            <h3 className="font-display text-base font-bold text-ink-900">Download backup</h3>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink-500">
            Downloads a single ZIP archive containing the complete content/settings database data and every uploaded file.
            Keep it somewhere safe; it can be restored on another server with this page.
          </p>
          <div className="mt-4">
            <a
              href={adminApi.backup.downloadUrl}
              download
              className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"
            >
              <Download size={15} />
              Download backup (.zip)
            </a>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink-400">
            The archive includes all current content and uploads. Behind Cloudflare the request/upload limit is 100 MB;
            for larger backups download/upload through the VPS origin address or install over the local network.
          </p>
        </div>

        <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
          <div className="flex items-center gap-2">
            <Upload size={17} className="text-primary-700" />
            <h3 className="font-display text-base font-bold text-ink-900">Restore from backup</h3>
          </div>
          <div className="mt-2 rounded-xl border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-800">
            <p className="flex items-start gap-2">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>
                Restoring replaces <strong>all content and site settings</strong> (and uploaded files) on this site with
                the backup. User accounts, roles and audit logs are kept. This cannot be undone — take a backup of this
                site first.
              </span>
            </p>
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="shrink-0 rounded-full bg-primary-50 px-4 py-1.5 text-sm font-semibold text-primary-700 transition-colors hover:bg-primary-100"
              >
                Choose backup file
              </button>
              <span className="ms-3 text-sm text-ink-600">
                {file ? `${file.name} · ${(file.size / (1024 * 1024)).toFixed(1)} MB` : 'No file selected (.zip)'}
              </span>
              <input
                ref={inputRef}
                type="file"
                accept=".zip,application/zip"
                onChange={(e) => choose(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </div>

            <label className="flex items-start gap-2 text-sm text-ink-700">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-ink-300 text-primary-700"
              />
              I understand that restoring will replace all content and settings on this site.
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={restore}
                disabled={!file || !confirmed || busy}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-50"
              >
                {busy ? <Loader2 size={15} className="animate-spin" /> : <RotateCcw size={15} />}
                {busy ? 'Restoring…' : 'Restore backup'}
              </button>
            </div>
            <p className="text-xs text-ink-400">
              {MAX_NOTE} The backup must have been created by the same application/database version. Keep this tab open
              until the restore finishes.
            </p>

            {error && (
              <p className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>
            )}
            {result && (
              <div className="rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-sm text-success-700">
                <p className="font-semibold">Backup restored successfully.</p>
                <p className="mt-1">
                  Backup from {new Date(result.backupCreatedAt).toLocaleString()} — {result.rows.toLocaleString()} rows in{' '}
                  {result.tables} tables and {result.files} uploaded files restored.
                </p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-success-800 ring-1 ring-success-200 transition-colors hover:bg-success-100"
                >
                  <RotateCcw size={13} /> Reload site
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
