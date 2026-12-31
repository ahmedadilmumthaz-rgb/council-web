import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { adminApi, errorMessage, fetchMilestones } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { useLang } from '../../lib/i18n';
import type { MediaAsset, Milestone, MilestoneInput, MilestoneStatus } from '../../lib/types';
import { BilingualField, Field, SelectField, inputClass } from '../../components/admin/Fields';

const STATUSES: MilestoneStatus[] = ['complete', 'in_progress', 'not_started', 'delayed'];

function emptyDraft(sortOrder: number): MilestoneInput {
  return {
    titleEn: '',
    titleDv: '',
    status: 'not_started',
    dueDate: null,
    sortOrder,
  };
}

function toDraft(milestone: Milestone): MilestoneInput {
  return {
    titleEn: milestone.titleEn,
    titleDv: milestone.titleDv,
    status: milestone.status,
    dueDate: milestone.dueDate,
    sortOrder: milestone.sortOrder,
  };
}

function MilestoneFields({
  value,
  onChange,
}: {
  value: MilestoneInput;
  onChange: (next: MilestoneInput) => void;
}) {
  const { t } = useLang();
  return (
    <div className="space-y-3">
      <BilingualField
        label={t('admin.fields.title')}
        en={value.titleEn}
        dv={value.titleDv}
        onEnChange={(titleEn) => onChange({ ...value, titleEn })}
        onDvChange={(titleDv) => onChange({ ...value, titleDv })}
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <SelectField
          label={t('admin.fields.milestoneStatus')}
          value={value.status}
          onChange={(status) => onChange({ ...value, status: status as MilestoneStatus })}
          options={STATUSES.map((status) => ({
            value: status,
            label: t(`milestoneStatus.${status}`),
          }))}
        />
        <Field label={t('admin.fields.dueDate')}>
          <input
            type="date"
            value={value.dueDate ?? ''}
            onChange={(e) => onChange({ ...value, dueDate: e.target.value || null })}
            className={inputClass}
          />
        </Field>
        <Field label={t('admin.fields.sortOrder')}>
          <input
            type="number"
            min={0}
            value={value.sortOrder}
            onChange={(e) => onChange({ ...value, sortOrder: Number(e.target.value) })}
            className={inputClass}
          />
        </Field>
      </div>
    </div>
  );
}

