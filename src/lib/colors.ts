// Applies the staff-chosen brand colors as CSS variables on <html>. Tailwind's
// `primary` and `accent` palettes read these variables (see tailwind.config.js),
// so setting a color restyles the whole site; clearing it restores the built-in
// palette from index.css.

type Rgb = [number, number, number];

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

// How far each shade moves from the chosen colour towards white (negative) or
// black (positive). The chosen primary lands on shade 700 (buttons, links,
// dark headers), the chosen secondary on shade 500 of the accent palette.
const PRIMARY_MIX: Record<string, number> = {
  50: -0.95,
  100: -0.89,
  200: -0.77,
  300: -0.61,
  400: -0.45,
  500: -0.3,
  600: -0.15,
  700: 0,
  800: 0.18,
  900: 0.38,
  950: 0.62,
};

const ACCENT_MIX: Record<string, number> = {
  50: -0.94,
  100: -0.85,
  200: -0.68,
  300: -0.42,
  400: -0.2,
  500: 0,
  600: 0.14,
  700: 0.28,
  800: 0.44,
  900: 0.58,
};

/** `#abc` / `#aabbcc` → `#aabbcc`, or null when the text is not a hex color. */
export function normalizeHex(value: string | null | undefined): string | null {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((value ?? '').trim());
  if (!match) return null;
  const hex = match[1].length === 3 ? match[1].replace(/./g, (char) => char + char) : match[1];
  return `#${hex.toLowerCase()}`;
}

function parseHex(hex: string): Rgb {
  return [Number.parseInt(hex.slice(1, 3), 16), Number.parseInt(hex.slice(3, 5), 16), Number.parseInt(hex.slice(5, 7), 16)];
}

function mix(from: Rgb, to: Rgb, amount: number): string {
  return from.map((value, index) => Math.round(value + (to[index] - value) * amount)).join(' ');
}

function applyScale(root: HTMLElement, prefix: string, hex: string | null, shades: Record<string, number>): void {
  for (const [shade, amount] of Object.entries(shades)) {
    const name = `${prefix}-${shade}`;
    if (!hex) {
      root.style.removeProperty(name);
      continue;
    }
    const base = parseHex(hex);
    root.style.setProperty(name, amount < 0 ? mix(base, WHITE, -amount) : mix(base, BLACK, amount));
  }
}

/** Pass empty strings to restore the default palette. */
export function applyBrandColors(colors: { primary?: string; secondary?: string } | null | undefined): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  applyScale(root, '--color-primary', normalizeHex(colors?.primary), PRIMARY_MIX);
  applyScale(root, '--color-accent', normalizeHex(colors?.secondary), ACCENT_MIX);
}
