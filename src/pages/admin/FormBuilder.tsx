import { Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { useLang } from '../../lib/i18n';
import type { FormFieldDef, FormFieldType } from '../../lib/types';
import { Field, TranslatableInput, inputClass } from '../../components/admin/Fields';

const TYPES: FormFieldType[] = ['text', 'textarea', 'email', 'phone', 'number', 'date', 'select', 'checkbox'];

function uid(): string {
  return `f_${Math.random().toString(36).slice(2, 10)}`;
}

function emptyField(): FormFieldDef {
  return { id: uid(), type: 'text', labelEn: '', labelDv: '', placeholderEn: '', placeholderDv: '', required: false, optionsEn: [], optionsDv: [] };
}
export { emptyField };

export function FormBuilder({ value, onChange }: { value: FormFieldDef[]; onChange: (fields: FormFieldDef[]) => void }) {
  const { t } = useLang();

  const update = (index: number, patch: Partial<FormFieldDef>) => {
    onChange(value.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  };
  const remove = (index: number) => onChange(value.filter((_, i) => i !== index));
  const move = (index: number, dir: -1 | 1) => {
    const next = index + dir;
    if (next < 0 || next >= value.length) return;
    const copy = value.slice();
    const [item] = copy.splice(index, 1);
    copy.splice(next, 0, item);
    onChange(copy);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">{t('admin.forms.fields')}</p>
        <button type="button" onClick={() => onChange([...value, emptyField()])} className="inline-flex items-center gap-1.5 rounded-full bg-ink-50 px-3 py-1.5 text-xs font-semibold text-ink-700 ring-1 ring-ink-200 hover:bg-ink-100">
          <Plus size={13} /> {t('admin.forms.addField')}
        </button>
      </div>

      {value.length === 0 && <p className="rounded-xl border border-dashed border-ink-200 bg-sand-50 px-4 py-6 text-center text-sm text-ink-400">{t('admin.forms.noFields')}</p>}

      {value.map((field, index) => (
        <div key={field.id} className="rounded-2xl border border-ink-100 bg-sand-50/60 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink-500">#{index + 1}</span>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => move(index, -1)} className="rounded-lg p-1.5 text-ink-400 hover:bg-white hover:text-ink-700" aria-label="Up"><ArrowUp size={14} /></button>
              <button type="button" onClick={() => move(index, 1)} className="rounded-lg p-1.5 text-ink-400 hover:bg-white hover:text-ink-700" aria-label="Down"><ArrowDown size={14} /></button>
              <button type="button" onClick={() => remove(index)} className="rounded-lg p-1.5 text-danger-500 hover:bg-danger-50" aria-label="Remove"><Trash2 size={14} /></button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('admin.forms.fieldType')}>
              <select value={field.type} onChange={(e) => update(index, { type: e.target.value as FormFieldType, optionsEn: e.target.value === 'select' ? field.optionsEn : [], optionsDv: e.target.value === 'select' ? field.optionsDv : [] })} className={`${inputClass} appearance-none`}>
                {TYPES.map((type) => <option key={type} value={type}>{t((`admin.forms.type.${type}`) as never)}</option>)}
              </select>
            </Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm text-ink-700">
              <input type="checkbox" checked={field.required} onChange={(e) => update(index, { required: e.target.checked })} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
              {t('admin.forms.required')}
            </label>
            <Field label={`${t('admin.forms.label')} (${t('admin.lang.en')})`}>
              <TranslatableInput language="en" value={field.labelEn} onChange={(v) => update(index, { labelEn: v })} onTranslated={(v) => update(index, { labelDv: v })} />
            </Field>
            <Field label={`${t('admin.forms.label')} (${t('admin.lang.dv')})`}>
              <TranslatableInput language="dv" value={field.labelDv} onChange={(v) => update(index, { labelDv: v })} onTranslated={(v) => update(index, { labelEn: v })} />
            </Field>
            <Field label={`${t('admin.forms.placeholder')} (${t('admin.lang.en')})`}>
              <TranslatableInput language="en" value={field.placeholderEn} onChange={(v) => update(index, { placeholderEn: v })} onTranslated={(v) => update(index, { placeholderDv: v })} />
            </Field>
            <Field label={`${t('admin.forms.placeholder')} (${t('admin.lang.dv')})`}>
              <TranslatableInput language="dv" value={field.placeholderDv} onChange={(v) => update(index, { placeholderDv: v })} onTranslated={(v) => update(index, { placeholderEn: v })} />
            </Field>
          </div>

          {field.type === 'select' && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label={t('admin.forms.optionsEn')} hint={t('admin.forms.optionsHint')}>
                <TranslatableInput
                  language="en"
                  multiline
                  rows={3}
                  value={field.optionsEn.join('\n')}
                  onChange={(v) => update(index, { optionsEn: v.split('\n').map((s) => s.trim()).filter(Boolean) })}
                  onTranslated={(v) => update(index, { optionsDv: v.split('\n').map((s) => s.trim()).filter(Boolean) })}
                />
              </Field>
              <Field label={t('admin.forms.optionsDv')} hint={t('admin.forms.optionsHint')}>
                <TranslatableInput
                  language="dv"
                  multiline
                  rows={3}
                  value={field.optionsDv.join('\n')}
                  onChange={(v) => update(index, { optionsDv: v.split('\n').map((s) => s.trim()).filter(Boolean) })}
                  onTranslated={(v) => update(index, { optionsEn: v.split('\n').map((s) => s.trim()).filter(Boolean) })}
                />
              </Field>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}



