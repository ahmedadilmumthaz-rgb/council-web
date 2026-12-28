import { useState } from 'react';
import { adminApi, errorMessage } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import type { Project, ProjectInput } from '../../lib/types';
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
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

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
