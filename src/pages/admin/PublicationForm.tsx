import { useRef, useState } from 'react';
import { adminApi, ApiRequestError } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import type { Publication, PublicationInput } from '../../lib/types';
import { BilingualField, Field, SelectField, inputClass } from '../../components/admin/Fields';

const CATEGORIES: Publication['category'][] = ['law', 'regulation', 'guideline'];
const STATUSES: Publication['status'][] = ['in_force', 'amended', 'repealed', 'open_consultation', 'draft'];

function todayIso(): string { return new Date().toISOString().slice(0, 10); }
function splitTags(value: string): string[] { return value.split(',').map((tag) => tag.trim()).filter((tag) => tag.length > 0); }
function messageOf(error: unknown): string { if (error instanceof ApiRequestError) return error.message; return error instanceof Error ? error.message : 'Request failed.'; }
function formatBytes(bytes: number): string { if (bytes < 1024) return `${bytes} B`; if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`; return `${(bytes / (1024 * 1024)).toFixed(1)} MB`; }

export function PublicationForm({
  initial,
  onSaved,
  onCancel,
}: {
  initial: Publication | null;
  onSaved: (publication: Publication) => void;
  onCancel: () => void;
}) {
  const { t } = useLang();
  const [form, setForm] = useState({
    docNumber: initial?.docNumber ?? '',
    titleEn: initial?.titleEn ?? '',
    titleDv: initial?.titleDv ?? '',
    category: initial?.category ?? 'law',
    status: initial?.status ?? 'in_force',
    summaryEn: initial?.summaryEn ?? '',
    summaryDv: initial?.summaryDv ?? '',
    bodyEn: initial?.bodyEn ?? '',
    bodyDv: initial?.bodyDv ?? '',
    publishedDate: initial?.publishedDate ?? todayIso(),
    effectiveDate: initial?.effectiveDate ?? '',
    tagsEn: (initial?.tagsEn ?? []).join(', '),
    tagsDv: (initial?.tagsDv ?? []).join(', '),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState(initial?.attachments ?? []);
  const [attFile, setAttFile] = useState<File | null>(null);
  const [attBusy, setAttBusy] = useState(false);
  const [attError, setAttError] = useState<string | null>(null);
  const [attNotice, setAttNotice] = useState<string | null>(null);
  const attInputRef = useRef<HTMLInputElement>(null);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const payload: PublicationInput = {
      docNumber: form.docNumber.trim(), titleEn: form.titleEn.trim(), titleDv: form.titleDv.trim(), category: form.category, status: form.status,
      summaryEn: form.summaryEn.trim(), summaryDv: form.summaryDv.trim(), bodyEn: form.bodyEn, bodyDv: form.bodyDv,
      publishedDate: form.publishedDate, effectiveDate: form.effectiveDate || null, tagsEn: splitTags(form.tagsEn), tagsDv: splitTags(form.tagsDv),
    };
    try {
      const saved = initial ? await adminApi.publications.update(initial.id, payload) : await adminApi.publications.create(payload);
      onSaved(saved);
    } catch (err) { setError(messageOf(err)); } finally { setSaving(false); }
  };

  const uploadAttachment = async () => {
    if (!initial || !attFile) return;
    setAttBusy(true); setAttError(null); setAttNotice(null);
    try {
      const saved = await adminApi.publications.uploadAttachment(initial.id, attFile);
      setAttachments(saved.attachments); setAttFile(null); if (attInputRef.current) attInputRef.current.value = ''; setAttNotice(t('admin.attachments.uploaded'));
    } catch (err) { setAttError(messageOf(err)); } finally { setAttBusy(false); }
  };

  const removeAttachment = async (attachmentId: string) => {
    if (!initial) return;
    if (!window.confirm(t('admin.attachments.removeConfirm'))) return;
    setAttBusy(true); setAttError(null); setAttNotice(null);
    try { const saved = await adminApi.publications.removeAttachment(initial.id, attachmentId); setAttachments(saved.attachments); setAttNotice(t('admin.attachments.removed')); }
    catch (err) { setAttError(messageOf(err)); } finally { setAttBusy(false); }
  };

  return (
    <form onSubmit={submit} className="space-y-5 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-ink-900">{initial ? t('admin.edit') : t('admin.new.publication')}</h3>
        <p className="text-[11px] text-ink-400">{t('admin.requiredBoth')}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('admin.fields.docNumber')}><input dir="ltr" required value={form.docNumber} onChange={(e) => update('docNumber', e.target.value)} className={inputClass} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <SelectField label={t('admin.fields.category')} value={form.category} onChange={(value) => update('category', value as Publication['category'])} options={CATEGORIES.map((value) => ({ value, label: t((`category.${value}`) as never) }))} />
          <SelectField label={t('admin.fields.status')} value={form.status} onChange={(value) => update('status', value as Publication['status'])} options={STATUSES.map((value) => ({ value, label: t((`pubStatus.${value}`) as never) }))} />
        </div>
      </div>

      <BilingualField label={t('admin.fields.title')} en={form.titleEn} dv={form.titleDv} onEnChange={(value) => update('titleEn', value)} onDvChange={(value) => update('titleDv', value)} />
      <BilingualField label={t('admin.fields.summary')} en={form.summaryEn} dv={form.summaryDv} onEnChange={(value) => update('summaryEn', value)} onDvChange={(value) => update('summaryDv', value)} multiline rows={3} />
      <BilingualField label={t('admin.fields.body')} en={form.bodyEn} dv={form.bodyDv} onEnChange={(value) => update('bodyEn', value)} onDvChange={(value) => update('bodyDv', value)} multiline rows={9} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('admin.fields.publishedDate')}><input type="date" required value={form.publishedDate} onChange={(e) => update('publishedDate', e.target.value)} className={inputClass} /></Field>
        <Field label={t('admin.fields.effectiveDate')}><input type="date" value={form.effectiveDate} onChange={(e) => update('effectiveDate', e.target.value)} className={inputClass} /></Field>
      </div>

      <BilingualField label={t('admin.fields.tags')} en={form.tagsEn} dv={form.tagsDv} onEnChange={(value) => update('tagsEn', value)} onDvChange={(value) => update('tagsDv', value)} required={false} />

      <div className="rounded-2xl border border-ink-100 bg-sand-50 p-4">
        <h4 className="font-display text-sm font-bold text-ink-900">{t('admin.attachments.title')}</h4>
        <p className="mt-1 text-xs leading-relaxed text-ink-500">{initial ? t('admin.attachments.subtitle') : t('admin.attachments.saveFirst')}</p>
        {initial && (
          <>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-ink-200 bg-white px-3 py-2 shadow-sm">
                <button type="button" onClick={() => attInputRef.current?.click()} className="shrink-0 rounded-full bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-100">{t('admin.attachments.choose')}</button>
                <span className="min-w-0 flex-1 truncate text-xs text-ink-600" dir="ltr">{attFile ? `${attFile.name} (${formatBytes(attFile.size)})` : t('admin.attachments.noFile')}</span>
              </div>
              <button type="button" onClick={uploadAttachment} disabled={!attFile || attBusy} className="rounded-full bg-primary-700 px-4 py-2 text-xs font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{attBusy ? t('admin.attachments.uploading') : t('admin.attachments.upload')}</button>
              <input ref={attInputRef} type="file" className="sr-only" onChange={(e) => { setAttNotice(null); setAttError(null); setAttFile(e.target.files?.[0] ?? null); }} />
            </div>
            <p className="mt-1 text-[10px] text-ink-400">{t('admin.attachments.formats')}</p>
            {attError && <p className="mt-2 rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-xs text-danger-700">{attError}</p>}
            {attNotice && !attError && <p className="mt-2 rounded-xl border border-success-200 bg-success-50 px-3 py-2 text-xs text-success-700">{attNotice}</p>}
            <div className="mt-3 space-y-2">
              {attachments.length === 0 ? <p className="text-xs text-ink-400">{t('admin.attachments.none')}</p> : attachments.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-100 bg-white px-3 py-2">
                  <div className="min-w-0">
                    <a href={a.url} target="_blank" rel="noopener noreferrer" className="block truncate text-sm font-medium text-primary-700 hover:underline" dir="ltr">{a.name}</a>
                    <p className="text-[11px] text-ink-400" dir="ltr">{formatBytes(a.size)}</p>
                  </div>
                  <button type="button" onClick={() => removeAttachment(a.id)} disabled={attBusy} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50 disabled:opacity-60">{t('admin.attachments.remove')}</button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{saving ? t('admin.saving') : t('admin.save')}</button>
        <button type="button" onClick={onCancel} className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50">{t('admin.cancel')}</button>
      </div>
    </form>
  );
}