function MilestoneImagesEditor({
  milestone,
  onChanged,
}: {
  milestone: Milestone;
  onChanged: () => void;
}) {
  const { t } = useLang();
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    adminApi.media
      .list()
      .then((assets) => {
        if (active) setMedia(assets.filter((asset) => asset.kind === 'image'));
      })
      .catch(() => {
        // Uploading still works with media permission; listing is optional.
      });
    return () => {
      active = false;
    };
  }, []);

  const attached = new Set(milestone.images.map((image) => image.mediaAssetId));
  const available = media.filter((asset) => !attached.has(asset.id));

  const addAsset = async (asset: MediaAsset) => {
    setBusyId(asset.id);
    setError(null);
    try {
      await adminApi.milestones.addImage(milestone.id, { mediaAssetId: asset.id });
      await onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const uploadAndAdd = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const asset = await adminApi.media.upload(file);
      setMedia((current) => [asset, ...current]);
      await adminApi.milestones.addImage(milestone.id, { mediaAssetId: asset.id });
      await onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const removeImage = async (imageId: string) => {
    setBusyId(imageId);
    setError(null);
    try {
      await adminApi.milestones.removeImage(imageId);
      await onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="rounded-xl border border-ink-100 bg-sand-50/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink-800">{t('admin.milestones.images.title')}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{t('admin.milestones.images.hint')}</p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-primary-200 transition-colors hover:bg-primary-50">
          <Upload size={13} />
          {uploading ? t('admin.projects.cover.uploading') : t('admin.milestones.images.upload')}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            className="sr-only"
            disabled={uploading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void uploadAndAdd(file);
              event.target.value = '';
            }}
          />
        </label>
      </div>

      {milestone.images.length === 0 ? (
        <p className="mt-3 text-xs text-ink-500">{t('admin.milestones.images.none')}</p>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {milestone.images.map((image) => (
            <div key={image.id} className="relative overflow-hidden rounded-lg border border-ink-100 bg-white">
              <img src={image.url} alt={image.altText} className="h-24 w-full object-cover" />
              <button
                type="button"
                onClick={() => void removeImage(image.id)}
                disabled={busyId === image.id}
                aria-label={t('admin.milestones.images.remove')}
                className="absolute end-1.5 top-1.5 rounded-full bg-white/90 p-1 text-danger-700 shadow-sm ring-1 ring-danger-200 transition-colors hover:bg-white disabled:opacity-50"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}

      {available.length > 0 && (
        <div className="mt-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">
            {t('admin.milestones.images.library')}
          </p>
          <div className="mt-2 grid max-h-36 grid-cols-5 gap-2 overflow-y-auto pe-1 sm:grid-cols-8">
            {available.slice(0, 40).map((asset) => (
              <button
                key={asset.id}
                type="button"
                title={asset.title}
                disabled={busyId === asset.id}
                onClick={() => void addAsset(asset)}
                className="h-14 overflow-hidden rounded-lg ring-1 ring-ink-200 transition-opacity hover:opacity-80 disabled:opacity-40"
              >
                <img src={asset.url} alt={asset.altText || asset.title} className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <p className="mt-2 rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-xs text-danger-700">{error}</p>
      )}
    </div>
  );
}

function MilestoneRow({
  milestone,
  onChanged,
}: {
  milestone: Milestone;
  onChanged: () => void;
}) {
  const { t, pick, lang } = useLang();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<MilestoneInput>(() => toDraft(milestone));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await adminApi.milestones.update(milestone.id, draft);
      setEditing(false);
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(t('admin.deleteConfirm'))) return;
    setBusy(true);
    setError(null);
    try {
      await adminApi.milestones.remove(milestone.id);
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <li className="rounded-xl border border-ink-100 bg-white p-4">
      {editing ? (
        <div className="space-y-3">
          <MilestoneFields value={draft} onChange={setDraft} />
          <MilestoneImagesEditor milestone={milestone} onChanged={onChanged} />
          {error && <p className="text-sm text-danger-700">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={save}
              disabled={busy}
              className="rounded-full bg-primary-700 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-primary-800 disabled:opacity-60"
            >
              {busy ? t('admin.saving') : t('admin.save')}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(toDraft(milestone));
                setEditing(false);
              }}
              className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50"
            >
              {t('admin.cancel')}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink-900">
              {milestone.sortOrder}. {pick(milestone.titleEn, milestone.titleDv)}
            </p>
            <p className="mt-0.5 text-xs text-ink-500">
              {t(`milestoneStatus.${milestone.status}`)} · {formatDate(milestone.dueDate, lang)}
              {milestone.images.length > 0
                ? ` · ${t('admin.milestones.images.count', { count: milestone.images.length })}`
                : ''}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setEditing(true)}
              aria-label={t('admin.edit')}
              className="rounded-lg p-2 text-ink-500 transition-colors hover:bg-ink-50 hover:text-primary-700"
            >
              <Pencil size={15} />
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              aria-label={t('admin.delete')}
              className="rounded-lg p-2 text-ink-500 transition-colors hover:bg-danger-50 hover:text-danger-700 disabled:opacity-50"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      )}
      {!editing && error && <p className="mt-2 text-sm text-danger-700">{error}</p>}
    </li>
  );
}

export function MilestonesEditor({ projectId }: { projectId: string }) {
  const { t } = useLang();
  const [items, setItems] = useState<Milestone[] | null>(null);
  const [draft, setDraft] = useState<MilestoneInput>(() => emptyDraft(1));
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const all = await fetchMilestones();
      const mine = all
        .filter((milestone) => milestone.projectId === projectId)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      setItems(mine);
      setDraft((current) =>
        current.titleEn || current.titleDv
          ? current
          : emptyDraft(mine.length === 0 ? 1 : mine[mine.length - 1].sortOrder + 1)
      );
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
      await adminApi.milestones.create(projectId, draft);
      setDraft(emptyDraft(1));
      setAdding(false);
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
          {t('admin.milestones.title')}
        </h4>
        <button
          type="button"
          onClick={() => setAdding((value) => !value)}
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"
        >
          <Plus size={13} />
          {t('admin.milestones.add')}
        </button>
      </div>

      {adding && (
        <div className="mt-4 space-y-3 rounded-xl border border-ink-100 bg-white p-4">
          <MilestoneFields value={draft} onChange={setDraft} />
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
        <p className="mt-3 text-sm text-ink-500">{t('admin.milestones.none')}</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {items.map((milestone) => (
            <MilestoneRow key={milestone.id} milestone={milestone} onChanged={load} />
          ))}
        </ul>
      )}
    </section>
  );
}
