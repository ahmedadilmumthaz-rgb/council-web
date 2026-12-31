import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { adminApi, errorMessage } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import type { MediaAsset, Project, ProjectInput } from '../../lib/types';
import { BilingualField, Field, SelectField, inputClass } from '../../components/admin/Fields';
import { MilestonesEditor } from './MilestonesEditor';
import { ProgressUpdatesEditor } from './ProgressUpdatesEditor';

const SECTORS: Project['sector'][] = [
  'transport',
  'energy',
  'water',
  'education',
  'health',
  'public_buildings',
  'digital',
];

const STATUSES: Project['status'][] = ['on_track', 'delayed', 'completed', 'at_risk'];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function ProjectForm({
  initial,
  onSaved,
  onCancel,
}: {
  initial: Project | null;
  onSaved: (project: Project) => void;
  onCancel: () => void;
}) {
  const { t } = useLang();
  const [saved, setSaved] = useState<Project | null>(initial);
  const [form, setForm] = useState({
    reference: initial?.reference ?? '',
    titleEn: initial?.titleEn ?? '',
    titleDv: initial?.titleDv ?? '',
    sector: initial?.sector ?? 'transport',
    districtEn: initial?.districtEn ?? '',
    districtDv: initial?.districtDv ?? '',
    contractorEn: initial?.contractorEn ?? '',
    contractorDv: initial?.contractorDv ?? '',
    awardAmount: String(initial?.awardAmount ?? 0),
    awardDate: initial?.awardDate ?? todayIso(),
    dueDate: initial?.dueDate ?? '',
    progress: String(initial?.progress ?? 0),
    status: initial?.status ?? 'on_track',
    descriptionEn: initial?.descriptionEn ?? '',
    descriptionDv: initial?.descriptionDv ?? '',
    coverMediaId: initial?.coverMediaId ?? null,
    coverImageUrl: initial?.coverImageUrl ?? null,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    adminApi.media
      .list()
      .then((assets) => {
        if (active) setMedia(assets.filter((asset) => asset.kind === 'image'));
      })
      .catch(() => {
        // Uploading a cover still works when the user has media permission; listing is optional.
      });
    return () => {
      active = false;
    };
  }, []);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const uploadCover = async (file: File) => {
    setMediaBusy(true);
    setMediaError(null);
    try {
      const asset = await adminApi.media.upload(file);
      setMedia((current) => [asset, ...current]);
      setForm((current) => ({ ...current, coverMediaId: asset.id, coverImageUrl: asset.url }));
    } catch (err) {
      setMediaError(errorMessage(err));
    } finally {
      setMediaBusy(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const payload: ProjectInput = {
      reference: form.reference.trim(),
      titleEn: form.titleEn.trim(),
      titleDv: form.titleDv.trim(),
      sector: form.sector,
      districtEn: form.districtEn.trim(),
      districtDv: form.districtDv.trim(),
      contractorEn: form.contractorEn.trim(),
      contractorDv: form.contractorDv.trim(),
      awardAmount: Number(form.awardAmount) || 0,
      awardDate: form.awardDate,
      dueDate: form.dueDate || null,
      progress: Math.min(100, Math.max(0, Math.round(Number(form.progress) || 0))),
      status: form.status,
      descriptionEn: form.descriptionEn,
      descriptionDv: form.descriptionDv,
      coverMediaId: form.coverMediaId,
    };

    try {
      const result = saved
        ? await adminApi.projects.update(saved.id, payload)
        : await adminApi.projects.create(payload);
      setSaved(result);
      onSaved(result);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={submit}
        className="space-y-5 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-lg font-bold text-ink-900">
            {initial ? t('admin.edit') : t('admin.new.project')}
          </h3>
          <p className="text-[11px] text-ink-400">{t('admin.requiredBoth')}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t('admin.fields.reference')}>
            <input
              dir="ltr"
              required
              value={form.reference}
              onChange={(e) => update('reference', e.target.value)}
              className={inputClass}
            />
          </Field>
          <SelectField
            label={t('admin.fields.sector')}
            value={form.sector}
            onChange={(value) => update('sector', value as Project['sector'])}
            options={SECTORS.map((value) => ({
              value,
              label: t(`sector.${value}`),
            }))}
          />
          <SelectField
            label={t('admin.fields.status')}
            value={form.status}
            onChange={(value) => update('status', value as Project['status'])}
            options={STATUSES.map((value) => ({
              value,
              label: t(`projectStatus.${value}`),
            }))}
          />
        </div>

        <BilingualField
          label={t('admin.fields.title')}
          en={form.titleEn}
          dv={form.titleDv}
          onEnChange={(value) => update('titleEn', value)}
          onDvChange={(value) => update('titleDv', value)}
        />

        <BilingualField
          label={t('admin.fields.district')}
          en={form.districtEn}
          dv={form.districtDv}
          onEnChange={(value) => update('districtEn', value)}
          onDvChange={(value) => update('districtDv', value)}
        />

        <BilingualField
          label={t('admin.fields.contractor')}
          en={form.contractorEn}
          dv={form.contractorDv}
          onEnChange={(value) => update('contractorEn', value)}
          onDvChange={(value) => update('contractorDv', value)}
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t('admin.fields.awardAmount')}>
            <input
              type="number"
              min={0}
              step={0.01}
              value={form.awardAmount}
              onChange={(e) => update('awardAmount', e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={t('admin.fields.progress')}>
            <input
              type="number"
              min={0}
              max={100}
              value={form.progress}
              onChange={(e) => update('progress', e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={t('admin.fields.awardDate')}>
            <input
              type="date"
              required
              value={form.awardDate}
              onChange={(e) => update('awardDate', e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={t('admin.fields.dueDate')}>
            <input
              type="date"
              value={form.dueDate}
              onChange={(e) => update('dueDate', e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>

        <BilingualField
          label={t('admin.fields.description')}
          en={form.descriptionEn}
          dv={form.descriptionDv}
          onEnChange={(value) => update('descriptionEn', value)}
          onDvChange={(value) => update('descriptionDv', value)}
          multiline
          rows={5}
        />

        <div className="rounded-2xl border border-ink-100 bg-sand-50/60 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-display text-sm font-bold text-ink-900">{t('admin.projects.cover.title')}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{t('admin.projects.cover.hint')}</p>
            </div>
            {form.coverMediaId && (
              <button
                type="button"
                onClick={() => setForm((current) => ({ ...current, coverMediaId: null, coverImageUrl: null }))}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"
              >
                <Trash2 size={12} />
                {t('admin.projects.cover.remove')}
              </button>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-start gap-4">
            <div className="flex h-32 w-52 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-ink-200 bg-white">
              {form.coverImageUrl ? (
                <img src={form.coverImageUrl} alt={initial?.coverImageAlt ?? ''} className="h-full w-full object-cover" />
              ) : (
                <span className="flex flex-col items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-ink-400">
                  <ImagePlus size={20} />
                  {t('admin.projects.cover.none')}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800">
                <Upload size={14} />
                {mediaBusy ? t('admin.projects.cover.uploading') : t('admin.projects.cover.upload')}
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                  className="sr-only"
                  disabled={mediaBusy}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void uploadCover(file);
                    event.target.value = '';
                  }}
                />
              </label>
              {media.length > 0 && (
                <>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-ink-400">{t('admin.projects.cover.library')}</p>
                  <div className="grid max-h-32 grid-cols-5 gap-2 overflow-y-auto pe-1 sm:grid-cols-7">
                    {media.slice(0, 35).map((asset) => (
                      <button
                        key={asset.id}
                        type="button"
                        title={asset.title}
                        aria-pressed={form.coverMediaId === asset.id}
                        onClick={() => setForm((current) => ({ ...current, coverMediaId: asset.id, coverImageUrl: asset.url }))}
                        className={`h-14 overflow-hidden rounded-lg ${form.coverMediaId === asset.id ? 'ring-2 ring-primary-600' : 'ring-1 ring-ink-200'}`}
                      >
                        <img src={asset.url} alt={asset.altText || asset.title} className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                </>
              )}
              {mediaError && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-xs text-danger-700">{mediaError}</p>}
            </div>
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60"
          >
            {saving ? t('admin.saving') : t('admin.save')}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50"
          >
            {t('admin.cancel')}
          </button>
        </div>
      </form>

      {saved ? (
        <>
          <MilestonesEditor projectId={saved.id} />
          <ProgressUpdatesEditor projectId={saved.id} />
        </>
      ) : (
        <p className="rounded-xl border border-dashed border-ink-200 bg-white px-4 py-3 text-xs text-ink-500">
          {t('admin.milestones.saveFirst')}
        </p>
      )}
    </div>
  );
}
