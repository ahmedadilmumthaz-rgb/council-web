import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { adminApi, errorMessage } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import { BilingualField, Field, SelectField, TranslatableInput, inputClass } from '../../components/admin/Fields';
import { PersonPhoto } from './RecordFiles';
import type { Appointment, GovernanceBody, Person, PersonInput, Term } from '../../lib/types';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const BODY_OPTIONS = ['council', 'wdc', 'staff'] as const;

export function PeopleManager() {
  const { t, pick } = useLang();
  const [items, setItems] = useState<Person[]>([]);
  const [terms, setTerms] = useState<Term[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Person | 'new' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [people, termList] = await Promise.all([adminApi.people.list(), adminApi.terms.list()]);
      setItems(people);
      setTerms(termList);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.people.deleteConfirm'))) return;
    try { await adminApi.people.remove(id); await load(); } catch (err) { setError(errorMessage(err)); }
  };

  if (editing) {
    return (
      <div className="mt-6 space-y-6">
        <PersonForm
          initial={editing === 'new' ? null : editing}
          onCancel={() => setEditing(null)}
          onSaved={(saved) => { if (editing === 'new') { setEditing(null); void load(); } else setEditing(saved); }}
        />
        {editing !== 'new' && <PersonPhoto person={editing} onChanged={setEditing} />}
        {editing !== 'new' && (
          <AppointmentsEditor
            personId={editing.id}
            appointments={editing.appointments}
            terms={terms}
            onChanged={(appointments) => setEditing({ ...editing, appointments })}
          />
        )}
      </div>
    );
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">{loading ? t('loading.default') : t('admin.people.count', { count: items.length })}</p>
        <button onClick={() => setEditing('new')} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800">
          <Plus size={15} />{t('admin.people.add')}
        </button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {loading ? <div className="px-5 py-10 text-sm text-ink-500">{t('loading.default')}</div> : items.length === 0 ? <div className="px-5 py-10 text-sm text-ink-500">{t('admin.people.none')}</div> : (
          <ul className="divide-y divide-ink-100">
            {items.map((person) => (
              <li key={person.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-ink-900">{pick(person.nameEn, person.nameDv)}</p>
                    {!person.isActive && <span className="rounded-full bg-danger-50 px-2 py-0.5 text-[10px] font-semibold text-danger-700">{t('admin.people.inactive')}</span>}
                  </div>
                  <p className="mt-1 text-xs text-ink-500">
                    {person.appointments.filter((a) => a.isCurrent).length > 0
                      ? person.appointments.filter((a) => a.isCurrent).map((a) => pick(a.positionEn, a.positionDv)).join(' · ')
                      : t('admin.people.noAppointments')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setEditing(person)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"><Pencil size={13} />{t('admin.edit')}</button>
                  <button onClick={() => remove(person.id)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"><Trash2 size={13} />{t('admin.delete')}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function PersonForm({ initial, onSaved, onCancel }: { initial: Person | null; onSaved: (person: Person) => void; onCancel: () => void }) {
  const { t } = useLang();
  const [form, setForm] = useState({
    nameEn: initial?.nameEn ?? '',
    nameDv: initial?.nameDv ?? '',
    titleEn: initial?.titleEn ?? '',
    titleDv: initial?.titleDv ?? '',
    biographyEn: initial?.biographyEn ?? '',
    biographyDv: initial?.biographyDv ?? '',
    email: initial?.email ?? '',
    phone: initial?.phone ?? '',
    isActive: initial?.isActive ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((c) => ({ ...c, [key]: value }));

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: PersonInput = {
      nameEn: form.nameEn.trim(),
      nameDv: form.nameDv.trim(),
      titleEn: form.titleEn.trim(),
      titleDv: form.titleDv.trim(),
      biographyEn: form.biographyEn,
      biographyDv: form.biographyDv,
      email: form.email.trim(),
      phone: form.phone.trim(),
      isActive: form.isActive,
    };
    try {
      const saved = initial ? await adminApi.people.update(initial.id, payload) : await adminApi.people.create(payload);
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-ink-900">{initial ? t('admin.people.edit') : t('admin.people.new')}</h3>
        <button type="button" onClick={onCancel} className="text-sm font-medium text-ink-500 hover:text-ink-900">{t('admin.cancel')}</button>
      </div>
      <BilingualField label={t('admin.people.field.name')} en={form.nameEn} dv={form.nameDv} onEnChange={(v) => update('nameEn', v)} onDvChange={(v) => update('nameDv', v)} />
      <BilingualField label={t('admin.people.field.title')} en={form.titleEn} dv={form.titleDv} onEnChange={(v) => update('titleEn', v)} onDvChange={(v) => update('titleDv', v)} required={false} />
      <BilingualField label={t('admin.people.field.biography')} en={form.biographyEn} dv={form.biographyDv} onEnChange={(v) => update('biographyEn', v)} onDvChange={(v) => update('biographyDv', v)} multiline rows={4} required={false} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('admin.people.field.email')}><input type="email" dir="ltr" value={form.email} onChange={(e) => update('email', e.target.value)} className={inputClass} /></Field>
        <Field label={t('admin.people.field.phone')}><input dir="ltr" value={form.phone} onChange={(e) => update('phone', e.target.value)} className={inputClass} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-ink-700">
        <input type="checkbox" checked={form.isActive} onChange={(e) => update('isActive', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
        {t('admin.people.field.isActive')}
      </label>
      {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <button type="submit" disabled={saving} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{saving ? t('admin.saving') : t('admin.save')}</button>
    </form>
  );
}

function AppointmentsEditor({ personId, appointments, terms, onChanged }: { personId: string; appointments: Appointment[]; terms: Term[]; onChanged: (appointments: Appointment[]) => void }) {
  const { t, pick } = useLang();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ body: 'council' as GovernanceBody, positionEn: '', positionDv: '', termId: '', startDate: todayIso(), endDate: '', isCurrent: true });

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((c) => ({ ...c, [key]: value }));

  // Term numbers are counted per body (Council Term 5, WDC Term 3, …), so only
  // terms belonging to the selected body can be attached to the appointment.
  const bodyTerms = terms
    .filter((term) => term.body === form.body)
    .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || (b.number ?? 0) - (a.number ?? 0));

  // Choosing a term fills the appointment dates from that term (and leaves
  // them blank for the end date when the term is open-ended).
  const selectTerm = (termId: string) => {
    setForm((current) => {
      const term = terms.find((item) => item.id === termId && item.body === current.body);
      if (!term) return { ...current, termId };
      return {
        ...current,
        termId,
        startDate: term.startDate,
        endDate: term.endDate ?? '',
      };
    });
  };

  const add = async () => {
    if (!form.positionEn.trim() && !form.positionDv.trim()) {
      setError(t('admin.people.appointments.positionRequired'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await adminApi.appointments.create({
        personId,
        body: form.body,
        positionEn: form.positionEn.trim(),
        positionDv: form.positionDv.trim(),
        termId: form.termId || null,
        startDate: form.startDate,
        endDate: form.endDate || null,
        isCurrent: form.isCurrent,
        sortOrder: appointments.length,
      });
      onChanged([...appointments, created]);
      setForm({ body: 'council', positionEn: '', positionDv: '', termId: '', startDate: todayIso(), endDate: '', isCurrent: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.people.appointments.removeConfirm'))) return;
    setBusy(true);
    setError(null);
    try {
      await adminApi.appointments.remove(id);
      onChanged(appointments.filter((a) => a.id !== id));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <h3 className="font-display text-base font-bold text-ink-900">{t('admin.people.appointments')}</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <SelectField
          label={t('admin.people.appointments.field.body')}
          value={form.body}
          onChange={(v) => setForm((c) => ({ ...c, body: v as GovernanceBody, termId: '' }))}
          options={BODY_OPTIONS.map((b) => ({ value: b, label: t((`gov.body.${b}`) as never) }))}
        />
        <Field label={t('admin.people.appointments.field.positionEn')}><TranslatableInput language="en" value={form.positionEn} onChange={(v) => update('positionEn', v)} onTranslated={(v) => update('positionDv', v)} /></Field>
        <Field label={t('admin.people.appointments.field.positionDv')}><TranslatableInput language="dv" value={form.positionDv} onChange={(v) => update('positionDv', v)} onTranslated={(v) => update('positionEn', v)} /></Field>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <SelectField
          label={t('admin.people.appointments.field.term')}
          value={form.termId}
          onChange={selectTerm}
          options={[
            { value: '', label: '—' },
            ...bodyTerms.map((term) => ({
              value: term.id,
              label: `${term.name}${term.isCurrent ? ` · ${t('admin.terms.current')}` : ''}`,
            })),
          ]}
        />
        <Field label={t('admin.people.appointments.field.startDate')}><input type="date" value={form.startDate} onChange={(e) => update('startDate', e.target.value)} className={inputClass} /></Field>
        <Field label={t('admin.people.appointments.field.endDate')}><input type="date" value={form.endDate} onChange={(e) => update('endDate', e.target.value)} className={inputClass} /></Field>
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm text-ink-700">
        <input type="checkbox" checked={form.isCurrent} onChange={(e) => update('isCurrent', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
        {t('admin.people.appointments.field.current')}
      </label>
      <button type="button" onClick={add} disabled={busy} className="mt-3 rounded-full bg-primary-700 px-5 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{t('admin.people.appointments.add')}</button>
      {error && <p className="mt-2 rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 space-y-2">
        {appointments.length === 0 ? <p className="text-sm text-ink-400">{t('admin.people.appointments.none')}</p> : appointments.map((a) => (
          <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-100 bg-sand-50 px-3 py-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink-900">{pick(a.positionEn, a.positionDv)}</p>
              <p className="text-xs text-ink-500">{t((`gov.body.${a.body}`) as never)}{a.termName ? ` · ${a.termName}` : ''}{!a.isCurrent ? ` · ${t('admin.people.appointments.former')}` : ''}</p>
            </div>
            <button type="button" onClick={() => remove(a.id)} disabled={busy} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50 disabled:opacity-60">{t('admin.people.appointments.remove')}</button>
          </div>
        ))}
      </div>
    </div>
  );
}

