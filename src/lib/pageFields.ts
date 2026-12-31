import type { StringKey } from './strings';
import type { PageName } from './types';

export interface PageFieldDef {
  /** Translation key in strings.ts; doubles as the stored override key. */
  key: string;
  labelKey: StringKey;
  labelVars?: Record<string, string | number>;
  multiline?: boolean;
  rows?: number;
  /** Special editor: image URL picker/upload or website-page selector. */
  kind?: 'image' | 'href';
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
        { key: 'about.subtitle', labelKey: 'admin.page.field.subheading', multiline: true, rows: 2 },
        { key: 'about.councilName', labelKey: 'admin.page.field.councilName' },
      ],
    },
    {
      id: 'layout',
      titleKey: 'admin.page.section.aboutLayout',
      fields: [{ key: 'about.sections.config', labelKey: 'admin.page.field.sectionControls' }],
    },
    {
      id: 'intro',
      titleKey: 'admin.page.section.aboutIntro',
      fields: [
        { key: 'about.intro.title', labelKey: 'admin.page.field.heading' },
        { key: 'about.intro.image', labelKey: 'admin.page.field.image', kind: 'image' },
        ...[1, 2, 3, 4].map(
          (n): PageFieldDef => ({
            key: `about.intro.p${n}`,
            labelKey: 'admin.page.field.paragraph',
            labelVars: { n },
            multiline: true,
            rows: 4,
          })
        ),
      ],
    },
    {
      id: 'island',
      titleKey: 'admin.page.section.aboutIsland',
      fields: [
        { key: 'about.island.title', labelKey: 'admin.page.field.heading' },
        { key: 'about.island.subtitle', labelKey: 'admin.page.field.subheading', multiline: true, rows: 2 },
        { key: 'about.island.image', labelKey: 'admin.page.field.image', kind: 'image' },
        ...[1, 2, 3].map(
          (n): PageFieldDef => ({
            key: `about.island.p${n}`,
            labelKey: 'admin.page.field.paragraph',
            labelVars: { n },
            multiline: true,
            rows: 4,
          })
        ),
        { key: 'about.island.statsCta', labelKey: 'admin.page.field.cta' },
      ],
    },
    {
      id: 'purpose',
      titleKey: 'admin.page.section.aboutPurpose',
      fields: [
        { key: 'about.purpose.title', labelKey: 'admin.page.field.heading' },
        { key: 'about.vision.title', labelKey: 'admin.page.field.visionHeading' },
        { key: 'about.vision.body', labelKey: 'admin.page.field.visionText', multiline: true, rows: 3 },
        { key: 'about.mission.title', labelKey: 'admin.page.field.missionHeading' },
        { key: 'about.mission.body', labelKey: 'admin.page.field.missionText', multiline: true, rows: 3 },
        { key: 'about.values.title', labelKey: 'admin.page.field.valuesHeading' },
        { key: 'about.values.intro', labelKey: 'admin.page.field.sectionBody', multiline: true, rows: 2 },
        ...[1, 2, 3, 4].flatMap((n): PageFieldDef[] => [
          { key: `about.value.${n}.title`, labelKey: 'admin.page.field.valueTitle', labelVars: { n } },
          {
            key: `about.value.${n}.body`,
            labelKey: 'admin.page.field.valueBody',
            labelVars: { n },
            multiline: true,
            rows: 2,
          },
        ]),
      ],
    },
    {
      id: 'responsibilities',
      titleKey: 'admin.page.section.aboutResponsibilities',
      fields: [
        { key: 'about.responsibilities.title', labelKey: 'admin.page.field.heading' },
        { key: 'about.responsibilities.intro', labelKey: 'admin.page.field.sectionBody', multiline: true, rows: 2 },
        ...[1, 2, 3, 4, 5, 6].flatMap((n): PageFieldDef[] => [
          { key: `about.responsibility.${n}.title`, labelKey: 'admin.page.field.responsibilityTitle', labelVars: { n } },
          {
            key: `about.responsibility.${n}.body`,
            labelKey: 'admin.page.field.responsibilityBody',
            labelVars: { n },
            multiline: true,
            rows: 2,
          },
        ]),
      ],
    },
    {
      id: 'council',
      titleKey: 'admin.page.section.aboutCouncil',
      fields: [
        { key: 'about.council.title', labelKey: 'admin.page.field.heading' },
        { key: 'about.council.body', labelKey: 'admin.page.field.sectionBody', multiline: true, rows: 3 },
        { key: 'about.council.cta', labelKey: 'admin.page.field.cta' },
        { key: 'about.council.committeesTitle', labelKey: 'admin.page.field.committeesHeading' },
        { key: 'about.council.committeesCta', labelKey: 'admin.page.field.cta' },
        { key: 'about.council.image', labelKey: 'admin.page.field.image', kind: 'image' },
      ],
    },
    {
      id: 'secretariat',
      titleKey: 'admin.page.section.aboutSecretariat',
      fields: [
        { key: 'about.secretariat.title', labelKey: 'admin.page.field.heading' },
        { key: 'about.secretariat.body', labelKey: 'admin.page.field.sectionBody', multiline: true, rows: 3 },
        { key: 'about.secretariat.cta', labelKey: 'admin.page.field.cta' },
        { key: 'about.secretariat.image', labelKey: 'admin.page.field.image', kind: 'image' },
      ],
    },
    {
      id: 'commitment',
      titleKey: 'admin.page.section.aboutCommitment',
      fields: [
        { key: 'about.commitment.title', labelKey: 'admin.page.field.heading' },
        { key: 'about.commitment.body', labelKey: 'admin.page.field.commitmentText', multiline: true, rows: 4 },
        ...[1, 2, 3, 4].map(
          (n): PageFieldDef => ({
            key: `about.commitment.point.${n}`,
            labelKey: 'admin.page.field.commitmentPoint',
            labelVars: { n },
          })
        ),
        { key: 'about.commitment.image', labelKey: 'admin.page.field.image', kind: 'image' },
      ],
    },
    {
      id: 'links',
      titleKey: 'admin.page.section.aboutLinks',
      fields: [
        { key: 'about.links.title', labelKey: 'admin.page.field.heading' },
        ...[1, 2, 3, 4].flatMap((n): PageFieldDef[] => [
          { key: `about.link.${n}.label`, labelKey: 'admin.page.field.linkLabel', labelVars: { n } },
          {
            key: `about.link.${n}.href`,
            labelKey: 'admin.page.field.linkTarget',
            labelVars: { n },
            kind: 'href',
          },
        ]),
      ],
    },
  ],
};
