import { useEffect, useRef, useState } from 'react';
import { Building2, Check, Clock3, Mail, MapPin, Monitor, Palette, RotateCcw, Save, Share2, Smartphone, Upload } from 'lucide-react';
import { BilingualField, Field, inputClass } from '../../components/admin/Fields';
import { adminApi, errorMessage } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import type { SiteBranding, SiteSettings } from '../../lib/types';

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ACCEPT = '.png,.jpg,.jpeg,.webp,.svg';
const VALID_NAME = /\.(png|jpe?g|webp|svg)$/i;
const MAX_SHARE_BYTES = 5 * 1024 * 1024;
const SHARE_ACCEPT = '.png,.jpg,.jpeg,.webp';
const SHARE_VALID_NAME = /\.(png|jpe?g|webp)$/i;

const DEFAULT_PRIMARY = '#1f5168';
const DEFAULT_SECONDARY = '#e6a327';

const COLOR_PRESETS = [
  { name: 'Council Navy & Gold', primary: '#1f5168', secondary: '#e6a327' },
  { name: 'Maldives Blue & Amber', primary: '#1e3a8a', secondary: '#f59e0b' },
  { name: 'Ocean Teal', primary: '#0f766e', secondary: '#e6a327' },
  { name: 'Emerald', primary: '#166534', secondary: '#d97706' },
  { name: 'Burgundy', primary: '#7f1d1d', secondary: '#d4a017' },
  { name: 'Royal Purple', primary: '#4c1d95', secondary: '#f59e0b' },
  { name: 'Slate & Sky', primary: '#334155', secondary: '#0ea5e9' },
  { name: 'Deep Green & Sand', primary: '#14532d', secondary: '#ca8a04' },
];

type SettingsTab = 'identity' | 'appearance' | 'header' | 'contact' | 'footer' | 'seo';

