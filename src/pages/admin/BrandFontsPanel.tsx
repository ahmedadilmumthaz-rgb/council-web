import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Upload } from 'lucide-react';
import { adminApi, errorMessage, fetchSettings } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import type { BrandFonts, FontSlot, FontStyles, SiteSettings } from '../../lib/types';

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = '.woff2,.woff,.ttf,.otf';
const VALID_NAME = /\.(woff2|woff|ttf|otf)$/i;

const SLOTS: { slot: FontSlot; labelKey: string; hintKey: string; sample: string; dir?: 'rtl' | 'ltr' }[] = [
  { slot: 'title', labelKey: 'admin.fonts.slot.title', hintKey: 'admin.fonts.slot.title.hint', sample: 'The quick brown fox 0123456789' },
  { slot: 'subtitle', labelKey: 'admin.fonts.slot.subtitle', hintKey: 'admin.fonts.slot.subtitle.hint', sample: 'Clear, readable lead text for summaries.' },
  { slot: 'heading', labelKey: 'admin.fonts.slot.heading', hintKey: 'admin.fonts.slot.heading.hint', sample: 'Section heading / Label' },
  { slot: 'body', labelKey: 'admin.fonts.slot.body', hintKey: 'admin.fonts.slot.body.hint', sample: 'Body text for paragraphs, records, and longer reading.' },
  { slot: 'dhivehi', labelKey: 'admin.fonts.slot.dhivehi', hintKey: 'admin.fonts.slot.dhivehi.hint', sample: 'ދިވެހި ބަސް މިތާނަ ލިޔެވޭނެ', dir: 'rtl' },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface StyleDraft {
  sizePercent: number;
  lineHeight: string;
}

const DEFAULT_DRAFT: StyleDraft = { sizePercent: 100, lineHeight: '' };

function draftsFromSettings(settings: SiteSettings): Partial<Record<FontSlot, StyleDraft>> {
  const styles: FontStyles = settings.fontStyles ?? {};
  return Object.fromEntries(
    SLOTS.map(({ slot }) => [
      slot,
      {
        sizePercent: styles[slot]?.sizePercent ?? 100,
        lineHeight: styles[slot]?.lineHeight == null ? '' : String(styles[slot]?.lineHeight),
      },
    ])
  ) as Partial<Record<FontSlot, StyleDraft>>;
}

function slotPreviewStyle(slot: FontSlot): React.CSSProperties {
  const family =
    slot === 'title' ? "var(--font-title, 'Plus Jakarta Sans')" :
    slot === 'subtitle' ? "var(--font-subtitle, 'Plus Jakarta Sans')" :
    slot === 'heading' ? "var(--font-heading, 'Plus Jakarta Sans')" :
    slot === 'body' ? "var(--font-body, 'Inter')" :
    "var(--font-dhivehi, 'Noto Sans Thaana')";
  return { fontFamily: family };
}

export function BrandFontsPanel({
  onSettingsChanged,
}: {
  onSettingsChanged: (settings: SiteSettings) => void;
}) {
  const { t } = useLang();
  const [fonts, setFonts] = useState<BrandFonts>({});
  const [savedStyles, setSavedStyles] = useState<FontStyles>({});
  const [drafts, setDrafts] = useState<Partial<Record<FontSlot, StyleDraft>>>({});
  const [ready, setReady] = useState(false);
  const [busySlot, setBusySlot] = useState<FontSlot | null>(null);
  const [busyStyleSlot, setBusyStyleSlot] = useState<FontSlot | null>(null);
  const [files, setFiles] = useState<Partial<Record<FontSlot, File | null>>>({});
  const [errors, setErrors] = useState<Partial<Record<FontSlot, string | null>>>({});
  const [notices, setNotices] = useState<Partial<Record<FontSlot, string | null>>>({});
  const inputs = useRef<Partial<Record<FontSlot, HTMLInputElement | null>>>({});

  useEffect(() => {
    let active = true;
    fetchSettings()
      .then((settings) => {
        if (!active) return;
        setFonts(settings.fonts ?? (settings.dhivehiFont ? { dhivehi: settings.dhivehiFont } : {}));
        setSavedStyles(settings.fontStyles ?? {});
        setDrafts(draftsFromSettings(settings));
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => { active = false; };
  }, []);

  const setFile = (slot: FontSlot, file: File | null) => setFiles((c) => ({ ...c, [slot]: file }));
  const setError = (slot: FontSlot, msg: string | null) => setErrors((c) => ({ ...c, [slot]: msg }));
  const setNotice = (slot: FontSlot, msg: string | null) => setNotices((c) => ({ ...c, [slot]: msg }));

  const applySettings = (settings: SiteSettings) => {
    setFonts(settings.fonts ?? {});
    setSavedStyles(settings.fontStyles ?? {});
    setDrafts(draftsFromSettings(settings));
    onSettingsChanged(settings);
  };

  const setDraft = (slot: FontSlot, patch: Partial<StyleDraft>) => {
    setError(slot, null);
    setNotice(slot, null);
    setDrafts((c) => ({ ...c, [slot]: { ...(c[slot] ?? DEFAULT_DRAFT), ...patch } }));
  };

  const saveStyle = async (slot: FontSlot) => {
    const draft = drafts[slot] ?? DEFAULT_DRAFT;
    const raw = draft.lineHeight.trim();
    const lineHeight = raw === '' ? null : Number(raw);
    if (lineHeight !== null && (!Number.isFinite(lineHeight) || lineHeight < 0.8 || lineHeight > 2.5)) {
      setError(slot, t('admin.fonts.errorLineHeight'));
      return;
    }
    setBusyStyleSlot(slot);
    setError(slot, null);
    setNotice(slot, null);
    try {
      const settings = await adminApi.fonts.saveStyle(slot, { sizePercent: draft.sizePercent, lineHeight });
      applySettings(settings);
      setNotice(slot, t('admin.fonts.styleSaved'));
    } catch (err) {
      setError(slot, errorMessage(err));
    } finally {
      setBusyStyleSlot(null);
    }
  };

  const resetStyle = async (slot: FontSlot) => {
    if (!window.confirm(t('admin.fonts.resetConfirm'))) return;
    setBusyStyleSlot(slot);
    setError(slot, null);
    setNotice(slot, null);
    try {
      const settings = await adminApi.fonts.saveStyle(slot, { sizePercent: 100, lineHeight: null });
      applySettings(settings);
      setNotice(slot, t('admin.fonts.styleSaved'));
    } catch (err) {
      setError(slot, errorMessage(err));
    } finally {
      setBusyStyleSlot(null);
    }
  };

  const clearInput = (slot: FontSlot) => {
    setFile(slot, null);
    const el = inputs.current[slot];
    if (el) el.value = '';
  };

  const choose = (slot: FontSlot, picked: File | null) => {
    setError(slot, null);
    setNotice(slot, null);
    if (!picked) { setFile(slot, null); return; }
    if (!VALID_NAME.test(picked.name)) { setError(slot, t('admin.fonts.errorType')); clearInput(slot); return; }
    if (picked.size > MAX_BYTES) { setError(slot, t('admin.fonts.errorSize')); clearInput(slot); return; }
    setFile(slot, picked);
  };

  const upload = async (slot: FontSlot) => {
    const file = files[slot];
    if (!file) return;
    setBusySlot(slot);
    setError(slot, null);
    setNotice(slot, null);
    try {
      const settings = await adminApi.fonts.upload(slot, file);
      applySettings(settings);
      clearInput(slot);
      setNotice(slot, t('admin.fonts.uploaded'));
    } catch (err) {
      setError(slot, errorMessage(err));
    } finally {
      setBusySlot(null);
    }
  };

  const remove = async (slot: FontSlot) => {
    if (!window.confirm(t('admin.fonts.removeConfirm'))) return;
    setBusySlot(slot);
    setError(slot, null);
    setNotice(slot, null);
    try {
      const settings = await adminApi.fonts.remove(slot);
      applySettings(settings);
      clearInput(slot);
      setNotice(slot, t('admin.fonts.removed'));
    } catch (err) {
      setError(slot, errorMessage(err));
    } finally {
      setBusySlot(null);
    }
  };

  return (
    <section className="mt-6 space-y-4">
      <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <h2 className="font-display text-lg font-bold text-ink-900">{t('admin.fonts.title')}</h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-500">{t('admin.fonts.subtitle')}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {SLOTS.map(({ slot, labelKey, hintKey, sample, dir }) => {
          const current = fonts[slot];
          const file = files[slot] ?? null;
          const busy = busySlot === slot;
          const hasSavedStyle = Boolean(savedStyles[slot]);
          return (
            <div key={slot} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-ink-900">{t(labelKey as never)}</h3>
                  <p className="mt-0.5 text-xs text-ink-500">{t(hintKey as never)}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${current ? 'bg-primary-50 text-primary-700' : 'bg-ink-100 text-ink-500'}`}>
                  {current ? t('admin.fonts.current') : t('admin.fonts.default')}
                </span>
              </div>

              <div className="mt-3 rounded-xl border border-ink-100 bg-sand-50 px-3 py-2">
                <p className="text-[11px] text-ink-400">{t('admin.fonts.preview')}</p>
                <p dir={dir ?? 'ltr'} style={slotPreviewStyle(slot)} className={`mt-1 text-ink-900 ${slot === 'title' ? 'text-xl font-bold' : slot === 'subtitle' ? 'text-base' : slot === 'heading' ? 'text-base font-semibold' : 'text-sm'}`}>
                  {sample}
                </p>
                {ready && (
                  <p className="mt-1 text-[11px] text-ink-500">
                    {current ? <span dir="ltr" className="font-medium text-ink-700">{current.name}</span> : t('admin.fonts.default')}
                  </p>
                )}
              </div>

              <div className="mt-3 rounded-xl border border-ink-100 bg-sand-50 px-3 py-2.5">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor={`size-${slot}`} className="text-xs font-semibold text-ink-700">{t('admin.fonts.size')}</label>
                  <span dir="ltr" className="text-xs font-semibold tabular-nums text-primary-700">{(drafts[slot] ?? DEFAULT_DRAFT).sizePercent}%</span>
                </div>
                <input
                  id={`size-${slot}`}
                  type="range"
                  min={70}
                  max={160}
                  step={5}
                  value={(drafts[slot] ?? DEFAULT_DRAFT).sizePercent}
                  onChange={(e) => setDraft(slot, { sizePercent: Number(e.target.value) })}
                  className="mt-1 w-full accent-primary-700"
                />
                <div className="mt-2 flex items-center justify-between gap-3">
                  <label htmlFor={`lh-${slot}`} className="text-xs font-semibold text-ink-700">{t('admin.fonts.lineHeight')}</label>
                  <input
                    id={`lh-${slot}`}
                    type="number"
                    min={0.8}
                    max={2.5}
                    step={0.05}
                    value={(drafts[slot] ?? DEFAULT_DRAFT).lineHeight}
                    onChange={(e) => setDraft(slot, { lineHeight: e.target.value })}
                    placeholder="—"
                    className="w-24 rounded-lg border border-ink-200 bg-white px-2 py-1 text-right text-xs text-ink-800 outline-none focus:border-primary-400"
                  />
                </div>
                <p className="mt-1.5 text-[10px] leading-relaxed text-ink-400">{t('admin.fonts.sizeHint')} {t('admin.fonts.lineHeightHint')}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => saveStyle(slot)}
                    disabled={busyStyleSlot === slot}
                    className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-xs font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60"
                  >
                    {busyStyleSlot === slot ? t('admin.fonts.styleSaving') : t('admin.fonts.styleSave')}
                  </button>
                  <button
                    type="button"
                    onClick={() => resetStyle(slot)}
                    disabled={busyStyleSlot === slot}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50 disabled:opacity-60"
                  >
                    <RotateCcw size={13} />
                    {t('admin.fonts.styleReset')}
                  </button>
                </div>
              </div>

              <div className="mt-3">
                <div className="flex items-center gap-2 rounded-xl border border-ink-200 bg-white px-3 py-2 shadow-sm">
                  <button type="button" onClick={() => inputs.current[slot]?.click()} className="shrink-0 rounded-full bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-100">
                    {t('admin.fonts.choose')}
                  </button>
                  <span className="min-w-0 flex-1 truncate text-xs text-ink-600" dir="ltr">
                    {file ? `${file.name} (${formatBytes(file.size)})` : t('admin.fonts.noFile')}
                  </span>
                </div>
                <input ref={(el) => { inputs.current[slot] = el; }} type="file" accept={ACCEPT} onChange={(e) => choose(slot, e.target.files?.[0] ?? null)} className="sr-only" />
                <p className="mt-1 text-[10px] text-ink-400">{t('admin.fonts.formats')}</p>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => upload(slot)} disabled={!file || busy} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-xs font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">
                  <Upload size={13} />
                  {busy ? t('admin.fonts.uploading') : t('admin.fonts.upload')}
                </button>
                {(current || hasSavedStyle) && (
                  <button type="button" onClick={() => remove(slot)} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50 disabled:opacity-60">
                    <RotateCcw size={13} />
                    {t('admin.fonts.remove')}
                  </button>
                )}
              </div>

              {errors[slot] && <p className="mt-2 rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-xs text-danger-700">{errors[slot]}</p>}
              {notices[slot] && !errors[slot] && <p className="mt-2 rounded-xl border border-success-200 bg-success-50 px-3 py-2 text-xs text-success-700">{notices[slot]}</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
