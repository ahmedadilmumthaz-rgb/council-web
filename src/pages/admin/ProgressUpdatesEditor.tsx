import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { adminApi, errorMessage } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { useLang } from '../../lib/i18n';
import type { ProjectUpdate } from '../../lib/types';
import { Field, TranslatableInput, inputClass } from '../../components/admin/Fields';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function ProgressUpdatesEditor({ projectId }: { projectId: string }) {
  const { t, pick, lang } = useLang();
  const [items, setItems] = useState<ProjectUpdate[] | null>(null);
  const [form, setForm] = useState({ progress: 0, noteEn: '', noteDv: '', date: todayIso() });
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const rows = await adminApi.projectUpdates.list(projectId);
      setItems(rows);
    } catch (err) {
      setError(errorMessage(err));
      setItems([]);
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  const add = async () => {
    setBusy(true);
    setError(null);
    try {
      await adminApi.projectUpdates.create(projectId, form);
      setForm({ progress: 0, noteEn: '', noteDv: '', date: todayIso() });
      setAdding(false);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.progress.removeConfirm'))) return;
    setBusy(true);
    setError(null);
    try {
      await adminApi.projectUpdates.remove(id);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-ink-100 bg-sand-50 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-display text-sm font-bold uppercase tracking-wide text-ink-700">
          {t('admin.progress.title')}
        </h4>
        <button
          type="button"
          onClick={() => setAdding((value) => !value)}
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"
        >
          <Plus size={13} />
          {t('admin.progress.add')}
        </button>
      </div>

      {adding && (
        <div className="mt-4 space-y-3 rounded-xl border border-ink-100 bg-white p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('admin.progress.field.progress')}>
              <input
                type="number"
                min={0}
                max={100}
                value={form.progress}
                onChange={(e) => setForm((c) => ({ ...c, progress: Math.min(100, Math.max(0, Number(e.target.value) || 0)) }))}
                className={inputClass}
              />
            </Field>
            <Field label={t('admin.progress.field.date')}>
              <input type="date" value={form.date} onChange={(e) => setForm((c) => ({ ...c, date: e.target.value }))} className={inputClass} />
            </Field>
          </div>
          <Field label={t('admin.progress.field.noteEn')}>
            <TranslatableInput language="en" value={form.noteEn} onChange={(v) => setForm((c) => ({ ...c, noteEn: v }))} onTranslated={(v) => setForm((c) => ({ ...c, noteDv: v }))} />
          </Field>
          <Field label={t('admin.progress.field.noteDv')}>
            <TranslatableInput language="dv" value={form.noteDv} onChange={(v) => setForm((c) => ({ ...c, noteDv: v }))} onTranslated={(v) => setForm((c) => ({ ...c, noteEn: v }))} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={add}
              disabled={busy}
              className="rounded-full bg-primary-700 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-primary-800 disabled:opacity-60"
            >
              {busy ? t('admin.saving') : t('admin.save')}
            </button>
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50"
            >
              {t('admin.cancel')}
            </button>
          </div>
        </div>
      )}

      {error && <p className="mt-3 text-sm text-danger-700">{error}</p>}

      {items === null ? null : items.length === 0 ? (
        <p className="mt-3 text-sm text-ink-500">{t('admin.progress.none')}</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {items.map((update) => (
            <li key={update.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-100 bg-white p-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-primary-50 px-2 py-0.5 text-xs font-semibold text-primary-700">{update.progress}%</span>
                  <span className="text-xs text-ink-500">{formatDate(update.date, lang)}</span>
                </div>
                {(update.noteEn || update.noteDv) && <p className="mt-1 text-sm text-ink-700">{pick(update.noteEn, update.noteDv)}</p>}
              </div>
              <button
                type="button"
                onClick={() => remove(update.id)}
                disabled={busy}
                aria-label={t('admin.delete')}
                className="rounded-lg p-2 text-ink-500 transition-colors hover:bg-danger-50 hover:text-danger-700 disabled:opacity-50"
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
