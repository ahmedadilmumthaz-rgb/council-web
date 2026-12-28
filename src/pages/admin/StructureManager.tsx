import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { adminApi, errorMessage } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import type { OrgUnit, OrgUnitInput } from '../../lib/types';
import { BilingualField, Field, SelectField, inputClass } from '../../components/admin/Fields';

/** Units in chart order, each with how deep it sits. */
function flatten(units: OrgUnit[], parentId: string | null = null, depth = 0): { unit: OrgUnit; depth: number }[] {
  return units
    .filter((unit) => unit.parentId === parentId)
    .flatMap((unit) => [{ unit, depth }, ...flatten(units, unit.id, depth + 1)]);
}

export function StructureManager() {
  const { t, pick } = useLang();
  const [units, setUnits] = useState<OrgUnit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<OrgUnit | 'new' | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setUnits(await adminApi.structure.list());
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.structure.deleteConfirm'))) return;
    try { await adminApi.structure.remove(id); await load(); } catch (err) { setError(errorMessage(err)); }
  };

  if (editing) {
    return (
      <div className="mt-6">
        <UnitForm
          initial={editing === 'new' ? null : editing}
          units={units}
          onCancel={() => setEditing(null)}
          onSaved={() => { setEditing(null); void load(); }}
        />
      </div>
    );
  }

  return (
    <section className="mt-6">
      <div className="flex justify-end">
        <button onClick={() => setEditing('new')} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card hover:bg-primary-800">
          <Plus size={15} />{t('admin.structure.add')}
        </button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <ul className="mt-4 divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {units.length === 0 && <li className="px-5 py-10 text-sm text-ink-500">{t('structure.empty')}</li>}
        {flatten(units).map(({ unit, depth }) => (
          <li key={unit.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
            <div className="min-w-0 flex-1" style={{ paddingInlineStart: depth * 24 }}>
              <p className="font-medium text-ink-900">{pick(unit.nameEn, unit.nameDv)}</p>
              <p className="text-xs text-ink-500">{pick(unit.roleEn, unit.roleDv)}</p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setEditing(unit)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 hover:bg-primary-50"><Pencil size={13} />{t('admin.edit')}</button>
              <button onClick={() => remove(unit.id)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 hover:bg-danger-50"><Trash2 size={13} />{t('admin.delete')}</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function UnitForm({ initial, units, onSaved, onCancel }: { initial: OrgUnit | null; units: OrgUnit[]; onSaved: () => void; onCancel: () => void }) {
  const { t, pick } = useLang();
  const [form, setForm] = useState<OrgUnitInput>({
    nameEn: initial?.nameEn ?? '',
    nameDv: initial?.nameDv ?? '',
    roleEn: initial?.roleEn ?? '',
    roleDv: initial?.roleDv ?? '',
    parentId: initial?.parentId ?? null,
    sortOrder: initial?.sortOrder ?? 0,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = <K extends keyof OrgUnitInput>(key: K, value: OrgUnitInput[K]) => setForm((c) => ({ ...c, [key]: value }));

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (initial) await adminApi.structure.update(initial.id, form);
      else await adminApi.structure.create(form);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <div className="flex justify-end">
        <button type="button" onClick={onCancel} className="text-sm font-medium text-ink-500 hover:text-ink-900">{t('admin.cancel')}</button>
      </div>
      <BilingualField label={t('admin.people.field.name')} en={form.nameEn} dv={form.nameDv} onEnChange={(v) => update('nameEn', v)} onDvChange={(v) => update('nameDv', v)} />
      <BilingualField label={t('admin.structure.role')} en={form.roleEn} dv={form.roleDv} onEnChange={(v) => update('roleEn', v)} onDvChange={(v) => update('roleDv', v)} required={false} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label={t('admin.structure.parent')}
          value={form.parentId ?? ''}
          onChange={(v) => update('parentId', v || null)}
          options={[{ value: '', label: '—' }, ...units.filter((u) => u.id !== initial?.id).map((u) => ({ value: u.id, label: `${pick(u.nameEn, u.nameDv)} · ${pick(u.roleEn, u.roleDv)}` }))]}
        />
        <Field label={t('admin.structure.order')}><input type="number" min={0} value={form.sortOrder} onChange={(e) => update('sortOrder', Number(e.target.value))} className={inputClass} /></Field>
      </div>
      {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <button type="submit" disabled={saving} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card hover:bg-primary-800 disabled:opacity-60">{saving ? t('admin.saving') : t('admin.save')}</button>
    </form>
  );
}
