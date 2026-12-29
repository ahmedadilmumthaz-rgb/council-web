import { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { Field, SelectField, TranslatableInput, inputClass } from '../../components/admin/Fields';
import { adminApi, errorMessage, fetchSettings } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import { layoutNav } from '../../lib/nav';
import type { NavItem, NavItemInput, SiteSettings } from '../../lib/types';

const empty: NavItemInput = {
  labelEn: '',
  labelDv: '',
  href: '',
  external: false,
  isGroup: false,
  parentId: null,
  visible: true,
  sortOrder: 0,
};

export function MenuBuilder({
  items,
  onSettingsChanged,
}: {
  items: NavItem[];
  onSettingsChanged: (settings: SiteSettings) => void;
}) {
  const { t, pick } = useLang();
  const [form, setForm] = useState<NavItemInput>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [localItems, setLocalItems] = useState<NavItem[]>(items);

  if (items !== localItems && !open && !busy) setLocalItems(items);

  const set = <K extends keyof NavItemInput>(key: K, value: NavItemInput[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const refresh = async () => {
    const settings = await fetchSettings();
    setLocalItems(settings.nav);
    onSettingsChanged(settings);
  };

  const sorted = [...localItems].sort((a, b) => a.sortOrder - b.sortOrder);
  const topLevel = sorted.filter((i) => !i.parentId);
  const childrenOf = (id: string) => sorted.filter((i) => i.parentId === id);
  const groups = sorted.filter((i) => i.isGroup);

  const inBar = new Set(layoutNav(localItems).barItems.map((i) => i.id));
  const inMore = new Set(layoutNav(localItems).moreItems.map((i) => i.id));

  const change = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      await refresh();
      setNotice(t('admin.menu.saved'));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const move = (siblings: NavItem[], from: number, to: number) => {
    const ids = siblings.map((i) => i.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    void change(() => adminApi.nav.reorder(ids));
  };

  const moveInto = (item: NavItem, parentId: string | null) => {
    const last = Math.max(0, ...sorted.filter((i) => i.parentId === parentId).map((i) => i.sortOrder));
    const { labelEn, labelDv, href, external, isGroup, visible } = item;
    void change(() => adminApi.nav.update(item.id, { labelEn, labelDv, href, external, isGroup, visible, parentId, sortOrder: last + 10 }));
  };

  const startAdd = () => {
    setEditing(null);
    setForm({ ...empty, sortOrder: localItems.length * 10 });
    setOpen(true);
    setError(null);
    setNotice(null);
  };

  const startEdit = (item: NavItem) => {
    setEditing(item.id);
    setForm({
      labelEn: item.labelEn,
      labelDv: item.labelDv,
      href: item.href,
      external: item.external,
      isGroup: item.isGroup,
      parentId: item.parentId,
      visible: item.visible,
      sortOrder: item.sortOrder,
    });
    setOpen(true);
    setError(null);
    setNotice(null);
  };

  const cancel = () => {
    setOpen(false);
    setEditing(null);
    setForm(empty);
    setError(null);
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (editing) await adminApi.nav.update(editing, form);
      else await adminApi.nav.create(form);
      await refresh();
      setOpen(false);
      setEditing(null);
      setForm(empty);
      setNotice(t('admin.menu.saved'));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.menu.removeConfirm'))) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await adminApi.nav.remove(id);
      await refresh();
      setNotice(t('admin.menu.removed'));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const renderRow = (item: NavItem, depth: number, index: number, siblings: NavItem[]): React.ReactNode => {
    const children = childrenOf(item.id);
    return (
      <div key={item.id}>
        <div className={`flex flex-wrap items-center justify-between gap-4 border-b border-ink-50 px-5 py-3 ${depth > 0 ? 'bg-sand-50' : ''}`}>
          <div className="min-w-0 flex-1" style={{ paddingInlineStart: depth * 20 }}>
            <div className="flex items-center gap-2">
              {item.isGroup && <ChevronDown size={14} className="shrink-0 text-ink-400" />}
              <p className="font-medium text-ink-900">{pick(item.labelEn, item.labelDv)}</p>
              {item.isGroup && <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-500">{t('admin.menu.group')}</span>}
              {item.external && <ExternalLink size={13} className="text-ink-400" />}
              {!item.visible && <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-500">{t('admin.menu.hidden')}</span>}
              {inBar.has(item.id) && <span className="rounded-full bg-success-50 px-2 py-0.5 text-[10px] font-semibold text-success-700">{t('admin.menu.inBar')}</span>}
              {inMore.has(item.id) && <span className="rounded-full bg-warning-50 px-2 py-0.5 text-[10px] font-semibold text-warning-800">{t('menu.more')}</span>}
            </div>
            {!item.isGroup && <p className="mt-1 truncate text-xs text-ink-500" dir="ltr">{item.href}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={busy || index === 0} onClick={() => move(siblings, index, index - 1)} aria-label={t('admin.menu.moveUp')} title={t('admin.menu.moveUp')} className="rounded-full bg-white p-1.5 text-ink-700 ring-1 ring-ink-200 hover:bg-primary-50 disabled:opacity-30"><ArrowUp size={14} /></button>
            <button type="button" disabled={busy || index === siblings.length - 1} onClick={() => move(siblings, index, index + 1)} aria-label={t('admin.menu.moveDown')} title={t('admin.menu.moveDown')} className="rounded-full bg-white p-1.5 text-ink-700 ring-1 ring-ink-200 hover:bg-primary-50 disabled:opacity-30"><ArrowDown size={14} /></button>
            {!item.isGroup && groups.length > 0 && (
              <select
                value={item.parentId ?? ''}
                disabled={busy}
                onChange={(e) => moveInto(item, e.target.value || null)}
                aria-label={t('admin.menu.field.parent')}
                className="rounded-full border border-ink-200 bg-white px-2 py-1 text-xs text-ink-700"
              >
                <option value="">{t('admin.menu.parentNone')}</option>
                {groups.map((g) => <option key={g.id} value={g.id}>{pick(g.labelEn, g.labelDv)}</option>)}
              </select>
            )}
            <button onClick={() => startEdit(item)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"><Pencil size={13} />{t('admin.edit')}</button>
            <button onClick={() => remove(item.id)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"><Trash2 size={13} />{t('admin.delete')}</button>
          </div>
        </div>
        {children.length > 0 && <div>{children.map((child, i) => renderRow(child, depth + 1, i, children))}</div>}
      </div>
    );
  };

  return (
    <section className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-ink-900">{t('admin.menu.title')}</h2>
          <p className="mt-1 text-sm text-ink-500">{t('admin.menu.subtitle')}</p>
        </div>
        <button onClick={startAdd} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800">
          <Plus size={15} /> {t('admin.menu.add')}
        </button>
      </div>

      {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      {notice && !error && <p className="rounded-xl border border-success-200 bg-success-50 px-3 py-2 text-sm text-success-700">{notice}</p>}

      {open && (
        <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
          <h3 className="font-display text-base font-bold text-ink-900">{editing ? t('admin.menu.edit') : t('admin.menu.new')}</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label={t('admin.menu.field.labelEn')}><TranslatableInput language="en" value={form.labelEn} onChange={(v) => set('labelEn', v)} onTranslated={(v) => set('labelDv', v)} /></Field>
            <Field label={t('admin.menu.field.labelDv')}><TranslatableInput language="dv" value={form.labelDv} onChange={(v) => set('labelDv', v)} onTranslated={(v) => set('labelEn', v)} /></Field>
            {!form.isGroup && (
              <Field label={t('admin.menu.field.href')} hint={t('admin.menu.field.hrefHint')}>
                <input dir="ltr" value={form.href} onChange={(e) => set('href', e.target.value)} className={inputClass} placeholder="#/about" />
              </Field>
            )}
            {!form.isGroup && <SelectField label={t('admin.menu.field.parent')} value={form.parentId ?? ''} onChange={(v) => set('parentId', v || null)} options={[{ value: '', label: t('admin.menu.parentNone') }, ...groups.filter((g) => g.id !== editing).map((g) => ({ value: g.id, label: pick(g.labelEn, g.labelDv) }))]} />}
          </div>
          <div className="mt-4 flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm text-ink-700">
              <input type="checkbox" checked={form.isGroup} onChange={(e) => setForm((c) => ({ ...c, isGroup: e.target.checked, parentId: e.target.checked ? null : c.parentId }))} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
              {t('admin.menu.field.isGroup')}
            </label>
            <label className="flex items-center gap-2 text-sm text-ink-700">
              <input type="checkbox" checked={form.visible} onChange={(e) => set('visible', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
              {t('admin.menu.field.visible')}
            </label>
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={save} disabled={busy} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{busy ? t('admin.saving') : t('admin.save')}</button>
            <button onClick={cancel} className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50">{t('admin.cancel')}</button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {localItems.length === 0 ? (
          <div className="px-5 py-10 text-sm text-ink-500">{t('admin.menu.none')}</div>
        ) : (
          <div>{topLevel.map((item, i) => renderRow(item, 0, i, topLevel))}</div>
        )}
      </div>
    </section>
  );
}
