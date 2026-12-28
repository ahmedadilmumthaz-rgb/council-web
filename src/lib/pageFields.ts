import type { StringKey } from './strings';
import type { PageName } from './types';

export interface PageFieldDef {
  /** Translation key in strings.ts; doubles as the stored override key. */
  key: string;
  labelKey: StringKey;
  labelVars?: Record<string, string | number>;
  multiline?: boolean;
  rows?: number;
}

export interface PageSectionDef {
  id: string;
  titleKey: StringKey;
  fields: PageFieldDef[];
}

// Keep in sync with PAGE_FIELDS in server/pages.ts; the API rejects unknown
// keys so a mismatch fails loudly instead of silently dropping copy.
export const PAGE_SECTIONS: Record<PageName, PageSectionDef[]> = {
  home: [
    {
      id: 'hero',
      titleKey: 'admin.page.section.hero',
      fields: [
        { key: 'home.badge', labelKey: 'admin.page.field.badge' },
        { key: 'home.title', labelKey: 'admin.page.field.heading' },
        { key: 'home.subtitle', labelKey: 'admin.page.field.subheading', multiline: true, rows: 3 },
        { key: 'home.heroAlt', labelKey: 'admin.page.field.alt' },
        { key: 'home.browse', labelKey: 'admin.page.field.primaryButton' },
        { key: 'home.projects', labelKey: 'admin.page.field.secondaryButton' },
      ],
    },
    {
      id: 'stats',
      titleKey: 'admin.page.section.stats',
      fields: [
        {
          key: 'home.stat.islands',
          labelKey: 'admin.page.field.statLabel',
          labelVars: { n: 1 },
        },
        {
          key: 'home.stat.islands.value',
          labelKey: 'admin.page.field.statValue',
          labelVars: { n: 1 },
        },
        {
          key: 'home.stat.delivered',
          labelKey: 'admin.page.field.statLabel',
          labelVars: { n: 2 },
        },
        {
          key: 'home.stat.delivered.value',
          labelKey: 'admin.page.field.statValue',
          labelVars: { n: 2 },
        },
        {
          key: 'home.stat.records',
          labelKey: 'admin.page.field.statLabel',
          labelVars: { n: 3 },
        },
        {
          key: 'home.stat.records.value',
          labelKey: 'admin.page.field.statValue',
          labelVars: { n: 3 },
        },
      ],
    },
    {
      id: 'latest',
      titleKey: 'admin.page.section.latest',
      fields: [
        { key: 'home.latest.title', labelKey: 'admin.page.field.heading' },
        {
          key: 'home.latest.subtitle',
          labelKey: 'admin.page.field.subheading',
          multiline: true,
          rows: 2,
        },
        { key: 'home.latest.viewAll', labelKey: 'admin.page.field.link' },
      ],
    },
    {
      id: 'works',
      titleKey: 'admin.page.section.works',
      fields: [
        { key: 'home.works.title', labelKey: 'admin.page.field.heading' },
        {
          key: 'home.works.subtitle',
          labelKey: 'admin.page.field.subheading',
          multiline: true,
          rows: 2,
        },
        { key: 'home.works.fullRegister', labelKey: 'admin.page.field.link' },
      ],
    },
    {
      id: 'consultation',
      titleKey: 'admin.page.section.consultation',
      fields: [
        { key: 'home.consultation.badge', labelKey: 'admin.page.field.badge' },
        { key: 'home.consultation.cta', labelKey: 'admin.page.field.button' },
      ],
    },
  ],
  about: [
    {
      id: 'header',
      titleKey: 'admin.page.section.aboutHeader',
      fields: [
        { key: 'about.title', labelKey: 'admin.page.field.heading' },
        { key: 'about.subtitle', labelKey: 'admin.page.field.subheading' },
      ],
    },
    {
      id: 'intro',
      titleKey: 'admin.page.section.aboutIntro',
      fields: [
        {
          key: 'about.p1',
          labelKey: 'admin.page.field.paragraph',
          labelVars: { n: 1 },
          multiline: true,
          rows: 5,
        },
        {
          key: 'about.p2',
          labelKey: 'admin.page.field.paragraph',
          labelVars: { n: 2 },
          multiline: true,
          rows: 5,
        },
      ],
    },
    {
      id: 'cards',
      titleKey: 'admin.page.section.aboutCards',
      fields: [
        { key: 'about.gazette.title', labelKey: 'admin.page.field.cardTitle', labelVars: { n: 1 } },
        {
          key: 'about.gazette.body',
          labelKey: 'admin.page.field.cardBody',
          labelVars: { n: 1 },
          multiline: true,
          rows: 3,
        },
        { key: 'about.works.title', labelKey: 'admin.page.field.cardTitle', labelVars: { n: 2 } },
        {
          key: 'about.works.body',
          labelKey: 'admin.page.field.cardBody',
          labelVars: { n: 2 },
          multiline: true,
          rows: 3,
        },
        { key: 'about.honest.title', labelKey: 'admin.page.field.cardTitle', labelVars: { n: 3 } },
        {
          key: 'about.honest.body',
          labelKey: 'admin.page.field.cardBody',
          labelVars: { n: 3 },
          multiline: true,
          rows: 3,
        },
      ],
    },
    {
      id: 'corrections',
      titleKey: 'admin.page.section.aboutCorrections',
      fields: [
        {
          key: 'about.corrections',
          labelKey: 'admin.page.field.notice',
          multiline: true,
          rows: 4,
        },
      ],
    },
  ],
};
