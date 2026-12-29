import { useEffect, useState } from 'react';
import { Plus, Trash2, Edit2, FileText, CheckCircle2, Clock, Users, X, Download } from 'lucide-react';
import { adminApi, errorMessage } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import type { FormSubmission, FormTemplate, FormTemplateInput, Publication, RegistrationForm, RegistrationFormInput } from '../../lib/types';
import { Field, TranslatableInput, inputClass } from '../../components/admin/Fields';
import { FormBuilder, emptyField } from './FormBuilder';

export function FormsManager() {
  const { t } = useLang();
  const [tab, setTab] = useState<'forms' | 'templates'>('forms');
  const [forms, setForms] = useState<RegistrationForm[]>([]);
  const [templates, setTemplates] = useState<FormTemplate[]>([]);
  const [publications, setPublications] = useState<Publication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Editing states
  const [editingForm, setEditingForm] = useState<RegistrationForm | 'new' | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<FormTemplate | 'new' | null>(null);
  const [viewingSubmissions, setViewingSubmissions] = useState<RegistrationForm | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [fRows, tRows, pRows] = await Promise.all([
        adminApi.forms.list(),
        adminApi.formTemplates.list(),
        adminApi.publications.list(),
      ]);
      setForms(fRows);
      setTemplates(tRows);
      setPublications(pRows);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-bold text-ink-900">{t('admin.forms.title')}</h3>
          <p className="text-sm text-ink-500">{t('admin.forms.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-ink-50 p-1 ring-1 ring-ink-200">
            <button
              onClick={() => setTab('forms')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${tab === 'forms' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-600 hover:text-ink-900'}`}
            >
              {t('admin.forms.forms')} ({forms.length})
            </button>
            <button
              onClick={() => setTab('templates')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${tab === 'templates' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-600 hover:text-ink-900'}`}
            >
              {t('admin.forms.templates')} ({templates.length})
            </button>
          </div>

          {tab === 'forms' ? (
            <button
              onClick={() => setEditingForm('new')}
              className="inline-flex items-center gap-2 rounded-full bg-primary-700 px-4 py-2 text-xs font-semibold text-white shadow-card hover:bg-primary-800"
            >
              <Plus size={14} /> {t('admin.forms.newForm')}
            </button>
          ) : (
            <button
              onClick={() => setEditingTemplate('new')}
              className="inline-flex items-center gap-2 rounded-full bg-primary-700 px-4 py-2 text-xs font-semibold text-white shadow-card hover:bg-primary-800"
            >
              <Plus size={14} /> {t('admin.forms.newTemplate')}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-danger-200 bg-danger-50 p-4 text-sm text-danger-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-12 text-center text-sm text-ink-400">Loading...</p>
      ) : tab === 'forms' ? (
        <FormsList
          forms={forms}
          publications={publications}
          onEdit={(f) => setEditingForm(f)}
          onSubmissions={(f) => setViewingSubmissions(f)}
          onRefresh={loadData}
        />
      ) : (
        <TemplatesList
          templates={templates}
          onEdit={(t) => setEditingTemplate(t)}
          onRefresh={loadData}
        />
      )}

      {editingForm !== null && (
        <FormEditorModal
          form={editingForm === 'new' ? null : editingForm}
          templates={templates}
          publications={publications}
          onClose={() => setEditingForm(null)}
          onSaved={() => {
            setEditingForm(null);
            void loadData();
          }}
        />
      )}

      {editingTemplate !== null && (
        <TemplateEditorModal
          template={editingTemplate === 'new' ? null : editingTemplate}
          onClose={() => setEditingTemplate(null)}
          onSaved={() => {
            setEditingTemplate(null);
            void loadData();
          }}
        />
      )}

      {viewingSubmissions !== null && (
        <SubmissionsModal
          form={viewingSubmissions}
          onClose={() => setViewingSubmissions(null)}
          onRefresh={loadData}
        />
      )}
    </div>
  );
}

function FormsList({
  forms,
  publications,
  onEdit,
  onSubmissions,
  onRefresh,
}: {
  forms: RegistrationForm[];
  publications: Publication[];
  onEdit: (form: RegistrationForm) => void;
  onSubmissions: (form: RegistrationForm) => void;
  onRefresh: () => void;
}) {
  const { t, pick } = useLang();
  const pubMap = new Map(publications.map((p) => [p.id, p]));

  const handleDelete = async (id: string) => {
    if (!window.confirm(t('admin.forms.deleteFormConfirm'))) return;
    try {
      await adminApi.forms.remove(id);
      onRefresh();
    } catch (err) {
      alert(errorMessage(err));
    }
  };

  if (forms.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-12 text-center">
        <FileText size={32} className="mx-auto text-ink-300" />
        <p className="mt-3 text-sm font-medium text-ink-600">{t('admin.forms.noForms')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {forms.map((form) => {
        const pub = form.publicationId ? pubMap.get(form.publicationId) : null;
        return (
          <div key={form.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                  form.status === 'open' && form.isOpen ? 'bg-success-50 text-success-700' :
                  form.status === 'open' ? 'bg-amber-50 text-amber-700' : 'bg-ink-100 text-ink-600'
                }`}>
                  <CheckCircle2 size={12} />
                  {t((`admin.forms.status.${form.status}`) as never)}
                  {form.status === 'open' && !form.isOpen && ' (Expired)'}
                </span>

                {pub ? (
                  <span className="rounded-full bg-primary-50 px-2.5 py-0.5 font-medium text-primary-700">
                    Linked: {pick(pub.titleEn, pub.titleDv)} ({pub.docNumber})
                  </span>
                ) : (
                  <span className="rounded-full bg-ink-50 px-2.5 py-0.5 font-medium text-ink-500">
                    {t('admin.forms.standalone')}
                  </span>
                )}

                {form.deadline && (
                  <span className="inline-flex items-center gap-1 text-ink-500">
                    <Clock size={12} />
                    {new Date(form.deadline).toLocaleString()}
                  </span>
                )}
              </div>

              <h4 className="mt-2 font-display text-base font-bold text-ink-900">{pick(form.titleEn, form.titleDv)}</h4>
              {(form.descriptionEn || form.descriptionDv) && (
                <p className="mt-1 text-xs text-ink-600">{pick(form.descriptionEn, form.descriptionDv)}</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSubmissions(form)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary-50 px-3.5 py-2 text-xs font-semibold text-primary-700 hover:bg-primary-100"
              >
                <Users size={14} />
                {form.submissionCount} {t('admin.forms.submissions')}
              </button>
              <button
                type="button"
                onClick={() => onEdit(form)}
                className="rounded-xl border border-ink-200 bg-white p-2 text-ink-600 hover:bg-ink-50 hover:text-ink-900"
                title="Edit form"
              >
                <Edit2 size={15} />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(form.id)}
                className="rounded-xl border border-danger-200 bg-white p-2 text-danger-600 hover:bg-danger-50"
                title="Delete form"
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TemplatesList({
  templates,
  onEdit,
  onRefresh,
}: {
  templates: FormTemplate[];
  onEdit: (template: FormTemplate) => void;
  onRefresh: () => void;
}) {
  const { t, pick } = useLang();

  const handleDelete = async (id: string) => {
    if (!window.confirm(t('admin.forms.deleteTemplateConfirm'))) return;
    try {
      await adminApi.formTemplates.remove(id);
      onRefresh();
    } catch (err) {
      alert(errorMessage(err));
    }
  };

  if (templates.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-12 text-center">
        <FileText size={32} className="mx-auto text-ink-300" />
        <p className="mt-3 text-sm font-medium text-ink-600">{t('admin.forms.noTemplates')}</p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {templates.map((tpl) => (
        <div key={tpl.id} className="flex flex-col justify-between rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
          <div>
            <div className="flex items-start justify-between gap-3">
              <h4 className="font-display text-base font-bold text-ink-900">{tpl.name}</h4>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onEdit(tpl)}
                  className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-50 hover:text-ink-900"
                >
                  <Edit2 size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(tpl.id)}
                  className="rounded-lg p-1.5 text-danger-600 hover:bg-danger-50"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
            {(tpl.descriptionEn || tpl.descriptionDv) && (
              <p className="mt-2 text-xs text-ink-600">{pick(tpl.descriptionEn, tpl.descriptionDv)}</p>
            )}
            <p className="mt-3 text-xs font-semibold text-ink-500">
              {tpl.fields.length} {t('admin.forms.fields').toLowerCase()}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

function FormEditorModal({
  form,
  templates,
  publications,
  onClose,
  onSaved,
}: {
  form: RegistrationForm | null;
  templates: FormTemplate[];
  publications: Publication[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useLang();
  const [titleEn, setTitleEn] = useState(form?.titleEn ?? '');
  const [titleDv, setTitleDv] = useState(form?.titleDv ?? '');
  const [descriptionEn, setDescriptionEn] = useState(form?.descriptionEn ?? '');
  const [descriptionDv, setDescriptionDv] = useState(form?.descriptionDv ?? '');
  const [publicationId, setPublicationId] = useState<string>(form?.publicationId ?? '');
  const [templateId, setTemplateId] = useState<string>(form?.templateId ?? '');
  const [status, setStatus] = useState<RegistrationForm['status']>(form?.status ?? 'draft');
  const [deadline, setDeadline] = useState<string>(form?.deadline ? new Date(form.deadline).toISOString().slice(0, 16) : '');
  const [fields, setFields] = useState(form?.fields ?? [emptyField()]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyTemplate = (tplId: string) => {
    setTemplateId(tplId);
    if (!tplId) return;
    const tpl = templates.find((t) => t.id === tplId);
    if (tpl) {
      setFields(JSON.parse(JSON.stringify(tpl.fields)));
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const payload: RegistrationFormInput = {
      publicationId: publicationId || null,
      announcementId: null,
      templateId: templateId || null,
      titleEn: titleEn.trim(),
      titleDv: titleDv.trim(),
      descriptionEn: descriptionEn.trim(),
      descriptionDv: descriptionDv.trim(),
      status,
      deadline: deadline ? new Date(deadline).toISOString() : null,
      fields,
    };

    try {
      if (form) {
        await adminApi.forms.update(form.id, payload);
      } else {
        await adminApi.forms.create(payload);
      }
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/40 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="my-8 w-full max-w-3xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-ink-100 pb-4">
          <h3 className="font-display text-lg font-bold text-ink-900">
            {form ? 'Edit Registration Form' : 'New Registration Form'}
          </h3>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-ink-400 hover:bg-ink-50 hover:text-ink-700">
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-2xl bg-danger-50 p-4 text-sm text-danger-700">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="mt-6 space-y-5 overflow-y-auto flex-1 pr-1">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title (English)">
              <TranslatableInput language="en" value={titleEn} onChange={setTitleEn} onTranslated={setTitleDv} required />
            </Field>
            <Field label="Title (Dhivehi)">
              <TranslatableInput language="dv" value={titleDv} onChange={setTitleDv} onTranslated={setTitleEn} required />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Description (English)">
              <TranslatableInput language="en" multiline rows={2} value={descriptionEn} onChange={setDescriptionEn} onTranslated={setDescriptionDv} />
            </Field>
            <Field label="Description (Dhivehi)">
              <TranslatableInput language="dv" multiline rows={2} value={descriptionDv} onChange={setDescriptionDv} onTranslated={setDescriptionEn} />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t('admin.forms.publication')}>
              <select value={publicationId} onChange={(e) => setPublicationId(e.target.value)} className={`${inputClass} appearance-none`}>
                <option value="">{t('admin.forms.noPublication')}</option>
                {publications.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.docNumber} - {p.titleEn}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={t('admin.forms.template')} hint={t('admin.forms.useTemplateHint')}>
              <select value={templateId} onChange={(e) => applyTemplate(e.target.value)} className={`${inputClass} appearance-none`}>
                <option value="">{t('admin.forms.noTemplate')}</option>
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>{tpl.name}</option>
                ))}
              </select>
            </Field>

            <Field label={t('admin.forms.status')}>
              <select value={status} onChange={(e) => setStatus(e.target.value as RegistrationForm['status'])} className={`${inputClass} appearance-none`}>
                <option value="draft">{t('admin.forms.status.draft')}</option>
                <option value="open">{t('admin.forms.status.open')}</option>
                <option value="closed">{t('admin.forms.status.closed')}</option>
              </select>
            </Field>
          </div>

          <Field label={t('admin.forms.deadline')} hint={t('admin.forms.deadlineHint')}>
            <input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} className={inputClass} />
          </Field>

          <div className="border-t border-ink-100 pt-5">
            <FormBuilder value={fields} onChange={setFields} />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-ink-100 pt-4">
            <button type="button" onClick={onClose} className="rounded-full px-5 py-2.5 text-sm font-semibold text-ink-600 hover:bg-ink-50">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-full bg-primary-700 px-6 py-2.5 text-sm font-semibold text-white shadow-card hover:bg-primary-800 disabled:opacity-50">
              {saving ? 'Saving...' : t('admin.forms.saveForm')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function TemplateEditorModal({
  template,
  onClose,
  onSaved,
}: {
  template: FormTemplate | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useLang();
  const [name, setName] = useState(template?.name ?? '');
  const [descriptionEn, setDescriptionEn] = useState(template?.descriptionEn ?? '');
  const [descriptionDv, setDescriptionDv] = useState(template?.descriptionDv ?? '');
  const [fields, setFields] = useState(template?.fields ?? [emptyField()]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const payload: FormTemplateInput = {
      name: name.trim(),
      descriptionEn: descriptionEn.trim(),
      descriptionDv: descriptionDv.trim(),
      fields,
    };

    try {
      if (template) {
        await adminApi.formTemplates.update(template.id, payload);
      } else {
        await adminApi.formTemplates.create(payload);
      }
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/40 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="my-8 w-full max-w-3xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-ink-100 pb-4">
          <h3 className="font-display text-lg font-bold text-ink-900">
            {template ? 'Edit Form Template' : 'New Form Template'}
          </h3>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-ink-400 hover:bg-ink-50 hover:text-ink-700">
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-2xl bg-danger-50 p-4 text-sm text-danger-700">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="mt-6 space-y-5 overflow-y-auto flex-1 pr-1">
          <Field label={t('admin.forms.name')}>
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} required />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={`${t('admin.forms.description')} (English)`}>
              <TranslatableInput language="en" multiline rows={2} value={descriptionEn} onChange={setDescriptionEn} onTranslated={setDescriptionDv} />
            </Field>
            <Field label={`${t('admin.forms.description')} (Dhivehi)`}>
              <TranslatableInput language="dv" multiline rows={2} value={descriptionDv} onChange={setDescriptionDv} onTranslated={setDescriptionEn} />
            </Field>
          </div>

          <div className="border-t border-ink-100 pt-5">
            <FormBuilder value={fields} onChange={setFields} />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-ink-100 pt-4">
            <button type="button" onClick={onClose} className="rounded-full px-5 py-2.5 text-sm font-semibold text-ink-600 hover:bg-ink-50">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-full bg-primary-700 px-6 py-2.5 text-sm font-semibold text-white shadow-card hover:bg-primary-800 disabled:opacity-50">
              {saving ? 'Saving...' : t('admin.forms.saveTemplate')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SubmissionsModal({
  form,
  onClose,
  onRefresh,
}: {
  form: RegistrationForm;
  onClose: () => void;
  onRefresh: () => void;
}) {
  const { t, pick } = useLang();
  const [submissions, setSubmissions] = useState<FormSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSubmissions = async () => {
    setLoading(true);
    try {
      const rows = await adminApi.forms.submissions(form.id);
      setSubmissions(rows);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSubmissions();
  }, [form.id]);

  const handleDelete = async (submissionId: string) => {
    if (!window.confirm(t('admin.forms.deleteSubmissionConfirm'))) return;
    try {
      await adminApi.forms.removeSubmission(form.id, submissionId);
      await loadSubmissions();
      onRefresh();
    } catch (err) {
      alert(errorMessage(err));
    }
  };

  const exportCsv = () => {
    if (submissions.length === 0) return;
    const fieldIds = form.fields.map((f) => f.id);
    const headers = ['Submitted At', ...form.fields.map((f) => f.labelEn || f.id)];
    const rows = submissions.map((sub) => [
      new Date(sub.createdAt).toISOString(),
      ...fieldIds.map((id) => {
        const val = sub.answers[id];
        return val !== undefined ? String(val).replace(/"/g, '""') : '';
      }),
    ]);

    const csvContent = [
      headers.map((h) => `"${h}"`).join(','),
      ...rows.map((r) => r.map((c) => `"${c}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `submissions-${form.id.slice(0, 8)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const fieldMap = new Map(form.fields.map((f) => [f.id, f]));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/40 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="my-8 w-full max-w-4xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-ink-100 pb-4">
          <div>
            <h3 className="font-display text-lg font-bold text-ink-900">
              Submissions: {pick(form.titleEn, form.titleDv)}
            </h3>
            <p className="text-xs text-ink-500">{submissions.length} total submissions</p>
          </div>
          <div className="flex items-center gap-2">
            {submissions.length > 0 && (
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl bg-ink-50 px-3 py-1.5 text-xs font-semibold text-ink-700 hover:bg-ink-100"
              >
                <Download size={14} /> Export CSV
              </button>
            )}
            <button type="button" onClick={onClose} className="rounded-xl p-2 text-ink-400 hover:bg-ink-50 hover:text-ink-700">
              <X size={18} />
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-2xl bg-danger-50 p-4 text-sm text-danger-700">
            {error}
          </div>
        )}

        <div className="mt-6 flex-1 overflow-y-auto space-y-4 pr-1">
          {loading ? (
            <p className="py-12 text-center text-sm text-ink-400">Loading submissions...</p>
          ) : submissions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-ink-200 bg-sand-50 p-12 text-center">
              <p className="text-sm font-medium text-ink-600">{t('admin.forms.noSubmissions')}</p>
            </div>
          ) : (
            submissions.map((sub, idx) => (
              <div key={sub.id} className="rounded-2xl border border-ink-100 bg-sand-50/50 p-4">
                <div className="flex items-center justify-between border-b border-ink-200/60 pb-2 mb-3">
                  <span className="text-xs font-semibold text-ink-500">#{submissions.length - idx} • {new Date(sub.createdAt).toLocaleString()}</span>
                  <button
                    type="button"
                    onClick={() => handleDelete(sub.id)}
                    className="rounded-lg p-1 text-danger-600 hover:bg-danger-50"
                    title="Delete submission"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {Object.entries(sub.answers).map(([fieldId, val]) => {
                    const field = fieldMap.get(fieldId);
                    const label = field ? pick(field.labelEn, field.labelDv) : fieldId;
                    return (
                      <div key={fieldId} className="rounded-xl bg-white p-3 shadow-2xs">
                        <p className="text-[11px] font-semibold text-ink-400">{label}</p>
                        <p className="mt-1 text-sm text-ink-900 font-medium">{String(val)}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-end border-t border-ink-100 pt-4 mt-4">
          <button type="button" onClick={onClose} className="rounded-full bg-ink-900 px-5 py-2 text-xs font-semibold text-white hover:bg-ink-800">
            {t('admin.forms.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