const SETTINGS_TABS: { id: SettingsTab; label: string; icon: typeof Building2; hint: string }[] = [
  { id: 'identity', label: 'Identity', icon: Building2, hint: 'Council name, site name, tagline and logo.' },
  { id: 'appearance', label: 'Appearance', icon: Palette, hint: 'Colour scheme and visual branding.' },
  { id: 'header', label: 'Header', icon: Monitor, hint: 'Office name shown in the top bar.' },
  { id: 'contact', label: 'Contact', icon: Mail, hint: 'Address, email, contact number, hotline and office hours.' },
  { id: 'footer', label: 'Footer', icon: Share2, hint: 'Footer description and footer information.' },
  { id: 'seo', label: 'SEO & Sharing', icon: Smartphone, hint: 'Link sharing language, social preview image and favicon.' },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function pickText(lang: 'en' | 'dv', en: string, dv: string, fallback: string): string {
  const chosen = lang === 'dv' ? dv.trim() || en.trim() : en.trim() || dv.trim();
  return chosen || fallback;
}

function rasterLogo(url: string | undefined): string {
  return url && /\.(png|jpe?g|webp)(\?|$)/i.test(url) ? url : '';
}

/** Small live preview of the public header/footer that follows unsaved changes. */
function LivePreview({ form }: { form: SiteBranding }) {
  const { t, lang } = useLang();
  const [previewLang, setPreviewLang] = useState<'en' | 'dv'>(lang === 'dv' ? 'dv' : 'en');
  useEffect(() => setPreviewLang(lang === 'dv' ? 'dv' : 'en'), [lang]);

  const primary = form.colorScheme.primary || DEFAULT_PRIMARY;
  const secondary = form.colorScheme.secondary || DEFAULT_SECONDARY;
  const siteName = pickText(previewLang, form.siteName.en, form.siteName.dv, t('brand.name'));
  const tagline = pickText(previewLang, form.tagline.en, form.tagline.dv, t('brand.tagline'));
  const office = pickText(previewLang, form.officeName.en, form.officeName.dv, t('topbar.office'));
  const hours = pickText(previewLang, form.hours.en, form.hours.dv, '');
  const address = pickText(previewLang, form.address.en, form.address.dv, '');
  const phone = form.phone.trim();
  const hotline = form.hotline.trim();
  const blurb = pickText(previewLang, form.footerBlurb.en, form.footerBlurb.dv, t('footer.blurb'));
  const dir = previewLang === 'dv' ? 'rtl' : 'ltr';

  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-ink-900">Live preview</h3>
          <p className="text-[11px] text-ink-400">Unsaved changes are shown here.</p>
        </div>
        <div className="inline-flex rounded-full bg-ink-100 p-0.5">
          {(['en', 'dv'] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setPreviewLang(code)}
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                previewLang === code ? 'bg-white text-primary-800 shadow-sm' : 'text-ink-500'
              }`}
            >
              {code === 'en' ? 'EN' : 'DV'}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 overflow-hidden rounded-xl border border-ink-100 bg-sand-50" dir={dir}>
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 text-[9px] font-medium text-white" style={{ backgroundColor: primary }}>
          <span className="truncate">{office}</span>
          {hours && <span className="truncate opacity-80">{hours}</span>}
        </div>
        <div className="flex items-center gap-2 bg-white px-3 py-2.5">
          {form.logo ? (
            <img src={form.logo.url} alt="" className="h-8 w-8 shrink-0 rounded-lg object-contain" />
          ) : (
            <span className="h-8 w-8 shrink-0 rounded-lg" style={{ backgroundColor: primary }} />
          )}
          <div className="min-w-0">
            <p className="truncate font-display text-[12px] font-bold text-ink-900">{siteName}</p>
            <p className="truncate text-[9px] text-ink-500">{tagline}</p>
          </div>
        </div>
        <div className="px-3 py-3" style={{ background: `linear-gradient(120deg, ${primary} 0%, ${primary}dd 70%, ${primary}99 100%)` }}>
          <p className="font-display text-[12px] font-bold text-white">{siteName}</p>
          <p className="mt-0.5 line-clamp-2 text-[9px] text-white/80">{tagline}</p>
          <span className="mt-2 inline-block rounded-full px-2.5 py-1 text-[9px] font-semibold text-ink-900" style={{ backgroundColor: secondary }}>
            {t('home.browse')}
          </span>
        </div>
        <div className="px-3 py-2.5 text-white" style={{ backgroundColor: primary }}>
          <p className="text-[9px] font-semibold uppercase tracking-wide opacity-70">{t('footer.contact')}</p>
          <p className="mt-1 line-clamp-2 text-[9px] leading-relaxed opacity-90">{blurb}</p>
          {address && <p className="mt-1 truncate text-[9px] opacity-75">{address}</p>}
          {form.email && <p className="truncate text-[9px] opacity-75"><span dir="ltr">{form.email}</span></p>}
          {phone && <p className="truncate text-[9px] opacity-75"><span dir="ltr">{phone}</span></p>}
          {hotline && (
            <p className="mt-0.5 text-[10px] font-semibold text-white">
              {t('footer.hotline')}: <span dir="ltr">{hotline}</span>
            </p>
          )}
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3 text-[10px] text-ink-500">
        <span className="inline-flex items-center gap-1">
          <span className="h-3 w-3 rounded-full ring-1 ring-ink-200" style={{ backgroundColor: primary }} /> Primary
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-3 w-3 rounded-full ring-1 ring-ink-200" style={{ backgroundColor: secondary }} /> Secondary
        </span>
        {form.logo && <span className="truncate">Logo + favicon</span>}
      </div>
    </div>
  );
}

/** Social link preview cards (Facebook-style and messaging-style). */
function SharePreview({ form }: { form: SiteBranding }) {
  const shareLang = form.shareLanguage === 'en' ? 'en' : 'dv';
  const siteName = pickText(shareLang, form.siteName.en, form.siteName.dv, 'Republic Gazette');
  const description = pickText(shareLang, form.tagline.en, form.tagline.dv, '');
  const customShare = Boolean(form.shareImage?.url);
  const image = form.shareImage?.url || rasterLogo(form.logo?.url) || '';
  const favicon = form.logo?.url || '/favicon.svg';

  return (
    <div className="mt-4 space-y-3">
      <p className="text-xs leading-relaxed text-ink-500">
        Preview of how a link to the site (or a content page such as an announcement) appears when shared. Content pages
        replace the title and description with the content type + title, e.g. “Announcements - …” in the selected language.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="overflow-hidden rounded-xl border border-ink-200 bg-white">
          <div className="flex items-center gap-2 px-3 py-2">
            <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-primary-50 p-0.5">
              <img src={favicon} alt="" className="h-full w-full object-contain" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold text-ink-900">{siteName}</p>
              <p className="text-[9px] text-ink-400">Sponsored · facebook.com</p>
            </div>
          </div>
          {image ? (
            customShare ? (
              <img src={image} alt="" className="aspect-[1.91/1] w-full bg-sand-100 object-cover" />
            ) : (
              <div className="flex aspect-[1.91/1] w-full items-center justify-center bg-gradient-to-br from-sand-50 to-primary-50 p-4">
                <img src={image} alt="" className="max-h-full max-w-full object-contain drop-shadow-sm" />
              </div>
            )
          ) : (
            <div className="flex aspect-[1.91/1] w-full items-center justify-center bg-gradient-to-br from-primary-100 to-primary-50 text-[10px] font-semibold uppercase tracking-wide text-primary-700">
              {siteName}
            </div>
          )}
          <div className="px-3 py-2">
            <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-ink-900">{siteName}</p>
            {description && <p className="mt-0.5 line-clamp-2 text-[10px] text-ink-500">{description}</p>}
          </div>
        </div>

        <div className="rounded-xl border border-ink-200 bg-white p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">Messaging apps (WhatsApp / Messenger)</p>
          <div className="mt-2 rounded-lg border-s-4 border-success-500 bg-success-50/60 p-2">
            <p className="text-[11px] font-semibold text-ink-900">{siteName}</p>
            {description && <p className="mt-0.5 line-clamp-2 text-[10px] text-ink-600">{description}</p>}
            <div className="mt-1.5 flex items-center gap-2 rounded-md bg-white p-1.5">
              {image ? (
                customShare ? (
                  <img src={image} alt="" className="h-12 w-16 shrink-0 rounded object-cover" />
                ) : (
                  <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded bg-white p-1 ring-1 ring-ink-100">
                    <img src={image} alt="" className="h-full w-full object-contain" />
                  </span>
                )
              ) : (
                <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded bg-primary-50 text-[9px] font-semibold text-primary-700">
                  Link
                </span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-[10px] font-semibold text-ink-900">{siteName}</span>
                <span className="block truncate text-[9px] text-ink-400">nellaidhoo.gov.mv</span>
              </span>
            </div>
          </div>
          <p className="mt-2 text-[10px] text-ink-400">
            Sharing language: {shareLang === 'dv' ? 'Dhivehi' : 'English'} · Title and description follow the selected
            sharing language.
          </p>
        </div>
      </div>
    </div>
  );
}

export function BrandingPanel({
  branding,
  onSettingsChanged,
}: {
  branding: SiteBranding;
  onSettingsChanged: (settings: SiteSettings) => void;
}) {
  const { t } = useLang();
  const [form, setForm] = useState<SiteBranding>(branding);
  useEffect(() => {
    setForm(branding);
  }, [branding]);
  const [subtab, setSubtab] = useState<SettingsTab>('identity');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [shareFile, setShareFile] = useState<File | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const shareInputRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof SiteBranding>(key: K, value: SiteBranding[K]) => {
    setNotice(null);
    setForm((current) => ({ ...current, [key]: value }));
  };

  const setPair = (
    key: 'siteName' | 'tagline' | 'officeName' | 'address' | 'hours' | 'footerBlurb',
    side: 'en' | 'dv',
    value: string,
  ) => {
    setNotice(null);
    setForm((current) => ({ ...current, [key]: { ...current[key], [side]: value } }));
  };

  const choose = (picked: File | null) => {
    setError(null);
    setNotice(null);
    if (!picked) {
      setFile(null);
      return;
    }
    if (!VALID_NAME.test(picked.name)) {
      setError(t('admin.font.errorType').replace('font', 'image'));
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
      return;
    }
    if (picked.size > MAX_LOGO_BYTES) {
      setError('Logo image must be 2 MB or smaller.');
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
      return;
    }
    setFile(picked);
  };

  const chooseShare = (picked: File | null) => {
    setError(null);
    setNotice(null);
    if (!picked) {
      setShareFile(null);
      return;
    }
    if (!SHARE_VALID_NAME.test(picked.name)) {
      setError('Share image must be a PNG, JPG or WEBP image.');
      setShareFile(null);
      if (shareInputRef.current) shareInputRef.current.value = '';
      return;
    }
    if (picked.size > MAX_SHARE_BYTES) {
      setError('Share image must be 5 MB or smaller.');
      setShareFile(null);
      if (shareInputRef.current) shareInputRef.current.value = '';
      return;
    }
    setShareFile(picked);
  };

  const uploadShare = async () => {
    if (!shareFile) return;
    setShareBusy(true);
    setError(null);
    setNotice(null);
    try {
      const settings = await adminApi.branding.uploadShareImage(shareFile);
      setForm(settings.branding);
      onSettingsChanged(settings);
      setShareFile(null);
      if (shareInputRef.current) shareInputRef.current.value = '';
      setNotice(t('admin.branding.saved'));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setShareBusy(false);
    }
  };

  const removeShare = async () => {
    if (!window.confirm('Remove the link preview image?')) return;
    setShareBusy(true);
    setError(null);
    setNotice(null);
    try {
      const settings = await adminApi.branding.removeShareImage();
      setForm(settings.branding);
      onSettingsChanged(settings);
      setNotice(t('admin.branding.saved'));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setShareBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const settings = await adminApi.branding.save(form);
      setForm(settings.branding);
      onSettingsChanged(settings);
      setNotice(t('admin.branding.saved'));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const uploadLogo = async () => {
    if (!file) return;
    setLogoBusy(true);
    setError(null);
    setNotice(null);
    try {
      const settings = await adminApi.branding.uploadLogo(file);
      setForm(settings.branding);
      onSettingsChanged(settings);
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
      setNotice(t('admin.branding.logoUploaded'));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLogoBusy(false);
    }
  };

  const removeLogo = async () => {
    if (!window.confirm(t('admin.branding.removeLogoConfirm'))) return;
    setLogoBusy(true);
    setError(null);
    setNotice(null);
    try {
      const settings = await adminApi.branding.removeLogo();
      setForm(settings.branding);
      onSettingsChanged(settings);
      setNotice(t('admin.branding.logoRemoved'));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLogoBusy(false);
    }
  };

  const currentTab = SETTINGS_TABS.find((tab) => tab.id === subtab) ?? SETTINGS_TABS[0];
  const dirty = JSON.stringify(form) !== JSON.stringify(branding);

  const logoCard = (
    <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <h3 className="font-display text-base font-bold text-ink-900">{t('admin.branding.logo')}</h3>
      <p className="mt-1 text-sm text-ink-500">
        {t('admin.branding.logoHint')} The uploaded logo is also used as the browser tab favicon.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border border-ink-100 bg-sand-50">
          {form.logo ? (
            <img src={form.logo.url} alt={form.logo.name} className="h-full w-full object-contain" />
          ) : (
            <span className="px-1 text-center text-[10px] font-semibold uppercase tracking-wide text-ink-400">
              {t('admin.branding.noLogo')}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3 rounded-xl border border-ink-200 bg-white px-3 py-2.5 shadow-sm">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="shrink-0 rounded-full bg-primary-50 px-4 py-1.5 text-sm font-semibold text-primary-700 transition-colors hover:bg-primary-100"
            >
              {t('admin.branding.chooseLogo')}
            </button>
            <span className="min-w-0 flex-1 truncate text-sm text-ink-600" dir="ltr">
              {file ? `${file.name} · ${formatBytes(file.size)}` : t('admin.branding.noFile')}
            </span>
          </div>
          <input ref={inputRef} type="file" accept={ACCEPT} onChange={(e) => choose(e.target.files?.[0] ?? null)} className="sr-only" />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={uploadLogo}
          disabled={!file || logoBusy}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60"
        >
          <Upload size={14} />
          {t('admin.branding.uploadLogo')}
        </button>
        {form.logo && (
          <button
            type="button"
            onClick={removeLogo}
            disabled={logoBusy}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50 disabled:opacity-60"
          >
            <RotateCcw size={14} />
            {t('admin.branding.removeLogo')}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <section className="mt-6 space-y-4">
      <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <h2 className="font-display text-lg font-bold text-ink-900">{t('admin.branding.title')}</h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-500">{t('admin.branding.subtitle')}</p>
      </div>

      <div className="inline-flex flex-wrap gap-1 rounded-2xl bg-ink-100 p-1">
        {SETTINGS_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubtab(tab.id)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-all ${
              subtab === tab.id ? 'bg-white text-primary-800 shadow-card' : 'text-ink-600 hover:text-ink-900'
            }`}
          >
            <tab.icon size={14} />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
        <div className="min-w-0 space-y-4">
          <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
            <h3 className="font-display text-base font-bold text-ink-900">{currentTab.label}</h3>
            <p className="mt-1 text-sm text-ink-500">{currentTab.hint}</p>

            {subtab === 'identity' && (
              <div className="mt-4 space-y-4">
                <BilingualField
                  label={t('admin.branding.field.siteName')}
                  en={form.siteName.en}
                  dv={form.siteName.dv}
                  onEnChange={(v) => setPair('siteName', 'en', v)}
                  onDvChange={(v) => setPair('siteName', 'dv', v)}
                  required={false}
                  placeholderEn={t('brand.name')}
                  placeholderDv="ޖުމްހޫރީ ގެޒެޓް"
                />
                <BilingualField
                  label={t('admin.branding.field.tagline')}
                  en={form.tagline.en}
                  dv={form.tagline.dv}
                  onEnChange={(v) => setPair('tagline', 'en', v)}
                  onDvChange={(v) => setPair('tagline', 'dv', v)}
                  required={false}
                  placeholderEn={t('brand.tagline')}
                />
                <BilingualField
                  label={t('admin.branding.field.officeName')}
                  en={form.officeName.en}
                  dv={form.officeName.dv}
                  onEnChange={(v) => setPair('officeName', 'en', v)}
                  onDvChange={(v) => setPair('officeName', 'dv', v)}
                  required={false}
                  placeholderEn={t('topbar.office')}
                />
              </div>
            )}

            {subtab === 'appearance' && (
              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">Preset palettes</p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {COLOR_PRESETS.map((preset) => {
                      const selected =
                        (form.colorScheme.primary || DEFAULT_PRIMARY).toLowerCase() === preset.primary &&
                        (form.colorScheme.secondary || DEFAULT_SECONDARY).toLowerCase() === preset.secondary;
                      return (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => set('colorScheme', { primary: preset.primary, secondary: preset.secondary })}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-start text-sm font-medium transition-colors ${
                            selected ? 'border-primary-400 bg-primary-50 text-primary-800' : 'border-ink-200 bg-white text-ink-700 hover:bg-ink-50'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span className="flex -space-x-1">
                              <span className="h-5 w-5 rounded-full ring-2 ring-white" style={{ backgroundColor: preset.primary }} />
                              <span className="h-5 w-5 rounded-full ring-2 ring-white" style={{ backgroundColor: preset.secondary }} />
                            </span>
                            {preset.name}
                          </span>
                          {selected && <Check size={15} />}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-xs text-ink-400">
                    Presets keep the site visually consistent. You can still fine-tune the hex colours below.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label={t('admin.branding.field.primaryColor') || 'Primary color (hex)'}>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={form.colorScheme?.primary || DEFAULT_PRIMARY}
                        onChange={(e) => set('colorScheme', { ...form.colorScheme, primary: e.target.value })}
                        className="h-10 w-12 shrink-0 cursor-pointer rounded border border-ink-200 p-0.5"
                      />
                      <input
                        dir="ltr"
                        type="text"
                        value={form.colorScheme?.primary || ''}
                        onChange={(e) => set('colorScheme', { ...form.colorScheme, primary: e.target.value })}
                        placeholder={DEFAULT_PRIMARY}
                        className={inputClass}
                      />
                    </div>
                  </Field>
                  <Field label={t('admin.branding.field.secondaryColor') || 'Secondary color (hex)'}>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={form.colorScheme?.secondary || DEFAULT_SECONDARY}
                        onChange={(e) => set('colorScheme', { ...form.colorScheme, secondary: e.target.value })}
                        className="h-10 w-12 shrink-0 cursor-pointer rounded border border-ink-200 p-0.5"
                      />
                      <input
                        dir="ltr"
                        type="text"
                        value={form.colorScheme?.secondary || ''}
                        onChange={(e) => set('colorScheme', { ...form.colorScheme, secondary: e.target.value })}
                        placeholder={DEFAULT_SECONDARY}
                        className={inputClass}
                      />
                    </div>
                  </Field>
                </div>
                <p className="rounded-xl bg-ink-50 px-3 py-2 text-xs text-ink-500">
                  Brand fonts (title, subtitle, heading, body and Dhivehi typefaces) are managed in the Brand fonts section.
                </p>
              </div>
            )}

            {subtab === 'header' && (
              <div className="mt-4 space-y-4">
                <BilingualField
                  label={t('admin.branding.field.officeName')}
                  en={form.officeName.en}
                  dv={form.officeName.dv}
                  onEnChange={(v) => setPair('officeName', 'en', v)}
                  onDvChange={(v) => setPair('officeName', 'dv', v)}
                  required={false}
                  placeholderEn={t('topbar.office')}
                />
                <p className="rounded-xl bg-ink-50 px-3 py-2 text-xs text-ink-500">
                  The header uses the uploaded logo, site name and primary colour. Navigation links are managed in the
                  Navigation section; the top bar office label and hours are shown from the Header and Contact tabs.
                </p>
              </div>
            )}

            {subtab === 'contact' && (
              <div className="mt-4 space-y-4">
                <BilingualField
                  label={t('admin.branding.field.address')}
                  en={form.address.en}
                  dv={form.address.dv}
                  onEnChange={(v) => setPair('address', 'en', v)}
                  onDvChange={(v) => setPair('address', 'dv', v)}
                  required={false}
                  placeholderEn={t('footer.address')}
                />
                <Field label={t('admin.branding.field.email')}>
                  <input
                    dir="ltr"
                    type="email"
                    value={form.email}
                    onChange={(e) => set('email', e.target.value)}
                    placeholder="info@nellaidhoo.gov.mv"
                    className={inputClass}
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t('admin.branding.field.phone')} hint={t('admin.branding.field.phoneHint')}>
                    <input
                      dir="ltr"
                      type="tel"
                      value={form.phone}
                      onChange={(e) => set('phone', e.target.value)}
                      placeholder="+960 6500000"
                      className={inputClass}
                    />
                  </Field>
                  <Field label={t('admin.branding.field.hotline')} hint={t('admin.branding.field.hotlineHint')}>
                    <input
                      dir="ltr"
                      type="tel"
                      value={form.hotline}
                      onChange={(e) => set('hotline', e.target.value)}
                      placeholder="+960 7900000"
                      className={inputClass}
                    />
                  </Field>
                </div>
                <BilingualField
                  label={t('admin.branding.field.hours')}
                  en={form.hours.en}
                  dv={form.hours.dv}
                  onEnChange={(v) => setPair('hours', 'en', v)}
                  onDvChange={(v) => setPair('hours', 'dv', v)}
                  required={false}
                  placeholderEn={t('footer.hours')}
                />
              </div>
            )}

            {subtab === 'footer' && (
              <div className="mt-4 space-y-4">
                <BilingualField
                  label={t('admin.branding.field.footerBlurb')}
                  en={form.footerBlurb.en}
                  dv={form.footerBlurb.dv}
                  onEnChange={(v) => setPair('footerBlurb', 'en', v)}
                  onDvChange={(v) => setPair('footerBlurb', 'dv', v)}
                  multiline
                  rows={3}
                  required={false}
                  placeholderEn={t('footer.blurb')}
                />
                <p className="rounded-xl bg-ink-50 px-3 py-2 text-xs text-ink-500">
                  The footer also shows the contact details from the Contact tab and social accounts from the Social links
                  section.
                </p>
              </div>
            )}

            {subtab === 'seo' && (
              <div className="mt-4 space-y-4">
                <div className="max-w-sm">
                  <Field
                    label="Link sharing language"
                    hint="Language used for link previews on social media and messaging apps (titles and descriptions). Dhivehi is the default; content without a Dhivehi version falls back to English."
                  >
                    <select
                      value={form.shareLanguage === 'en' ? 'en' : 'dv'}
                      onChange={(e) => set('shareLanguage', e.target.value === 'en' ? 'en' : 'dv')}
                      className={`${inputClass} appearance-none`}
                    >
                      <option value="dv">Dhivehi (default)</option>
                      <option value="en">English</option>
                    </select>
                  </Field>
                </div>

                <div>
                  <h4 className="font-display text-sm font-bold text-ink-900">Social sharing image</h4>
                  <p className="mt-1 text-sm text-ink-500">
                    Shown when the site link is shared on social media and messaging apps. Use a PNG, JPG or WEBP image up
                    to 5 MB, ideally 1200 × 630 px. If no share image is set, a raster logo is used when available.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-4">
                    <div className="flex h-24 w-40 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-ink-100 bg-sand-50">
                      {form.shareImage ? (
                        <img src={form.shareImage.url} alt={form.shareImage.name} className="h-full w-full object-cover" />
                      ) : (
                        <span className="px-2 text-center text-[10px] font-semibold uppercase tracking-wide text-ink-400">
                          No share image
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-3 rounded-xl border border-ink-200 bg-white px-3 py-2.5 shadow-sm">
                        <button
                          type="button"
                          onClick={() => shareInputRef.current?.click()}
                          className="shrink-0 rounded-full bg-primary-50 px-4 py-1.5 text-sm font-semibold text-primary-700 transition-colors hover:bg-primary-100"
                        >
                          Choose image
                        </button>
                        <span className="min-w-0 flex-1 truncate text-sm text-ink-600" dir="ltr">
                          {shareFile ? `${shareFile.name} · ${formatBytes(shareFile.size)}` : 'No file selected'}
                        </span>
                      </div>
                      <input
                        ref={shareInputRef}
                        type="file"
                        accept={SHARE_ACCEPT}
                        onChange={(e) => chooseShare(e.target.files?.[0] ?? null)}
                        className="sr-only"
                      />
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={uploadShare}
                          disabled={!shareFile || shareBusy}
                          className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60"
                        >
                          <Upload size={14} />
                          Upload share image
                        </button>
                        {form.shareImage && (
                          <button
                            type="button"
                            onClick={removeShare}
                            disabled={shareBusy}
                            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50 disabled:opacity-60"
                          >
                            <RotateCcw size={14} />
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-ink-100 bg-sand-50/70 p-4">
                  <h4 className="font-display text-sm font-bold text-ink-900">Favicon &amp; browser tab</h4>
                  <div className="mt-2 flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg border border-ink-100 bg-white">
                      <img src={form.logo?.url || '/favicon.svg'} alt="" className="h-full w-full object-contain" />
                    </span>
                    <p className="text-xs leading-relaxed text-ink-500">
                      {form.logo
                        ? 'The uploaded logo is used as the site favicon (browser tab icon) and header logo.'
                        : 'No logo uploaded yet — the default favicon is used. Upload a logo under Identity to use it as the favicon.'}
                    </p>
                  </div>
                </div>

                <SharePreview form={form} />
              </div>
            )}
          </div>

          {error && (
            <p className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>
          )}
          {notice && !error && (
            <p className="rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-sm text-success-700">{notice}</p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={save}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60"
            >
              <Save size={15} />
              {busy ? t('admin.branding.saving') : t('admin.branding.save')}
            </button>
            {dirty && <span className="text-xs font-medium text-warning-700">You have unsaved changes.</span>}
          </div>
        </div>

        <aside className="min-w-0 space-y-4 xl:sticky xl:top-5">
          {subtab === 'identity' && logoCard}
          <LivePreview form={form} />
          {subtab !== 'seo' && (
            <button
              type="button"
              onClick={() => setSubtab('seo')}
              className="flex w-full items-center justify-between gap-2 rounded-2xl border border-ink-100 bg-white px-4 py-3 text-start text-sm font-semibold text-primary-700 shadow-card transition-colors hover:bg-primary-50"
            >
              <span className="inline-flex items-center gap-2">
                <Smartphone size={15} /> Link sharing preview
              </span>
              →
            </button>
          )}
          {subtab === 'identity' && (
            <div className="rounded-2xl border border-ink-100 bg-white p-4 text-xs leading-relaxed text-ink-500 shadow-card">
              <p className="font-semibold text-ink-700">Where these appear</p>
              <p className="mt-1">Site name and tagline appear in the header, footer, browser tab and link previews. The logo is used in the header and as the favicon.</p>
            </div>
          )}
          {(subtab === 'contact' || subtab === 'footer' || subtab === 'header') && (
            <div className="rounded-2xl border border-ink-100 bg-white p-4 text-xs leading-relaxed text-ink-500 shadow-card">
              <p className="font-semibold text-ink-700">Tip</p>
              <p className="mt-1">Switch the preview between EN and DV to check both languages before saving.</p>
              <div className="mt-2 flex flex-wrap gap-2 text-ink-400">
                <span className="inline-flex items-center gap-1"><MapPin size={12} /> Address</span>
                <span className="inline-flex items-center gap-1"><Mail size={12} /> Email</span>
                <span className="inline-flex items-center gap-1"><Clock3 size={12} /> Hours</span>
              </div>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
