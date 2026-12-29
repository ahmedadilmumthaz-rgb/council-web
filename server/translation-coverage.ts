// Calculates actual bilingual coverage across the main content and settings
// areas. A field counts when at least one language is filled; it is complete
// for English/Dhivehi when that language is filled.

import { prisma } from './prisma';

export interface CoverageModule {
  key: string;
  label: string;
  total: number;
  en: number;
  dv: number;
  enPercent: number;
  dvPercent: number;
}

export interface TranslationCoverage {
  total: number;
  en: number;
  dv: number;
  enPercent: number;
  dvPercent: number;
  modules: CoverageModule[];
}

type Pair = [string | null | undefined, string | null | undefined];

function percent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 100;
}

class Tally {
  total = 0;
  en = 0;
  dv = 0;

  add(pairs: Pair[]): void {
    for (const [rawEn, rawDv] of pairs) {
      const en = (rawEn ?? '').trim();
      const dv = (rawDv ?? '').trim();
      if (!en && !dv) continue;
      this.total += 1;
      if (en) this.en += 1;
      if (dv) this.dv += 1;
    }
  }

  addField(en: string | null | undefined, dv: string | null | undefined): void {
    this.add([[en, dv]]);
  }
}

export async function getTranslationCoverage(): Promise<TranslationCoverage> {
  const tally = new Tally();
  const modules: CoverageModule[] = [];

  const finish = (key: string, label: string, moduleTally: Tally) => {
    modules.push({
      key,
      label,
      total: moduleTally.total,
      en: moduleTally.en,
      dv: moduleTally.dv,
      enPercent: percent(moduleTally.en, moduleTally.total),
      dvPercent: percent(moduleTally.dv, moduleTally.total),
    });
    tally.total += moduleTally.total;
    tally.en += moduleTally.en;
    tally.dv += moduleTally.dv;
  };

  {
    const t = new Tally();
    const rows = await prisma.publication.findMany({
      select: { titleEn: true, titleDv: true, summaryEn: true, summaryDv: true, bodyEn: true, bodyDv: true },
    });
    for (const row of rows) {
      t.add([
        [row.titleEn, row.titleDv],
        [row.summaryEn, row.summaryDv],
        [row.bodyEn, row.bodyDv],
      ]);
    }
    finish('publications', 'Publications', t);
  }

  {
    const t = new Tally();
    const rows = await prisma.announcement.findMany({
      select: { titleEn: true, titleDv: true, summaryEn: true, summaryDv: true, bodyEn: true, bodyDv: true },
    });
    for (const row of rows) {
      t.add([
        [row.titleEn, row.titleDv],
        [row.summaryEn, row.summaryDv],
        [row.bodyEn, row.bodyDv],
      ]);
    }
    finish('announcements', 'Announcements', t);
  }

  {
    const t = new Tally();
    const rows = await prisma.newsArticle.findMany({
      select: { titleEn: true, titleDv: true, summaryEn: true, summaryDv: true, bodyEn: true, bodyDv: true },
    });
    for (const row of rows) {
      t.add([
        [row.titleEn, row.titleDv],
        [row.summaryEn, row.summaryDv],
        [row.bodyEn, row.bodyDv],
      ]);
    }
    finish('news', 'News', t);
  }

  {
    const t = new Tally();
    const rows = await prisma.event.findMany({ select: { titleEn: true, titleDv: true, descriptionEn: true, descriptionDv: true } });
    for (const row of rows) t.add([[row.titleEn, row.titleDv], [row.descriptionEn, row.descriptionDv]]);
    finish('events', 'Events', t);
  }

  {
    const t = new Tally();
    const rows = await prisma.service.findMany({
      select: {
        nameEn: true, nameDv: true, descriptionEn: true, descriptionDv: true,
        eligibilityEn: true, eligibilityDv: true, requiredDocumentsEn: true, requiredDocumentsDv: true,
        procedureEn: true, procedureDv: true, feesEn: true, feesDv: true,
        processingTimeEn: true, processingTimeDv: true, departmentEn: true, departmentDv: true,
      },
    });
    for (const row of rows) {
      t.add([
        [row.nameEn, row.nameDv],
        [row.descriptionEn, row.descriptionDv],
        [row.eligibilityEn, row.eligibilityDv],
        [row.requiredDocumentsEn, row.requiredDocumentsDv],
        [row.procedureEn, row.procedureDv],
        [row.feesEn, row.feesDv],
        [row.processingTimeEn, row.processingTimeDv],
        [row.departmentEn, row.departmentDv],
      ]);
    }
    finish('services', 'Services', t);
  }

  {
    const t = new Tally();
    const rows = await prisma.gallery.findMany({
      select: { titleEn: true, titleDv: true, descriptionEn: true, descriptionDv: true },
    });
    for (const row of rows) t.add([[row.titleEn, row.titleDv], [row.descriptionEn, row.descriptionDv]]);
    const items = await prisma.galleryItem.findMany({ select: { captionEn: true, captionDv: true } });
    for (const item of items) t.add([[item.captionEn, item.captionDv]]);
    finish('galleries', 'Galleries', t);
  }

  {
    const t = new Tally();
    const rows = await prisma.project.findMany({
      select: { titleEn: true, titleDv: true, descriptionEn: true, descriptionDv: true, districtEn: true, districtDv: true, contractorEn: true, contractorDv: true },
    });
    for (const row of rows) {
      t.add([
        [row.titleEn, row.titleDv],
        [row.descriptionEn, row.descriptionDv],
        [row.districtEn, row.districtDv],
        [row.contractorEn, row.contractorDv],
      ]);
    }
    const milestones = await prisma.milestone.findMany({ select: { titleEn: true, titleDv: true } });
    for (const milestone of milestones) t.add([[milestone.titleEn, milestone.titleDv]]);
    finish('projects', 'Projects', t);
  }

  {
    const t = new Tally();
    const rows = await prisma.document.findMany({ select: { titleEn: true, titleDv: true, descriptionEn: true, descriptionDv: true } });
    for (const row of rows) t.add([[row.titleEn, row.titleDv], [row.descriptionEn, row.descriptionDv]]);
    finish('documents', 'Documents', t);
  }

  {
    const t = new Tally();
    const rows = await prisma.report.findMany({ select: { titleEn: true, titleDv: true, summaryEn: true, summaryDv: true } });
    for (const row of rows) t.add([[row.titleEn, row.titleDv], [row.summaryEn, row.summaryDv]]);
    finish('reports', 'Reports', t);
  }

  {
    const t = new Tally();
    const rows = await prisma.person.findMany({ select: { nameEn: true, nameDv: true, titleEn: true, titleDv: true, biographyEn: true, biographyDv: true } });
    for (const row of rows) {
      t.add([
        [row.nameEn, row.nameDv],
        [row.titleEn, row.titleDv],
        [row.biographyEn, row.biographyDv],
      ]);
    }
    finish('people', 'People', t);
  }

  {
    const t = new Tally();
    const rows = await prisma.committee.findMany({ select: { nameEn: true, nameDv: true, descriptionEn: true, descriptionDv: true } });
    for (const row of rows) t.add([[row.nameEn, row.nameDv], [row.descriptionEn, row.descriptionDv]]);
    finish('committees', 'Committees', t);
  }

  {
    const t = new Tally();
    const sittings = await prisma.sitting.findMany({ select: { titleEn: true, titleDv: true, descriptionEn: true, descriptionDv: true } });
    for (const row of sittings) t.add([[row.titleEn, row.titleDv], [row.descriptionEn, row.descriptionDv]]);
    const resolutions = await prisma.resolution.findMany({ select: { titleEn: true, titleDv: true, descriptionEn: true, descriptionDv: true } });
    for (const row of resolutions) t.add([[row.titleEn, row.titleDv], [row.descriptionEn, row.descriptionDv]]);
    finish('governance', 'Sittings & resolutions', t);
  }

  {
    const t = new Tally();
    const units = await prisma.organisationUnit.findMany({ select: { nameEn: true, nameDv: true, descriptionEn: true, descriptionDv: true } });
    for (const row of units) t.add([[row.nameEn, row.nameDv], [row.descriptionEn, row.descriptionDv]]);
    const positions = await prisma.organisationPosition.findMany({ select: { titleEn: true, titleDv: true, descriptionEn: true, descriptionDv: true } });
    for (const row of positions) t.add([[row.titleEn, row.titleDv], [row.descriptionEn, row.descriptionDv]]);
    finish('organisation', 'Organisation structure', t);
  }

  {
    const t = new Tally();
    const nav = await prisma.navItem.findMany({ select: { labelEn: true, labelDv: true } });
    for (const row of nav) t.add([[row.labelEn, row.labelDv]]);
    finish('navigation', 'Navigation', t);
  }

  {
    const t = new Tally();
    const texts = await prisma.pageText.findMany({ select: { valueEn: true, valueDv: true } });
    for (const row of texts) t.add([[row.valueEn, row.valueDv]]);
    finish('pages', 'Page copy', t);
  }

  {
    const t = new Tally();
    const row = await prisma.siteSetting.findUnique({ where: { id: 'site' } });
    if (row) {
      t.add([
        [row.siteNameEn, row.siteNameDv],
        [row.taglineEn, row.taglineDv],
        [row.officeNameEn, row.officeNameDv],
        [row.addressEn, row.addressDv],
        [row.hoursEn, row.hoursDv],
        [row.footerBlurbEn, row.footerBlurbDv],
      ]);
    }
    finish('settings', 'Site settings', t);
  }

  return {
    total: tally.total,
    en: tally.en,
    dv: tally.dv,
    enPercent: percent(tally.en, tally.total),
    dvPercent: percent(tally.dv, tally.total),
    modules,
  };
}
