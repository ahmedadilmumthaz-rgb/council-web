import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { adminApi, errorMessage, fetchMilestones } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { useLang } from '../../lib/i18n';
import type { Milestone, MilestoneInput, MilestoneStatus } from '../../lib/types';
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
