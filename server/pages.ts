// Editable copy for the public Home and About pages. The keys double as the
// translation keys in src/lib/strings.ts, so a missing or blank row falls back
// to the bundled wording. Keep PAGE_FIELDS in sync with src/lib/pageFields.ts.
export const PAGE_KEYS = ['home', 'about'] as const;
export type PageName = (typeof PAGE_KEYS)[number];

export const MAX_PAGE_TEXT = 4000;

export const PAGE_FIELDS: Record<PageName, readonly string[]> = {
  home: [
    'home.badge',
    'home.title',
    'home.subtitle',
    'home.heroAlt',
    'home.browse',
    'home.projects',
    'home.stat.islands',
    'home.stat.islands.value',
    'home.stat.delivered',
    'home.stat.delivered.value',
    'home.stat.records',
    'home.stat.records.value',
    'home.latest.title',
    'home.latest.subtitle',
    'home.latest.viewAll',
    'home.works.title',
    'home.works.subtitle',
    'home.works.fullRegister',
    'home.consultation.badge',
    'home.consultation.cta',
  ],
  about: [
    'about.title',
    'about.subtitle',
    'about.p1',
    'about.p2',
    'about.gazette.title',
    'about.gazette.body',
    'about.works.title',
    'about.works.body',
    'about.honest.title',
    'about.honest.body',
    'about.corrections',
  ],
};

export function isPageName(value: string): value is PageName {
  return (PAGE_KEYS as readonly string[]).includes(value);
}
