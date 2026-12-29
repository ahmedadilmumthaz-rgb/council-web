import { useEffect, useState } from 'react';
import { PageHero } from '../../components/PageHero';
import { TranslatableInput } from '../../components/admin/Fields';
import { adminApi, fetchPages } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import { pageCopy } from '../../lib/pageCopy';
import type { StringKey } from '../../lib/strings';
import type { HeroPage, MediaAsset, PageHeroSettings, SitePages } from '../../lib/types';

const PAGES: { page: HeroPage; name: StringKey; title: StringKey; subtitle: StringKey; tone?: 'accent' }[] = [
  { page: 'home', name: 'admin.tab.home', title: 'home.title', subtitle: 'home.subtitle' },
  { page: 'about', name: 'admin.tab.about', title: 'about.title', subtitle: 'about.subtitle' },
  { page: 'publications', name: 'admin.tab.publications', title: 'pubs.title', subtitle: 'pubs.subtitle' },
  { page: 'announcements', name: 'admin.tab.announcements', title: 'announcements.title', subtitle: 'announcements.subtitle', tone: 'accent' },
  { page: 'projects', name: 'admin.tab.projects', title: 'projects.title', subtitle: 'projects.subtitle' },
  { page: 'council', name: 'council.title', title: 'council.title', subtitle: 'council.subtitle' },
  { page: 'committees', name: 'admin.tab.committees', title: 'committees.title', subtitle: 'committees.subtitle', tone: 'accent' },
  { page: 'sittings', name: 'admin.tab.sittings', title: 'sittings.title', subtitle: 'sittings.subtitle' },
  { page: 'resolutions', name: 'admin.tab.resolutions', title: 'resolutions.title', subtitle: 'resolutions.subtitle' },
  { page: 'news', name: 'admin.tab.news', title: 'news.title', subtitle: 'news.subtitle', tone: 'accent' },
  { page: 'documents', name: 'admin.tab.documents', title: 'documents.title', subtitle: 'documents.subtitle' },
  { page: 'reports', name: 'admin.tab.reports', title: 'reports.title', subtitle: 'reports.subtitle' },
  { page: 'events', name: 'admin.tab.events', title: 'events.title', subtitle: 'events.subtitle' },
  { page: 'services', name: 'admin.tab.services', title: 'services.title', subtitle: 'services.subtitle' },
  { page: 'galleries', name: 'admin.tab.galleries', title: 'galleries.title', subtitle: 'galleries.subtitle' },
];

// The site's primary and accent colours, plus white and near-black.
const PRESETS = ['#ffffff', '#101820', '#0c1f2a', '#1f5168', '#2f7d99', '#d7e9ef', '#e6a327', '#925214', '#fae9c3'];

const inputClass = 'w-full rounded-xl border border-ink-200 px-3 py-2 text-sm';

const blank = (page: HeroPage): PageHeroSettings => ({
  page, mode: 'none', mediaAssetId: null, imageUrl: null, videoUrl: '', height: 'default', background: '', textColor: '',
  overlayColor: '#0c1f2a', overlayOpacity: 65, focalX: 50, focalY: 50, titleEn: '', titleDv: '', descriptionEn: '', descriptionDv: '',
});

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

function ColorPicker({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const { t } = useLang();
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium text-ink-700">{label}</legend>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => onChange('')} className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${value ? 'ring-ink-200' : 'bg-primary-50 ring-primary-700'}`}>
          {t('admin.hero.defaultColor')}
        </button>
        {PRESETS.map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => onChange(color)}
            aria-label={color}
            aria-pressed={value === color}
            className={`h-7 w-7 rounded-full border border-ink-200 ${value === color ? 'ring-2 ring-primary-600 ring-offset-2' : ''}`}
            style={{ background: color }}
          />
        ))}
        <input type="color" aria-label={label} value={value || '#1f5168'} onChange={(e) => onChange(e.target.value)} className="h-8 w-10 cursor-pointer" />
      </div>
    </fieldset>
  );
}

