import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { adminApi, errorMessage } from '../../lib/api';
import { BilingualField, Field, SelectField, inputClass } from '../../components/admin/Fields';
import { STAT_ICONS, statIcon } from '../../lib/statIcons';
import type { IslandStat, IslandStatInput } from '../../lib/types';

/** CMS editor for the island statistic cards shown below the Home page hero. */
export function IslandStatsManager() {
  const [items, setItems] = useState<IslandStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<IslandStat | 'new' | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setItems(await adminApi.islandStats.list());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm('Delete this statistic card?')) return;
    try {
      await adminApi.islandStats.remove(id);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  if (editing) {
    return (
      <div className="mt-6">
        <IslandStatForm
          initial={editing === 'new' ? null : editing}
          nextOrder={items.length}
          onCancel={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      </div>
    );
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-ink-900">Island statistics</h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-500">
            Stat cards shown directly below the hero on the Home page. Each card has an icon, a value, a title and a short
            “why it matters” line. Titles and descriptions are bilingual; inactive cards are hidden.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing('new')}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"
        >
          <Plus size={15} /> Add statistic
        </button>
      </div>

      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}

      <ul className="mt-4 divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {loading && <li className="px-5 py-10 text-sm text-ink-500">Loading statistics…</li>}
        {!loading && items.length === 0 && <li className="px-5 py-10 text-sm text-ink-500">No statistics yet.</li>}
        {!loading &&
          items.map((stat) => {
            const Icon = statIcon(stat.icon);
            return (
              <li key={stat.id} className="flex flex-wrap items-start gap-4 px-5 py-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-700">
                  <Icon size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-bold text-ink-900">{stat.valueEn || stat.valueDv || '—'}</span>
                    <p className="text-sm font-semibold text-ink-800">{stat.labelEn || stat.labelDv}</p>
                    {stat.labelDv && <span className="text-xs text-ink-400" dir="rtl">{stat.labelDv}</span>}
                    {!stat.isActive && (
                      <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold text-ink-600">Inactive</span>
                    )}
                    <span className="rounded-full bg-ink-50 px-2 py-0.5 text-[10px] font-semibold text-ink-500">Order {stat.sortOrder}</span>
                  </div>
                  {(stat.descriptionEn || stat.descriptionDv) && (
                    <p className="mt-1 text-xs text-ink-500">
                      {stat.descriptionEn}
                      {stat.descriptionDv ? ` · ${stat.descriptionDv}` : ''}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(stat)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"
                  >
                    <Pencil size={13} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(stat.id)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </li>
            );
          })}
      </ul>
    </section>
  );
}

function IslandStatForm({
  initial,
  nextOrder,
  onSaved,
  onCancel,
}: {
  initial: IslandStat | null;
  nextOrder: number;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<IslandStatInput>({
    labelEn: initial?.labelEn ?? '',
    labelDv: initial?.labelDv ?? '',
    valueEn: initial?.valueEn ?? '',
    valueDv: initial?.valueDv ?? '',
    descriptionEn: initial?.descriptionEn ?? '',
    descriptionDv: initial?.descriptionDv ?? '',
    icon: initial?.icon ?? 'users',
    sortOrder: initial?.sortOrder ?? nextOrder,
    isActive: initial?.isActive ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const update = <K extends keyof IslandStatInput>(key: K, value: IslandStatInput[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (initial) await adminApi.islandStats.update(initial.id, form);
      else await adminApi.islandStats.create(form);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  const PreviewIcon = statIcon(form.icon);

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary-50 text-primary-700">
            <PreviewIcon size={19} />
          </span>
          <h3 className="font-display text-lg font-bold text-ink-900">{initial ? 'Edit statistic' : 'New statistic'}</h3>
        </div>
        <button type="button" onClick={onCancel} className="text-sm font-medium text-ink-500 hover:text-ink-900">
          Cancel
        </button>
      </div>

      <SelectField
        label="Icon"
        value={form.icon}
        onChange={(value) => update('icon', value)}
        options={STAT_ICONS.map((entry) => ({ value: entry.key, label: entry.label }))}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Value (English)" hint="For example: 1,860 · 930 / 870 · 42.5 ha">
          <input
            dir="auto"
            value={form.valueEn}
            onChange={(e) => update('valueEn', e.target.value)}
            placeholder="—"
            className={inputClass}
          />
        </Field>
        <Field label="Value (Dhivehi)" hint="Leave empty to use the English value for Dhivehi too.">
          <input
            dir="auto"
            value={form.valueDv}
            onChange={(e) => update('valueDv', e.target.value)}
            placeholder="—"
            className={inputClass}
          />
        </Field>
      </div>

      <BilingualField
        label="Title"
        en={form.labelEn}
        dv={form.labelDv}
        onEnChange={(value) => update('labelEn', value)}
        onDvChange={(value) => update('labelDv', value)}
        placeholderEn="e.g. Total population"
        placeholderDv="ޖުމްލަ އާބާދީ"
      />
      <BilingualField
        label="Why it matters"
        en={form.descriptionEn}
        dv={form.descriptionDv}
        onEnChange={(value) => update('descriptionEn', value)}
        onDvChange={(value) => update('descriptionDv', value)}
        placeholderEn="e.g. Community size"
        placeholderDv="މުޖުތަމަޢުގެ ބޮޑުމިން"
        required={false}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Sort order">
          <input
            type="number"
            min={0}
            value={form.sortOrder}
            onChange={(e) => update('sortOrder', Number(e.target.value) || 0)}
            className={inputClass}
          />
        </Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-ink-700">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(e) => update('isActive', e.target.checked)}
            className="h-4 w-4 rounded border-ink-300 text-primary-700"
          />
          Active (shown on the public home page)
        </label>
      </div>

      {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <button
        type="submit"
        disabled={saving}
        className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60"
      >
        {saving ? 'Saving…' : 'Save statistic'}
      </button>
    </form>
  );
}
