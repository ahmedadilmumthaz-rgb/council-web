import type { StringKey } from './strings';
import type { PageContent } from './types';
import type { Lang } from './i18n';

/**
 * Returns the editor's stored copy for a key, or the bundled translation when
 * nothing has been saved (or the saved value is blank).
 */
export function pageCopy(
  content: PageContent,
  lang: Lang,
  t: (key: StringKey) => string,
  key: StringKey
): string {
  const entry = content[key];
  if (!entry) return t(key);

  // Each language falls back to its own built-in string, so a half-translated
  // override never leaks English onto the Dhivehi site (or vice versa).
  const value = (lang === 'dv' ? entry.dv : entry.en).trim();
  return value.length > 0 ? value : t(key);
}
