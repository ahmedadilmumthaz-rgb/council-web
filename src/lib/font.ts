import type { BrandFonts, FontAsset, FontSlot, FontStyles, SiteSettings } from './types';

const STYLE_ID = 'gazette-brand-font-faces';

const SLOT_FAMILY: Record<string, string> = {
  title: 'Gazette Title',
  subtitle: 'Gazette Subtitle',
  heading: 'Gazette Heading',
  body: 'Gazette Body',
  dhivehi: 'Gazette Custom Dhivehi',
};

const SLOT_VAR: Record<string, string> = {
  title: '--font-title',
  subtitle: '--font-subtitle',
  heading: '--font-heading',
  body: '--font-body',
  dhivehi: '--font-dhivehi',
};

const STYLE_SLOTS: FontSlot[] = ['title', 'subtitle', 'heading', 'body', 'dhivehi'];

function cssFormat(url: string): string {
  const clean = url.split('?')[0].toLowerCase();
  if (clean.endsWith('.woff2')) return 'woff2';
  if (clean.endsWith('.woff')) return 'woff';
  if (clean.endsWith('.otf')) return 'opentype';
  return 'truetype';
}

function escapeCss(value: string): string {
  return value.replace(/['\\\n\r]/g, '');
}

function applyFonts(fonts: BrandFonts, styles: FontStyles = {}): void {
  if (typeof document === 'undefined') return;
  document.getElementById(STYLE_ID)?.remove();
  const root = document.documentElement;

  const rules: string[] = [];
  (Object.keys(SLOT_FAMILY) as Array<keyof typeof SLOT_FAMILY>).forEach((slot) => {
    const family = SLOT_FAMILY[slot];
    const variable = SLOT_VAR[slot];
    const asset = fonts[slot as keyof BrandFonts];
    if (!asset) {
      if (slot === 'dhivehi') root.style.setProperty(variable, "'Noto Sans Thaana'");
      else root.style.removeProperty(variable);
      return;
    }
    rules.push(
      "@font-face{font-family:'" + family + "';src:url('" + escapeCss(asset.url) + "') format('" + cssFormat(asset.url) + "');font-weight:100 900;font-style:normal;font-display:swap;}"
    );
    root.style.setProperty(variable, "'" + family + "'");
  });

  STYLE_SLOTS.forEach((slot) => {
    const style = styles[slot];
    const scaleVar = `--scale-${slot}`;
    const lineHeightVar = `--lh-${slot}`;
    if (style && style.sizePercent !== 100) {
      const scale = style.sizePercent / 100;
      root.style.setProperty(scaleVar, String(scale));
      if (slot === 'body') {
        root.style.setProperty('--root-font-size', `${(16 * scale).toFixed(2)}px`);
      }
    } else {
      root.style.removeProperty(scaleVar);
      if (slot === 'body') root.style.removeProperty('--root-font-size');
    }
    if (style && typeof style.lineHeight === 'number') {
      root.style.setProperty(lineHeightVar, String(style.lineHeight));
      if (slot === 'title') root.style.setProperty('--lh-title-hero', String(style.lineHeight));
    } else {
      root.style.removeProperty(lineHeightVar);
      if (slot === 'title') root.style.removeProperty('--lh-title-hero');
    }
  });

  if (rules.length > 0) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = rules.join('\n');
    document.head.appendChild(style);
  }
}

export function applyBrandFonts(fonts: BrandFonts): void {
  applyFonts(fonts);
}

/** Back-compat: apply a single dhivehi font (used by older callers). */
export function applyDhivehiFont(font: FontAsset | null): void {
  applyFonts(font ? { dhivehi: font } : {});
}

export function applySiteFonts(settings: Pick<SiteSettings, 'fonts' | 'fontStyles' | 'dhivehiFont'>): void {
  const fonts: BrandFonts = { ...(settings.fonts ?? {}) };
  if (!fonts.dhivehi && settings.dhivehiFont) fonts.dhivehi = settings.dhivehiFont;
  applyFonts(fonts, settings.fontStyles ?? {});
}
