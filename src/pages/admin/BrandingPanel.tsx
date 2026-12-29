import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Save, Upload } from 'lucide-react';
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

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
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
  // Settings load asynchronously; pick them up if the panel opened before they arrived.
  useEffect(() => {
    setForm(branding);
  }, [branding]);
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

  return (
    <section className="mt-6 space-y-4">
      <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <h2 className="font-display text-lg font-bold text-ink-900">{t('admin.branding.title')}</h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-500">
          {t('admin.branding.subtitle')}
        </p>
      </div>

      <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <h3 className="font-display text-base font-bold text-ink-900">{t('admin.branding.logo')}</h3>
        <p className="mt-1 text-sm text-ink-500">{t('admin.branding.logoHint')}</p>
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
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT}
              onChange={(e) => choose(e.target.files?.[0] ?? null)}
              className="sr-only"
            />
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

      <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <h3 className="font-display text-base font-bold text-ink-900">Link preview</h3>
        <p className="mt-1 text-sm text-ink-500">
          Shown when the site link is shared on social media and messaging apps (WhatsApp, Messenger, Viber, X). Use a
          PNG, JPG or WEBP image up to 5 MB, ideally 1200 × 630 px. If no share image is set, the site logo is used when
          it is a PNG, JPG or WEBP. Shared content pages include the content type and title (for example “Announcements -
          …” or “Reports - …”); other pages use the site name and tagline.
        </p>
        <div className="mt-4 max-w-sm">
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
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <div className="flex h-24 w-40 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-ink-100 bg-sand-50">
            {form.shareImage ? (
              <img
                src={form.shareImage.url}
                alt={form.shareImage.name}
                className="h-full w-full object-cover"
              />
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

      <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <h3 className="font-display text-base font-bold text-ink-900">{t('admin.branding.identity')}</h3>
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
      </div>

      <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <h3 className="font-display text-base font-bold text-ink-900">{t('admin.branding.contact')}</h3>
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
              placeholder="registry@opi.gov.example"
              className={inputClass}
            />
          </Field>
          <BilingualField
            label={t('admin.branding.field.hours')}
            en={form.hours.en}
            dv={form.hours.dv}
            onEnChange={(v) => setPair('hours', 'en', v)}
            onDvChange={(v) => setPair('hours', 'dv', v)}
            required={false}
            placeholderEn={t('footer.hours')}
          />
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
        </div>
      </div>

      <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <h3 className="font-display text-base font-bold text-ink-900">{t('admin.branding.colorScheme') || 'Color Scheme'}</h3>
        <p className="mt-1 text-sm text-ink-500">Configure the primary and secondary accent hex colors for the site.</p>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={t('admin.branding.field.primaryColor') || 'Primary Accent Color (Hex)'}>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={form.colorScheme?.primary || '#1e3a8a'}
                onChange={(e) => set('colorScheme', { ...form.colorScheme, primary: e.target.value })}
                className="h-10 w-12 rounded cursor-pointer border border-ink-200 p-0.5"
              />
              <input
                dir="ltr"
                type="text"
                value={form.colorScheme?.primary || ''}
                onChange={(e) => set('colorScheme', { ...form.colorScheme, primary: e.target.value })}
                placeholder="#1e3a8a"
                className={inputClass}
              />
            </div>
          </Field>
          <Field label={t('admin.branding.field.secondaryColor') || 'Secondary Accent Color (Hex)'}>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={form.colorScheme?.secondary || '#0f766e'}
                onChange={(e) => set('colorScheme', { ...form.colorScheme, secondary: e.target.value })}
                className="h-10 w-12 rounded cursor-pointer border border-ink-200 p-0.5"
              />
              <input
                dir="ltr"
                type="text"
                value={form.colorScheme?.secondary || ''}
                onChange={(e) => set('colorScheme', { ...form.colorScheme, secondary: e.target.value })}
                placeholder="#0f766e"
                className={inputClass}
              />
            </div>
          </Field>
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700">
          {error}
        </p>
      )}
      {notice && !error && (
        <p className="rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-sm text-success-700">
          {notice}
        </p>
      )}

      <div>
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60"
        >
          <Save size={15} />
          {busy ? t('admin.branding.saving') : t('admin.branding.save')}
        </button>
      </div>
    </section>
  );
}
