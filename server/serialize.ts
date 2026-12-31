import type { Announcement, AnnouncementAttachment,
  IslandStat,
  OrgUnit,
  SittingAttachment, Appointment, AuditLog, Committee, CommitteeMembership, Document, Event, FontStyle, FormSubmission, FormTemplate, Gallery, GalleryItem, MediaAsset, PageHero, Milestone, MilestoneImage, NavItem, NewsArticle, PageText, Permission, Person, Project, ProjectUpdate, Publication, PublicationAttachment, RegistrationForm, Report, Resolution, ResolutionUpdate, Role, Service, SiteFont, SiteSetting, Sitting, SittingAgendaItem, SittingAttendance, SocialLink, Term, User } from './generated/prisma/client';
import { fontUrl } from './fonts';
import { logoUrl } from './branding';
import { attachmentUrl } from './attachments';
import { mediaUrl } from './media';
import type { PageName } from './pages';
import { isFormOpen, type FormFieldDef } from './forms';

function toDateString(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

export function attachmentDto(row: PublicationAttachment | AnnouncementAttachment | SittingAttachment) {
  return {
    id: row.id,
    name: row.name,
    url: attachmentUrl(row.file),
    mimeType: row.mimeType,
    size: row.size,
  };
}

export function announcementDto(row: Announcement & { attachments?: AnnouncementAttachment[] }) {
  return {
    id: row.id,
    announcementNumber: row.announcementNumber,
    titleEn: row.titleEn,
    titleDv: row.titleDv,
    type: row.type,
    summaryEn: row.summaryEn,
    summaryDv: row.summaryDv,
    bodyEn: row.bodyEn,
    bodyDv: row.bodyDv,
    publishedDate: toDateString(row.publishedDate),
    deadline: toDateString(row.deadline),
    registrationDeadline: toDateString(row.registrationDeadline),
    tagsEn: row.tagsEn,
    tagsDv: row.tagsDv,
    attachments: (row.attachments || []).map(attachmentDto),
  };
}

export function publicationDto(row: Publication & { attachments?: PublicationAttachment[] }) {
  return {
    id: row.id,
    docNumber: row.docNumber,
    titleEn: row.titleEn,
    titleDv: row.titleDv,
    category: row.category,
    status: row.status,
    summaryEn: row.summaryEn,
    summaryDv: row.summaryDv,
    bodyEn: row.bodyEn,
    bodyDv: row.bodyDv,
    publishedDate: toDateString(row.publishedDate),
    effectiveDate: toDateString(row.effectiveDate),
    tagsEn: row.tagsEn,
    tagsDv: row.tagsDv,
    attachments: (row.attachments ?? []).map(attachmentDto),
  };
}

export function projectDto(row: Project & { coverMedia?: MediaAsset | null }) {
  return {
    id: row.id,
    reference: row.reference,
    titleEn: row.titleEn,
    titleDv: row.titleDv,
    sector: row.sector,
    districtEn: row.districtEn,
    districtDv: row.districtDv,
    contractorEn: row.contractorEn,
    contractorDv: row.contractorDv,
    awardAmount: Number(row.awardAmount),
    awardDate: toDateString(row.awardDate),
    dueDate: toDateString(row.dueDate),
    progress: row.progress,
    status: row.status,
    descriptionEn: row.descriptionEn,
    descriptionDv: row.descriptionDv,
    coverMediaId: row.coverMediaId ?? null,
    coverImageUrl: row.coverMedia ? mediaUrl(row.coverMedia.file) : null,
    coverImageAlt: row.coverMedia?.altText || row.coverMedia?.title || '',
  };
}

export function milestoneImageDto(row: MilestoneImage & { mediaAsset: MediaAsset }) {
  return {
    id: row.id,
    milestoneId: row.milestoneId,
    mediaAssetId: row.mediaAssetId,
    url: mediaUrl(row.mediaAsset.file),
    mimeType: row.mediaAsset.mimeType,
    title: row.mediaAsset.title,
    altText: row.altText || row.mediaAsset.altText || row.mediaAsset.title,
    captionEn: row.captionEn,
    captionDv: row.captionDv,
    sortOrder: row.sortOrder,
  };
}

export function milestoneDto(row: Milestone & { images?: (MilestoneImage & { mediaAsset: MediaAsset })[] }) {
  return {
    id: row.id,
    projectId: row.projectId,
    titleEn: row.titleEn,
    titleDv: row.titleDv,
    status: row.status,
    dueDate: toDateString(row.dueDate),
    sortOrder: row.sortOrder,
    images: (row.images ?? []).map(milestoneImageDto),
  };
}

export function navItemDto(row: NavItem) {
  return {
    id: row.id,
    key: row.key,
    labelEn: row.labelEn,
    labelDv: row.labelDv,
    href: row.href,
    external: row.external,
    isGroup: row.isGroup,
    parentId: row.parentId,
    visible: row.visible,
    sortOrder: row.sortOrder,
  };
}

export function galleryItemDto(row: GalleryItem & { mediaAsset: MediaAsset }) {
  return {
    id: row.id,
    mediaAssetId: row.mediaAssetId,
    url: mediaUrl(row.mediaAsset.file),
    kind: row.mediaAsset.kind,
    credit: row.mediaAsset.credit,
    captionEn: row.captionEn,
    captionDv: row.captionDv,
    altText: row.altText,
    sortOrder: row.sortOrder,
  };
}

export function galleryDto(row: Gallery & { items?: (GalleryItem & { mediaAsset: MediaAsset })[] }) {
  return {
    id: row.id,
    titleEn: row.titleEn,
    titleDv: row.titleDv,
    descriptionEn: row.descriptionEn,
    descriptionDv: row.descriptionDv,
    eventId: row.eventId,
    date: toDateString(row.date),
    isPublished: row.isPublished,
    sortOrder: row.sortOrder,
    items: (row.items ?? []).map(galleryItemDto),
  };
}

export function pageHeroDto(row: PageHero & { mediaAsset: MediaAsset | null }) {
  const { mediaAsset, updatedAt: _updatedAt, ...hero } = row;
  return { ...hero, imageUrl: mediaAsset ? mediaUrl(mediaAsset.file) : null };
}

export function serviceDto(row: Service) {
  return {
    id: row.id,
    nameEn: row.nameEn,
    nameDv: row.nameDv,
    descriptionEn: row.descriptionEn,
    descriptionDv: row.descriptionDv,
    eligibilityEn: row.eligibilityEn,
    eligibilityDv: row.eligibilityDv,
    requiredDocumentsEn: row.requiredDocumentsEn,
    requiredDocumentsDv: row.requiredDocumentsDv,
    procedureEn: row.procedureEn,
    procedureDv: row.procedureDv,
    feesEn: row.feesEn,
    feesDv: row.feesDv,
    processingTimeEn: row.processingTimeEn,
    processingTimeDv: row.processingTimeDv,
    departmentEn: row.departmentEn,
    departmentDv: row.departmentDv,
    contactEmail: row.contactEmail,
    contactPhone: row.contactPhone,
    onlineUrl: row.onlineUrl,
    isPublished: row.isPublished,
    sortOrder: row.sortOrder,
  };
}

export function eventDto(row: Event) {
  return {
    id: row.id,
    titleEn: row.titleEn,
    titleDv: row.titleDv,
    descriptionEn: row.descriptionEn,
    descriptionDv: row.descriptionDv,
    category: row.category,
    eventDate: toDateString(row.eventDate),
    startTime: row.startTime,
    endTime: row.endTime,
    location: row.location,
    isPublished: row.isPublished,
  };
}

export function projectUpdateDto(row: ProjectUpdate) {
  return {
    id: row.id,
    projectId: row.projectId,
    progress: row.progress,
    noteEn: row.noteEn,
    noteDv: row.noteDv,
    date: toDateString(row.date),
  };
}

export function reportDto(row: Report) {
  return {
    id: row.id,
    titleEn: row.titleEn,
    titleDv: row.titleDv,
    type: row.type,
    periodStart: toDateString(row.periodStart),
    periodEnd: toDateString(row.periodEnd),
    summaryEn: row.summaryEn,
    summaryDv: row.summaryDv,
    isPublished: row.isPublished,
    publishedDate: toDateString(row.publishedDate),
    file: row.file
      ? { name: row.fileName ?? 'Report', url: attachmentUrl(row.file), mimeType: row.mimeType ?? '', size: row.size ?? 0 }
      : null,
  };
}

export function mediaAssetDto(row: MediaAsset) {
  return {
    id: row.id,
    title: row.title,
    fileName: row.fileName,
    url: mediaUrl(row.file),
    mimeType: row.mimeType,
    size: row.size,
    kind: row.kind,
    altText: row.altText,
    caption: row.caption,
    credit: row.credit,
    createdAt: row.createdAt.toISOString(),
  };
}

export function documentDto(row: Document) {
  return {
    id: row.id,
    titleEn: row.titleEn,
    titleDv: row.titleDv,
    reference: row.reference,
    category: row.category,
    documentDate: toDateString(row.documentDate),
    descriptionEn: row.descriptionEn,
    descriptionDv: row.descriptionDv,
    visibility: row.visibility,
    file: row.file
      ? { name: row.fileName ?? 'Document', url: attachmentUrl(row.file), mimeType: row.mimeType ?? '', size: row.size ?? 0 }
      : null,
  };
}

export function socialLinkDto(row: SocialLink) {
  return {
    id: row.id,
    platform: row.platform,
    url: row.url,
    isEnabled: row.isEnabled,
    sortOrder: row.sortOrder,
  };
}

export function newsArticleDto(row: NewsArticle) {
  return {
    id: row.id,
    titleEn: row.titleEn,
    titleDv: row.titleDv,
    summaryEn: row.summaryEn,
    summaryDv: row.summaryDv,
    bodyEn: row.bodyEn,
    bodyDv: row.bodyDv,
    category: row.category,
    publishedDate: toDateString(row.publishedDate),
    isPublished: row.isPublished,
    featured: row.featured,
    author: row.author,
  };
}

export function siteSettingsDto(
  row: SiteSetting | null,
  nav: NavItem[] = [],
  fonts: SiteFont[] = [],
  fontStyles: FontStyle[] = [],
  socialLinks: SocialLink[] = []
) {
  const file = row?.dhivehiFontFile;
  const logoFile = row?.logoFile;
  const fontsMap: Record<string, { name: string; url: string }> = {};
  for (const f of fonts) {
    fontsMap[f.slot] = { name: f.name, url: fontUrl(f.file) };
  }
  // legacy compat: if no explicit dhivehi slot but legacy columns exist
  if (!fontsMap.dhivehi && row && file) {
    fontsMap.dhivehi = { name: row.dhivehiFontName ?? 'Custom Dhivehi font', url: fontUrl(file) };
  }
  const fontStylesMap: Record<string, { sizePercent: number; lineHeight: number | null }> = {};
  for (const style of fontStyles) {
    fontStylesMap[style.slot] = { sizePercent: style.sizePercent, lineHeight: style.lineHeight };
  }
  return {
    dhivehiFont: fontsMap.dhivehi ?? null,
    fonts: fontsMap,
    fontStyles: fontStylesMap,
    branding: {
      siteName: { en: row?.siteNameEn ?? '', dv: row?.siteNameDv ?? '' },
      tagline: { en: row?.taglineEn ?? '', dv: row?.taglineDv ?? '' },
      officeName: { en: row?.officeNameEn ?? '', dv: row?.officeNameDv ?? '' },
      address: { en: row?.addressEn ?? '', dv: row?.addressDv ?? '' },
      email: row?.email ?? '',
      phone: row?.phone ?? '',
      hotline: row?.hotline ?? '',
      hours: { en: row?.hoursEn ?? '', dv: row?.hoursDv ?? '' },
      footerBlurb: { en: row?.footerBlurbEn ?? '', dv: row?.footerBlurbDv ?? '' },
      logo:
        row && logoFile
          ? { name: row.logoName ?? 'Site logo', url: logoUrl(logoFile) }
          : null,
      shareImage:
        row && row.shareImageFile
          ? { name: row.shareImageName ?? 'Share image', url: logoUrl(row.shareImageFile) }
          : null,
      shareLanguage: row?.shareLanguage === 'en' ? 'en' : 'dv',
      colorScheme: {
        primary: row?.primaryColor ?? '',
        secondary: row?.secondaryColor ?? '',
      },
    },
    nav: nav.map(navItemDto),
    socialLinks: socialLinks.map(socialLinkDto),
  };
}

/** Groups stored overrides by page and field key. */
export function pageTextsDto(rows: PageText[]) {
  const pages: Record<PageName, Record<string, { en: string; dv: string }>> = {
    home: {},
    about: {},
  };

  for (const row of rows) {
    pages[row.page][row.key] = { en: row.valueEn, dv: row.valueDv };
  }

  return pages;
}

function asFormFields(raw: unknown): FormFieldDef[] {
  if (!Array.isArray(raw)) return [];
  return raw as FormFieldDef[];
}

export function formTemplateDto(row: FormTemplate) {
  return {
    id: row.id,
    name: row.name,
    descriptionEn: row.descriptionEn,
    descriptionDv: row.descriptionDv,
    fields: asFormFields(row.fields),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function registrationFormDto(
  row: RegistrationForm & { _count?: { submissions: number } },
  options?: { includeClosed?: boolean }
) {
  const deadline = row.deadline ? row.deadline.toISOString() : null;
  const open = isFormOpen(row.status, row.deadline);
  if (!options?.includeClosed && !open) {
    // caller should filter, but keep shape safe
  }
  return {
    id: row.id,
    publicationId: row.publicationId,
    templateId: row.templateId,
    titleEn: row.titleEn,
    titleDv: row.titleDv,
    descriptionEn: row.descriptionEn,
    descriptionDv: row.descriptionDv,
    status: row.status,
    deadline,
    isOpen: open,
    fields: asFormFields(row.fields),
    submissionCount: row._count?.submissions ?? 0,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function publicRegistrationFormDto(row: RegistrationForm) {
  const deadline = row.deadline ? row.deadline.toISOString() : null;
  return {
    id: row.id,
    publicationId: row.publicationId,
    titleEn: row.titleEn,
    titleDv: row.titleDv,
    descriptionEn: row.descriptionEn,
    descriptionDv: row.descriptionDv,
    deadline,
    isOpen: isFormOpen(row.status, row.deadline),
    fields: asFormFields(row.fields),
  };
}

export function formSubmissionDto(row: FormSubmission) {
  return {
    id: row.id,
    formId: row.formId,
    answers: (row.answers && typeof row.answers === 'object' && !Array.isArray(row.answers))
      ? (row.answers as Record<string, string | boolean>)
      : {},
    createdAt: row.createdAt.toISOString(),
  };
}

export function roleDto(row: Role & { permissions?: { permission: Permission }[] }) {
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    description: row.description,
    permissions: (row.permissions ?? []).map((rp) => rp.permission.key),
  };
}

export function userDto(row: User & { role?: (Role & { permissions?: { permission: Permission }[] }) | null }) {
  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    email: row.email,
    isActive: row.isActive,
    roleKey: row.role?.key ?? null,
    roleName: row.role?.name ?? null,
    permissions: (row.role?.permissions ?? []).map((rp) => rp.permission.key),
    lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function auditDto(row: AuditLog & { user?: { username: string } | null }) {
  return {
    id: row.id,
    username: row.user?.username ?? null,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    ip: row.ip,
    createdAt: row.createdAt.toISOString(),
  };
}

export function termDto(row: Term) {
  return {
    id: row.id,
    name: row.name,
    body: row.body,
    number: row.number,
    startDate: toDateString(row.startDate),
    endDate: toDateString(row.endDate),
    isCurrent: row.isCurrent,
  };
}

export function appointmentDto(row: Appointment & { term?: Term | null }) {
  return {
    id: row.id,
    personId: row.personId,
    body: row.body,
    positionEn: row.positionEn,
    positionDv: row.positionDv,
    termId: row.termId,
    termName: row.term?.name ?? null,
    startDate: toDateString(row.startDate),
    endDate: toDateString(row.endDate),
    isCurrent: row.isCurrent,
    sortOrder: row.sortOrder,
  };
}

export function personDto(row: Person & { appointments?: (Appointment & { term?: Term | null })[] }) {
  return {
    id: row.id,
    nameEn: row.nameEn,
    nameDv: row.nameDv,
    titleEn: row.titleEn,
    titleDv: row.titleDv,
    biographyEn: row.biographyEn,
    biographyDv: row.biographyDv,
    email: row.email,
    phone: row.phone,
    photoUrl: row.photoFile ? mediaUrl(row.photoFile) : null,
    isActive: row.isActive,
    appointments: (row.appointments ?? []).map(appointmentDto),
    createdAt: row.createdAt.toISOString(),
  };
}

export function committeeDto(row: Committee & { members?: (CommitteeMembership & { person: Person | null })[] }) {
  return {
    id: row.id,
    nameEn: row.nameEn,
    nameDv: row.nameDv,
    descriptionEn: row.descriptionEn,
    descriptionDv: row.descriptionDv,
    establishedDate: toDateString(row.establishedDate),
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    members: (row.members ?? []).map((m) => {
      const external = !m.personId || !m.person;
      return {
        id: m.id,
        personId: m.personId,
        personNameEn: external ? m.externalNameEn : m.person?.nameEn ?? '',
        personNameDv: external ? m.externalNameDv : m.person?.nameDv ?? '',
        personTitleEn: external ? m.externalTitleEn : m.person?.titleEn ?? '',
        personTitleDv: external ? m.externalTitleDv : m.person?.titleDv ?? '',
        organisationEn: external ? m.externalOrganisationEn : '',
        organisationDv: external ? m.externalOrganisationDv : '',
        isExternal: external,
        role: m.role,
        startDate: toDateString(m.startDate),
        endDate: toDateString(m.endDate),
        sortOrder: m.sortOrder,
      };
    }),
  };
}

export function agendaItemDto(row: SittingAgendaItem & { responsiblePerson?: Person | null }) {
  return {
    id: row.id,
    sittingId: row.sittingId,
    sortOrder: row.sortOrder,
    reference: row.reference,
    titleEn: row.titleEn,
    titleDv: row.titleDv,
    descriptionEn: row.descriptionEn,
    descriptionDv: row.descriptionDv,
    responsiblePersonId: row.responsiblePersonId,
    responsiblePersonNameEn: row.responsiblePerson?.nameEn ?? null,
    responsiblePersonNameDv: row.responsiblePerson?.nameDv ?? null,
    outcomeEn: row.outcomeEn,
    outcomeDv: row.outcomeDv,
    notes: row.notes,
    isPublic: row.isPublic,
  };
}

export function attendanceDto(row: SittingAttendance & { person: Person }) {
  return {
    id: row.id,
    sittingId: row.sittingId,
    personId: row.personId,
    personNameEn: row.person.nameEn,
    personNameDv: row.person.nameDv,
    status: row.status,
    remarks: row.remarks,
  };
}

export function resolutionUpdateDto(row: ResolutionUpdate) {
  return {
    id: row.id,
    resolutionId: row.resolutionId,
    noteEn: row.noteEn,
    noteDv: row.noteDv,
    date: toDateString(row.date),
  };
}

export function resolutionDto(row: Resolution & { updates?: ResolutionUpdate[] }) {
  return {
    id: row.id,
    reference: row.reference,
    titleEn: row.titleEn,
    titleDv: row.titleDv,
    descriptionEn: row.descriptionEn,
    descriptionDv: row.descriptionDv,
    sittingId: row.sittingId,
    agendaItemId: row.agendaItemId,
    decisionDate: toDateString(row.decisionDate),
    status: row.status,
    responsibleEn: row.responsibleEn,
    responsibleDv: row.responsibleDv,
    isPublic: row.isPublic,
    updates: (row.updates ?? []).map(resolutionUpdateDto),
  };
}

export function sittingDto(
  row: Sitting & {
    agendaItems?: (SittingAgendaItem & { responsiblePerson?: Person | null })[];
    attendance?: (SittingAttendance & { person: Person })[];
    presidingPerson?: Person | null;
    attachments?: SittingAttachment[];
  }
) {
  return {
    id: row.id,
    reference: row.reference,
    body: row.body,
    type: row.type,
    status: row.status,
    isPublic: row.isPublic,
    date: toDateString(row.date),
    startTime: row.startTime,
    endTime: row.endTime,
    venue: row.venue,
    presidingPersonId: row.presidingPersonId,
    presidingPersonNameEn: row.presidingPerson?.nameEn ?? null,
    presidingPersonNameDv: row.presidingPerson?.nameDv ?? null,
    titleEn: row.titleEn,
    titleDv: row.titleDv,
    descriptionEn: row.descriptionEn,
    descriptionDv: row.descriptionDv,
    minutesEn: row.minutesEn,
    minutesDv: row.minutesDv,
    agendaItems: (row.agendaItems ?? []).map(agendaItemDto),
    attendance: (row.attendance ?? []).map(attendanceDto),
    attachments: (row.attachments ?? []).map(attachmentDto),
  };
}

export function islandStatDto(row: IslandStat) {
  return {
    id: row.id,
    labelEn: row.labelEn,
    labelDv: row.labelDv,
    valueEn: row.valueEn,
    valueDv: row.valueDv,
    descriptionEn: row.descriptionEn,
    descriptionDv: row.descriptionDv,
    icon: row.icon,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
  };
}

export function orgUnitDto(row: OrgUnit) {
  return {
    id: row.id,
    nameEn: row.nameEn,
    nameDv: row.nameDv,
    roleEn: row.roleEn,
    roleDv: row.roleDv,
    parentId: row.parentId,
    sortOrder: row.sortOrder,
  };
}
