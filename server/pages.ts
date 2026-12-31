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
    'about.councilName',
    'about.sections.config',
    'about.intro.title',
    'about.intro.image',
    'about.intro.p1',
    'about.intro.p2',
    'about.intro.p3',
    'about.intro.p4',
    'about.island.title',
    'about.island.subtitle',
    'about.island.image',
    'about.island.p1',
    'about.island.p2',
    'about.island.p3',
    'about.island.statsCta',
    'about.purpose.title',
    'about.vision.title',
    'about.vision.body',
    'about.mission.title',
    'about.mission.body',
    'about.values.title',
    'about.values.intro',
    ...[1, 2, 3, 4].flatMap((n) => [`about.value.${n}.title`, `about.value.${n}.body`]),
    'about.responsibilities.title',
    'about.responsibilities.intro',
    ...[1, 2, 3, 4, 5, 6].flatMap((n) => [
      `about.responsibility.${n}.title`,
      `about.responsibility.${n}.body`,
    ]),
    'about.council.title',
    'about.council.body',
    'about.council.cta',
    'about.council.committeesTitle',
    'about.council.committeesCta',
    'about.council.image',
    'about.secretariat.title',
    'about.secretariat.body',
    'about.secretariat.cta',
    'about.secretariat.image',
    'about.commitment.title',
    'about.commitment.body',
    ...[1, 2, 3, 4].map((n) => `about.commitment.point.${n}`),
    'about.commitment.image',
    'about.links.title',
    ...[1, 2, 3, 4].flatMap((n) => [`about.link.${n}.label`, `about.link.${n}.href`]),
  ],
};

export function isPageName(value: string): value is PageName {
  return (PAGE_KEYS as readonly string[]).includes(value);
}
