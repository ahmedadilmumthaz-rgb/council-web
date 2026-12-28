import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { adminApi, errorMessage } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import type { Person, Sitting } from '../../lib/types';

export function PersonPhoto({ person, onChanged }: { person: Person; onChanged: (person: Person) => void }) {
  const { t } = useLang();
  const { busy, error, run } = useUpload();

  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <h3 className="font-display text-lg font-bold text-ink-900">{t('admin.people.photo')}</h3>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        {person.photoUrl && <img src={person.photoUrl} alt="" className="h-24 w-24 rounded-2xl object-cover" />}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          disabled={busy}
          className="text-sm text-ink-600"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void run(async () => onChanged(await adminApi.people.uploadPhoto(person.id, file)));
          }}
        />
        {person.photoUrl && (
          <button type="button" disabled={busy} onClick={() => void run(async () => onChanged(await adminApi.people.removePhoto(person.id)))} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 hover:bg-danger-50">
            <Trash2 size={13} />{t('admin.attachments.remove')}
          </button>
        )}
      </div>
      {error && <p className="mt-3 text-sm text-danger-700">{error}</p>}
    </div>
  );
}

export function SittingFiles({ sitting, onChanged }: { sitting: Sitting; onChanged: (sitting: Sitting) => void }) {
  const { t } = useLang();
  const { busy, error, run } = useUpload();

  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <h3 className="font-display text-lg font-bold text-ink-900">{t('admin.attachments.title')}</h3>
      <p className="mt-1 text-xs text-ink-500">{t('admin.sittings.filesHint')} {t('admin.attachments.formats')}</p>
      {sitting.attachments.length === 0 ? (
        <p className="mt-3 text-sm text-ink-500">{t('admin.attachments.none')}</p>
      ) : (
        <ul className="mt-3 divide-y divide-ink-100">
          {sitting.attachments.map((file) => (
            <li key={file.id} className="flex items-center justify-between gap-3 py-2">
              <a href={file.url} target="_blank" rel="noreferrer" className="min-w-0 truncate text-sm font-medium text-primary-700 hover:underline">{file.name}</a>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(t('admin.attachments.removeConfirm'))) void run(async () => onChanged(await adminApi.sittings.removeAttachment(sitting.id, file.id)));
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 hover:bg-danger-50"
              >
                <Trash2 size={13} />{t('admin.attachments.remove')}
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        type="file"
        disabled={busy}
        className="mt-3 text-sm text-ink-600"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void run(async () => onChanged(await adminApi.sittings.uploadAttachment(sitting.id, file)));
        }}
      />
      {busy && <p className="mt-2 text-sm text-ink-500">{t('admin.attachments.uploading')}</p>}
      {error && <p className="mt-3 text-sm text-danger-700">{error}</p>}
    </div>
  );
}

function useUpload() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return { busy, error, run };
}