export function HeroManager() {
  const { t, lang } = useLang();
  const [saved, setSaved] = useState<PageHeroSettings[]>([]);
  const [images, setImages] = useState<MediaAsset[]>([]);
  const [copy, setCopy] = useState<SitePages>({ home: {}, about: {} });
  const [draft, setDraft] = useState<PageHeroSettings>(blank('home'));
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([adminApi.heroes.list(), fetchPages()])
      .then(([heroes, pages]) => {
        setSaved(heroes);
        setCopy(pages);
        setDraft(heroes.find((h) => h.page === 'home') ?? blank('home'));
      })
      .catch((err) => setError(message(err)))
      .finally(() => setBusy(false));
    // Separate, so a user without media access can still change colours and text.
    adminApi.media.list().then((all) => setImages(all.filter((a) => a.kind === 'image'))).catch(() => {});
  }, []);

  const current = PAGES.find((p) => p.page === draft.page)!;
  const text = (key: StringKey) => (draft.page === 'home' || draft.page === 'about' ? pageCopy(copy[draft.page], lang, t, key) : t(key));
  const set = <K extends keyof PageHeroSettings>(key: K, value: PageHeroSettings[K]) => {
    setNotice(null);
    setDraft((d) => ({ ...d, [key]: value }));
  };

  const select = (page: HeroPage) => {
    setDraft(saved.find((h) => h.page === page) ?? blank(page));
    setNotice(null);
    setError(null);
  };

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await task();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  };

  const save = () => run(async () => {
    const result = await adminApi.heroes.save(draft);
    setSaved((all) => [...all.filter((h) => h.page !== result.page), result]);
    setDraft(result);
    setNotice(t('admin.hero.saved'));
  });

  const reset = () => run(async () => {
    await adminApi.heroes.reset(draft.page);
    setSaved((all) => all.filter((h) => h.page !== draft.page));
    setDraft(blank(draft.page));
  });

  const upload = (file: File) => run(async () => {
    const asset = await adminApi.media.upload(file);
    setImages((all) => [asset, ...all]);
    setDraft((d) => ({ ...d, mediaAssetId: asset.id, imageUrl: asset.url }));
  });

  const range = (label: string, key: 'focalX' | 'focalY' | 'overlayOpacity') => (
    <label className="block text-sm font-medium text-ink-700">
      {label} ({draft[key]}%)
      <input type="range" min={0} max={100} value={draft[key]} onChange={(e) => set(key, Number(e.target.value))} className="mt-1 w-full" />
    </label>
  );

  return (
    <section className="mt-6 grid gap-4 lg:grid-cols-[14rem_1fr]">
      <div className="space-y-2">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('admin.hero.search')} aria-label={t('admin.hero.search')} className={inputClass} />
        <ul className="max-h-48 overflow-y-auto lg:max-h-[32rem] rounded-2xl border border-ink-100 bg-white p-1">
          {PAGES.filter((p) => `${p.page} ${t(p.name)}`.toLowerCase().includes(query.trim().toLowerCase())).map((p) => (
            <li key={p.page}>
              <button type="button" onClick={() => select(p.page)} className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-sm ${draft.page === p.page ? 'bg-primary-50 font-semibold text-primary-800' : 'text-ink-700 hover:bg-ink-50'}`}>
                {t(p.name)}
                {saved.some((h) => h.page === p.page) && <span className="text-[10px] font-semibold text-accent-700">{t('admin.hero.custom')}</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-4">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-400">{t('admin.hero.preview')}</p>
          <PageHero page={draft.page} settings={draft} tone={current.tone} title={text(current.title)} subtitle={text(current.subtitle)} />
        </div>

        <div className="space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-ink-700">
              {t('admin.hero.mode')}
              <select value={draft.mode} onChange={(e) => set('mode', e.target.value as PageHeroSettings['mode'])} className={inputClass}>
                {(['none', 'image', 'video'] as const).map((mode) => <option key={mode} value={mode}>{t(`admin.hero.mode.${mode}`)}</option>)}
              </select>
            </label>
            <label className="block text-sm font-medium text-ink-700">
              {t('admin.hero.height')}
              <select value={draft.height} onChange={(e) => set('height', e.target.value as PageHeroSettings['height'])} className={inputClass}>
                {(['default', 'medium', 'tall'] as const).map((height) => <option key={height} value={height}>{t(`admin.hero.height.${height}`)}</option>)}
              </select>
            </label>
          </div>

          {draft.mode === 'image' && (
            <>
              <p className="text-sm font-medium text-ink-700">{t('admin.hero.image')}</p>
              <label className="block text-sm text-ink-600">
                {t('admin.hero.upload')}
                <input type="file" accept="image/*" disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(file); e.target.value = ''; }} className="block text-sm" />
              </label>
              <div className="grid max-h-56 grid-cols-3 gap-2 overflow-y-auto p-1 sm:grid-cols-6">
                {images.map((asset) => (
                  <button
                    key={asset.id}
                    type="button"
                    title={asset.title}
                    aria-pressed={draft.mediaAssetId === asset.id}
                    onClick={() => setDraft((d) => ({ ...d, mediaAssetId: asset.id, imageUrl: asset.url }))}
                    className={`h-20 overflow-hidden rounded-lg ${draft.mediaAssetId === asset.id ? 'ring-2 ring-primary-600' : 'ring-1 ring-ink-200'}`}
                  >
                    <img src={asset.url} alt={asset.title} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {range(t('admin.hero.focalX'), 'focalX')}
                {range(t('admin.hero.focalY'), 'focalY')}
              </div>
            </>
          )}

          {draft.mode === 'video' && (
            <label className="block text-sm font-medium text-ink-700">
              {t('admin.hero.videoUrl')}
              <input dir="ltr" value={draft.videoUrl} onChange={(e) => set('videoUrl', e.target.value)} placeholder="https://" className={inputClass} />
            </label>
          )}

          {draft.mode !== 'none' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <ColorPicker label={t('admin.hero.overlayColor')} value={draft.overlayColor} onChange={(v) => set('overlayColor', v)} />
              {range(t('admin.hero.overlayOpacity'), 'overlayOpacity')}
            </div>
          )}
          <ColorPicker label={t('admin.hero.background')} value={draft.background} onChange={(v) => set('background', v)} />
          <ColorPicker label={t('admin.hero.textColor')} value={draft.textColor} onChange={(v) => set('textColor', v)} />

          {draft.page === 'home' ? (
            <p className="text-sm text-ink-500">{t('admin.hero.homeText')}</p>
          ) : (
            <>
              <fieldset className="grid gap-3 sm:grid-cols-2">
                <legend className="mb-1 text-sm font-medium text-ink-700">{t('admin.hero.title')}</legend>
                <TranslatableInput language="en" ariaLabel={`${t('admin.hero.title')} EN`} placeholder="EN" value={draft.titleEn} onChange={(v) => set('titleEn', v)} onTranslated={(v) => set('titleDv', v)} />
                <TranslatableInput language="dv" ariaLabel={`${t('admin.hero.title')} DV`} placeholder="DV" value={draft.titleDv} onChange={(v) => set('titleDv', v)} onTranslated={(v) => set('titleEn', v)} />
              </fieldset>
              <fieldset className="grid gap-3 sm:grid-cols-2">
                <legend className="mb-1 text-sm font-medium text-ink-700">{t('admin.hero.description')}</legend>
                <TranslatableInput language="en" multiline rows={2} ariaLabel={`${t('admin.hero.description')} EN`} placeholder="EN" value={draft.descriptionEn} onChange={(v) => set('descriptionEn', v)} onTranslated={(v) => set('descriptionDv', v)} />
                <TranslatableInput language="dv" multiline rows={2} ariaLabel={`${t('admin.hero.description')} DV`} placeholder="DV" value={draft.descriptionDv} onChange={(v) => set('descriptionDv', v)} onTranslated={(v) => set('descriptionEn', v)} />
              </fieldset>
            </>
          )}

          {error && <p className="rounded-xl bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
          {notice && <p className="rounded-xl bg-success-50 px-3 py-2 text-sm text-success-700">{notice}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={save} disabled={busy} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-800 disabled:opacity-60">{busy ? t('loading.default') : t('admin.save')}</button>
            <button type="button" onClick={reset} disabled={busy || !saved.some((h) => h.page === draft.page)} className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50 disabled:opacity-40">{t('admin.hero.reset')}</button>
          </div>
        </div>
      </div>
    </section>
  );
}
