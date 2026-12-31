import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Image as ImageIcon, RotateCcw, Save, Upload, X } from 'lucide-react';
import { BilingualField, Field, inputClass } from '../../components/admin/Fields';
import {
  adminApi,
  errorMessage,
  fetchCommittees,
  fetchHomeStats,
  fetchPages,
  fetchPeople,
  fetchSettings,
} from '../../lib/api';
import {
  ABOUT_CONFIG_KEY,
  ABOUT_LINK_PAGES,
  ABOUT_SECTION_LABEL_KEYS,
  aboutHref,
  parseAboutLayout,
  serializeAboutLayout,
  type AboutLayout,
  type AboutSectionId,
} from '../../lib/aboutContent';
import { useLang } from '../../lib/i18n';
import { PAGE_SECTIONS, type PageFieldDef } from '../../lib/pageFields';
import { navigate } from '../../lib/router';
import { STRINGS, type StringKey } from '../../lib/strings';
import { AboutPage } from '../AboutPage';
import type {
  Committee,
  IslandStat,
  MediaAsset,
  PageContent,
  PageName,
  Person,
  SiteBranding,
  SitePages,
} from '../../lib/types';

function AboutLayoutEditor({
  content,
  onChange,
}: {
  content: PageContent;
  onChange: (layout: AboutLayout) => void;
}) {
  const { t } = useLang();
  const layout = parseAboutLayout(content);

  const move = (id: AboutSectionId, direction: -1 | 1) => {
    const index = layout.order.indexOf(id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= layout.order.length) return;
    const order = [...layout.order];
    [order[index], order[target]] = [order[target], order[index]];
    onChange({ ...layout, order });
  };

  const toggle = (id: AboutSectionId) => {
    const hidden = layout.hidden.includes(id)
      ? layout.hidden.filter((item) => item !== id)
      : [...layout.hidden, id];
    onChange({ ...layout, hidden });
  };

  return (
    <div className="space-y-2">
      <p className="text-xs leading-relaxed text-ink-500">
        Reorder the public About page sections or hide sections you do not need. Content for each section is edited below.
      </p>
      <ul className="mt-3 divide-y divide-ink-100 overflow-hidden rounded-xl border border-ink-100">
        {layout.order.map((id, index) => {
          const visible = !layout.hidden.includes(id);
          return (
            <li key={id} className={`flex flex-wrap items-center gap-3 px-3 py-2.5 ${visible ? 'bg-white' : 'bg-ink-50 text-ink-400'}`}>
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink-100 text-[11px] font-bold text-ink-600">
                {index + 1}
              </span>
              <label className="flex min-w-0 flex-1 items-center gap-2.5 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={visible}
                  onChange={() => toggle(id)}
                  className="h-4 w-4 rounded border-ink-300 text-primary-700"
                />
                <span className={visible ? 'text-ink-800' : 'line-through'}>{t(ABOUT_SECTION_LABEL_KEYS[id])}</span>
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => move(id, -1)}
                  disabled={index === 0}
                  aria-label="Move section up"
                  className="rounded-lg p-1.5 text-ink-500 ring-1 ring-ink-200 transition-colors hover:bg-ink-50 disabled:opacity-30"
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => move(id, 1)}
                  disabled={index === layout.order.length - 1}
                  aria-label="Move section down"
                  className="rounded-lg p-1.5 text-ink-500 ring-1 ring-ink-200 transition-colors hover:bg-ink-50 disabled:opacity-30"
                >
                  <ArrowDown size={14} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function AboutImageField({
  label,
  value,
  images,
  uploading,
  onChange,
  onUpload,
}: {
  label: string;
  value: string;
  images: MediaAsset[];
  uploading: boolean;
  onChange: (url: string) => void;
  onUpload: (file: File) => void;
}) {
  return (
    <div className="rounded-xl border border-ink-100 bg-sand-50/50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink-800">{label}</p>
          <p className="mt-0.5 text-[11px] text-ink-500">Optional section image. Upload a new image or choose one from the media library.</p>
        </div>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"
          >
            <X size={12} /> Remove
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-start gap-4">
        <div className="flex h-28 w-44 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-ink-200 bg-white">
          {value ? (
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-ink-400">
              <ImageIcon size={18} />
              No image
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-primary-700 ring-1 ring-primary-200 transition-colors hover:bg-primary-50">
            <Upload size={14} />
            {uploading ? 'Uploading…' : 'Upload image'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
              className="sr-only"
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onUpload(file);
                event.target.value = '';
              }}
            />
          </label>
          {images.length > 0 && (
            <div className="grid max-h-28 grid-cols-6 gap-2 overflow-y-auto pe-1 sm:grid-cols-8">
              {images.slice(0, 24).map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  title={asset.title}
                  aria-pressed={value === asset.url}
                  onClick={() => onChange(asset.url)}
                  className={`h-12 overflow-hidden rounded-lg ${value === asset.url ? 'ring-2 ring-primary-600' : 'ring-1 ring-ink-200'}`}
                >
                  <img src={asset.url} alt={asset.title} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function PagePanel({
  page,
  onSaved,
}: {
  page: PageName;
  onSaved: (pages: SitePages) => void;
}) {
  const { t } = useLang();
  const sections = PAGE_SECTIONS[page];
  const [values, setValues] = useState<PageContent>({});
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [baseline, setBaseline] = useState('{}');
  const [hasStored, setHasStored] = useState(false);
  const [images, setImages] = useState<MediaAsset[]>([]);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    people: Person[];
    committees: Committee[];
    stats: IslandStat[];
    branding: SiteBranding;
  } | null>(null);

  useEffect(() => {
    let active = true;
    setReady(false);
    setError(null);
    fetchPages()
      .then((pages) => {
        if (!active) return;
        const allowed = new Set(sections.flatMap((section) => section.fields.map((f) => f.key)));
        const clean = Object.fromEntries(
          Object.entries(pages[page]).filter(([key]) => allowed.has(key))
        );
        setValues(clean);
        setBaseline(JSON.stringify(clean));
        setHasStored(Object.keys(clean).length > 0);
        setReady(true);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [page, sections, attempt]);

  useEffect(() => {
    if (page !== 'about') return;
    let active = true;
    adminApi.media
      .list()
      .then((assets) => {
        if (active) setImages(assets.filter((asset) => asset.kind === 'image'));
      })
      .catch(() => {
        // Media listing is optional; upload still works when permitted.
      });
    Promise.all([fetchPeople(), fetchCommittees(), fetchHomeStats(), fetchSettings()])
      .then(([people, committees, stats, settings]) => {
        if (active) setPreview({ people, committees, stats, branding: settings.branding });
      })
      .catch(() => {
        // Preview is optional.
      });
    return () => {
      active = false;
    };
  }, [page]);

  const dirty = ready && JSON.stringify(values) !== baseline;

  const change = (key: string, side: 'en' | 'dv', next: string) => {
    setNotice(null);
    setValues((current) => {
      const entry = current[key] ?? { en: '', dv: '' };
      return { ...current, [key]: { ...entry, [side]: next } };
    });
  };

  const changeRaw = (key: string, value: string) => {
    setNotice(null);
    setValues((current) => ({ ...current, [key]: { en: value, dv: '' } }));
  };

  const changeLayout = (layout: AboutLayout) => {
    setNotice(null);
    setValues((current) => ({ ...current, [ABOUT_CONFIG_KEY]: serializeAboutLayout(layout) }));
  };

  const uploadImage = async (key: string, file: File) => {
    setUploadingKey(key);
    setError(null);
    setNotice(null);
    try {
      const asset = await adminApi.media.upload(file);
      setImages((current) => [asset, ...current]);
      changeRaw(key, asset.url);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploadingKey(null);
    }
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const pages = await adminApi.pages.save(page, values);
      setValues(pages[page]);
      setBaseline(JSON.stringify(pages[page]));
      setHasStored(Object.keys(pages[page]).length > 0);
      onSaved(pages);
      setNotice(t('admin.page.saved'));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!window.confirm(t('admin.page.resetConfirm'))) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const pages = await adminApi.pages.reset(page);
      setValues(pages[page]);
      setBaseline(JSON.stringify(pages[page]));
      setHasStored(false);
      onSaved(pages);
      setNotice(t('admin.page.resetDone'));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const renderField = (field: PageFieldDef) => {
    const label = t(field.labelKey, field.labelVars);
    if (field.kind === 'image') {
      const current = (values[field.key]?.en || values[field.key]?.dv || '').trim();
      return (
        <AboutImageField
          key={field.key}
          label={label}
          value={current}
          images={images}
          uploading={uploadingKey === field.key}
          onChange={(url) => changeRaw(field.key, url)}
          onUpload={(file) => void uploadImage(field.key, file)}
        />
      );
    }
    if (field.kind === 'href') {
      const current = aboutHref(values, field.key);
      const options = ABOUT_LINK_PAGES.some((option) => option.value === current)
        ? ABOUT_LINK_PAGES
        : [...ABOUT_LINK_PAGES, { value: current, label: current }];
      return (
        <Field key={field.key} label={label}>
          <select value={current} onChange={(event) => changeRaw(field.key, event.target.value)} className={inputClass}>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
      );
    }
    return (
      <BilingualField
        key={field.key}
        label={label}
        en={values[field.key]?.en ?? ''}
        dv={values[field.key]?.dv ?? ''}
        onEnChange={(next) => change(field.key, 'en', next)}
        onDvChange={(next) => change(field.key, 'dv', next)}
        multiline={field.multiline}
        rows={field.rows}
        required={false}
        placeholderEn={STRINGS[field.key as StringKey]?.en}
        placeholderDv={STRINGS[field.key as StringKey]?.dv}
      />
    );
  };

  return (
    <section className="mt-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <div>
          <h2 className="font-display text-lg font-bold text-ink-900">
            {t(page === 'home' ? 'admin.page.home.title' : 'admin.page.about.title')}
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-500">
            {t(page === 'home' ? 'admin.page.home.subtitle' : 'admin.page.about.subtitle')}
          </p>
          <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-ink-400">
            {t('admin.page.note')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate(page)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-medium text-primary-700 shadow-card ring-1 ring-ink-100 transition-colors hover:bg-primary-50"
        >
          {t('admin.page.view')}
          <ExternalLink size={14} />
        </button>
      </div>

      {page === 'about' && (
        <details className="rounded-2xl border border-ink-100 bg-white shadow-card">
          <summary className="cursor-pointer px-5 py-3 text-sm font-semibold text-primary-700">
            {t('admin.page.preview')}
          </summary>
          <div className="border-t border-ink-100 p-4">
            {preview ? (
              <div
                className="max-h-[70vh] overflow-y-auto rounded-2xl border border-ink-100 bg-sand-50/50"
                onClickCapture={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                }}
              >
                <AboutPage content={values} {...preview} />
              </div>
            ) : (
              <p className="text-sm text-ink-500">Loading preview…</p>
            )}
          </div>
        </details>
      )}

      {sections.map((section) => (
        <div
          key={section.id}
          className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6"
        >
          <h3 className="font-display text-base font-bold text-ink-900">{t(section.titleKey)}</h3>
          {page === 'about' && section.id === 'layout' ? (
            <div className="mt-4">
              <AboutLayoutEditor content={values} onChange={changeLayout} />
            </div>
          ) : (
            <div className="mt-4 space-y-4">{section.fields.map(renderField)}</div>
          )}
        </div>
      ))}

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700">
          <span>{error}</span>
          {!ready && (
            <button
              type="button"
              onClick={() => setAttempt((value) => value + 1)}
              className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-danger-700 ring-1 ring-danger-200"
            >
              {t('admin.retry')}
            </button>
          )}
        </div>
      )}
      {notice && !error && (
        <p className="rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-sm text-success-700">
          {notice}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={!ready || busy || !dirty}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60"
        >
          <Save size={15} />
          {busy ? t('admin.page.saving') : t('admin.page.save')}
        </button>
        <button
          type="button"
          onClick={reset}
          disabled={!ready || busy || !hasStored}
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50 disabled:opacity-60"
        >
          <RotateCcw size={15} />
          {t('admin.page.reset')}
        </button>
        {dirty && (
          <span className="text-xs font-medium text-warning-700">{t('admin.page.unsaved')}</span>
        )}
      </div>
    </section>
  );
}
