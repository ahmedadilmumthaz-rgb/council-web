import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Upload } from 'lucide-react';
import { adminApi, errorMessage, fetchSettings } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import type { DhivehiFont } from '../../lib/types';

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = '.woff2,.woff,.ttf,.otf';
const VALID_NAME = /\.(woff2|woff|ttf|otf)$/i;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FontPanel({
  onFontChanged,
}: {
  onFontChanged: (font: DhivehiFont | null) => void;
}) {
  const { t } = useLang();
  const [current, setCurrent] = useState<DhivehiFont | null>(null);
  const [ready, setReady] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    fetchSettings()
      .then((settings) => {
        if (active) setCurrent(settings.dhivehiFont);
      })
      .catch(() => {
        // The current font simply shows as unknown; uploading still works.
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const clearInput = () => {
    setFile(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const choose = (picked: File | null) => {
    setError(null);
    setNotice(null);
    if (!picked) {
      setFile(null);
      return;
    }
    if (!VALID_NAME.test(picked.name)) {
      setError(t('admin.font.errorType'));
      clearInput();
      return;
    }
    if (picked.size > MAX_BYTES) {
      setError(t('admin.font.errorSize'));
      clearInput();
      return;
    }
    setFile(picked);
  };

  const upload = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const settings = await adminApi.font.upload(file);
      setCurrent(settings.dhivehiFont);
      onFontChanged(settings.dhivehiFont);
      clearInput();
      setNotice(t('admin.font.uploaded'));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(t('admin.font.removeConfirm'))) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const settings = await adminApi.font.remove();
      setCurrent(settings.dhivehiFont);
      onFontChanged(settings.dhivehiFont);
      setNotice(t('admin.font.removed'));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const previewStyle = { fontFamily: "var(--font-dhivehi, 'Noto Sans Thaana')" };

  return (
    <section className="mt-6 space-y-4">
      <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <h2 className="font-display text-lg font-bold text-ink-900">{t('admin.font.title')}</h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-500">
          {t('admin.font.subtitle')}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-ink-100 bg-sand-50 px-4 py-3">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
            {t('admin.font.current')}
          </span>
          <span className="font-display text-sm font-semibold text-ink-900">
            {ready ? (current ? current.name : t('admin.font.default')) : '…'}
          </span>
        </div>

        <div className="mt-5 space-y-3">
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-500">
              {t('admin.font.choose')}
            </span>
            <div className="mt-1.5 flex items-center gap-3 rounded-xl border border-ink-200 bg-white px-3 py-2.5 shadow-sm">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="shrink-0 rounded-full bg-primary-50 px-4 py-1.5 text-sm font-semibold text-primary-700 transition-colors hover:bg-primary-100"
              >
                {t('admin.font.browse')}
              </button>
              <span className="min-w-0 flex-1 truncate text-sm text-ink-600" dir="ltr">
                {file ? `${file.name} · ${formatBytes(file.size)}` : t('admin.font.noFile')}
              </span>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT}
              onChange={(e) => choose(e.target.files?.[0] ?? null)}
              className="sr-only"
            />
            <p className="mt-1.5 text-[11px] text-ink-400">{t('admin.font.formats')}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={upload}
              disabled={!file || busy}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60"
            >
              <Upload size={15} />
              {busy ? t('admin.font.uploading') : t('admin.font.upload')}
            </button>
            {current && (
              <button
                type="button"
                onClick={remove}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50 disabled:opacity-60"
              >
                <RotateCcw size={15} />
                {t('admin.font.remove')}
              </button>
            )}
          </div>

          {error && (
            <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">
              {error}
            </p>
          )}
          {notice && !error && (
            <p className="rounded-xl border border-success-200 bg-success-50 px-3 py-2 text-sm text-success-700">
              {notice}
            </p>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <h3 className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
          {t('admin.font.preview')}
        </h3>
        <div style={previewStyle} className="mt-3 space-y-3">
          <p dir="rtl" className="text-lg leading-relaxed text-ink-900">
            {t('admin.font.previewDv')}
          </p>
          <p dir="ltr" className="text-base text-ink-700">
            {t('admin.font.previewEn')}
          </p>
        </div>
      </div>
    </section>
  );
}
