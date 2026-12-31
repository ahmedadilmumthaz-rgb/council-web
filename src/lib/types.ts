export type PublicationCategory = 'law' | 'regulation' | 'guideline';

export type AnnouncementType =
  | 'general'
  | 'announcement'
  | 'notices'
  | 'press_releases'
  | 'for_rent'
  | 'seeking_to_rent'
  | 'tournaments'
  | 'procurement_tender';

export type PublicationStatus =
  | 'in_force'
  | 'amended'
  | 'repealed'
  | 'open_consultation'
  | 'draft';

export interface PublicationAttachment {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  size: number;
}

export interface AnnouncementAttachment {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  size: number;
}

export interface Announcement {
  id: string;
  announcementNumber: string;
  titleEn: string;
  titleDv: string;
  type: AnnouncementType;
  summaryEn: string;
  summaryDv: string;
  bodyEn: string;
  bodyDv: string;
  publishedDate: string;
  deadline: string | null;
  registrationDeadline: string | null;
  tagsEn: string[];
  tagsDv: string[];
  attachments: AnnouncementAttachment[];
}

export type AnnouncementInput = Omit<Announcement, 'id' | 'attachments'>;

export interface Publication {
  id: string;
  docNumber: string;
  titleEn: string;
  titleDv: string;
  category: PublicationCategory;
  status: PublicationStatus;
  summaryEn: string;
  summaryDv: string;
  bodyEn: string;
  bodyDv: string;
  publishedDate: string;
  effectiveDate: string | null;
  tagsEn: string[];
  tagsDv: string[];
  attachments: PublicationAttachment[];
}

export type PublicationInput = Omit<Publication, 'id' | 'attachments'>;

export type ProjectSector =
  | 'transport'
  | 'energy'
  | 'water'
  | 'education'
  | 'health'
  | 'public_buildings'
  | 'digital';

export type ProjectStatus = 'on_track' | 'delayed' | 'completed' | 'at_risk';

export interface Project {
  id: string;
  reference: string;
  titleEn: string;
  titleDv: string;
  sector: ProjectSector;
  districtEn: string;
  districtDv: string;
  contractorEn: string;
  contractorDv: string;
  awardAmount: number;
  awardDate: string;
  dueDate: string | null;
  progress: number;
  status: ProjectStatus;
  descriptionEn: string;
  descriptionDv: string;
  coverMediaId: string | null;
  coverImageUrl: string | null;
  coverImageAlt: string;
}

export type ProjectInput = Omit<Project, 'id' | 'coverImageUrl' | 'coverImageAlt'>;

export type MilestoneStatus = 'complete' | 'in_progress' | 'not_started' | 'delayed';

export interface MilestoneImage {
  id: string;
  milestoneId: string;
  mediaAssetId: string;
  url: string;
  mimeType: string;
  title: string;
  altText: string;
  captionEn: string;
  captionDv: string;
  sortOrder: number;
}

export interface Milestone {
  id: string;
  projectId: string;
  titleEn: string;
  titleDv: string;
  status: MilestoneStatus;
  dueDate: string | null;
  sortOrder: number;
  images: MilestoneImage[];
}

export type MilestoneInput = Omit<Milestone, 'id' | 'projectId' | 'images'>;
export interface MilestoneImageInput {
  mediaAssetId: string;
  captionEn?: string;
  captionDv?: string;
  altText?: string;
  sortOrder?: number;
}

export type FontSlot = 'title' | 'subtitle' | 'heading' | 'body' | 'dhivehi';

export interface FontAsset {
  name: string;
  url: string;
}

export type DhivehiFont = FontAsset;

export type BrandFonts = Partial<Record<FontSlot, FontAsset>>;

export interface FontStyle {
  sizePercent: number;
  lineHeight: number | null;
}

export type FontStyles = Partial<Record<FontSlot, FontStyle>>;

export interface SiteLogo {
  name: string;
  url: string;
}

export interface SiteBranding {
  siteName: BilingualText;
  tagline: BilingualText;
  officeName: BilingualText;
  address: BilingualText;
  email: string;
  phone: string;
  hotline: string;
  hours: BilingualText;
  footerBlurb: BilingualText;
  logo: SiteLogo | null;
  shareImage: SiteLogo | null;
  shareLanguage: 'dv' | 'en';
  colorScheme: {
    primary: string;
    secondary: string;
  };
}

export type TranslationProvider = 'google' | 'openai' | 'anthropic' | 'openrouter' | 'gemini';

export type TranslationLanguage = 'en' | 'dv';

export interface TranslationSettings {
  provider: TranslationProvider;
  model: string;
  hasKey: boolean;
  keyHint: string | null;
  keyUnreadable: boolean;
  defaultModels: Record<TranslationProvider, string>;
}

export interface TranslationSettingsInput {
  provider: TranslationProvider;
  model: string;
  apiKey?: string;
  clearKey?: boolean;
}

export interface NavItem {
  id: string;
  key: string | null;
  labelEn: string;
  labelDv: string;
  href: string;
  external: boolean;
  isGroup: boolean;
  parentId: string | null;
  visible: boolean;
  sortOrder: number;
}

export type NavItemInput = Omit<NavItem, 'id' | 'key'>;

export type FormFieldType = 'text' | 'textarea' | 'email' | 'phone' | 'number' | 'date' | 'select' | 'checkbox';
export type FormStatus = 'draft' | 'open' | 'closed';

export interface FormFieldDef {
  id: string;
  type: FormFieldType;
  labelEn: string;
  labelDv: string;
  placeholderEn: string;
  placeholderDv: string;
  required: boolean;
  optionsEn: string[];
  optionsDv: string[];
}

export interface FormTemplate {
  id: string;
  name: string;
  descriptionEn: string;
  descriptionDv: string;
  fields: FormFieldDef[];
  createdAt?: string;
  updatedAt?: string;
}

export type FormTemplateInput = Omit<FormTemplate, 'id' | 'createdAt' | 'updatedAt'>;

export interface RegistrationForm {
  id: string;
  publicationId: string | null;
  announcementId: string | null;
  templateId: string | null;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
  status: FormStatus;
  deadline: string | null;
  isOpen: boolean;
  fields: FormFieldDef[];
  submissionCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export type RegistrationFormInput = {
  publicationId: string | null;
  announcementId: string | null;
  templateId: string | null;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
  status: FormStatus;
  deadline: string | null;
  fields: FormFieldDef[];
};

export interface PublicRegistrationForm {
  id: string;
  publicationId: string | null;
  announcementId: string | null;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
  deadline: string | null;
  isOpen: boolean;
  fields: FormFieldDef[];
}

export type FormAnswers = Record<string, string | boolean>;

export interface FormSubmission {
  id: string;
  formId: string;
  answers: FormAnswers;
  createdAt: string;
}

export interface SiteSettings {
  dhivehiFont: FontAsset | null;
  fonts: BrandFonts;
  fontStyles: FontStyles;
  branding: SiteBranding;
  nav: NavItem[];
  socialLinks: SocialLink[];
}

export interface BilingualText {
  en: string;
  dv: string;
}

export type PageName = 'home' | 'about';

/** Sparse overrides keyed by the translation key they replace. */
export type PageContent = Record<string, BilingualText>;

export type SitePages = Record<PageName, PageContent>;

export interface AdminRole {
  id: string;
  key: string;
  name: string;
  description: string;
  permissions: string[];
}

export interface AdminUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  isActive: boolean;
  roleKey: string | null;
  roleName: string | null;
  permissions: string[];
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminSession {
  authenticated: boolean;
  user: AdminUser | null;
}

export interface UserInput {
  username: string;
  password?: string;
  displayName: string;
  email: string;
  roleKey: string;
  isActive: boolean;
}

export interface AuditLog {
  id: string;
  username: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  ip: string | null;
  createdAt: string;
}

export type GovernanceBody = 'council' | 'wdc' | 'staff';
export type CommitteeRole = 'chairperson' | 'vice_chairperson' | 'secretary' | 'member';

export interface Appointment {
  id: string;
  personId: string;
  body: GovernanceBody;
  positionEn: string;
  positionDv: string;
  termId: string | null;
  termName: string | null;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  sortOrder: number;
}

export interface Person {
  id: string;
  nameEn: string;
  nameDv: string;
  titleEn: string;
  titleDv: string;
  biographyEn: string;
  biographyDv: string;
  email: string;
  phone: string;
  photoUrl: string | null;
  isActive: boolean;
  appointments: Appointment[];
  createdAt: string;
}

export interface Term {
  id: string;
  name: string;
  body: GovernanceBody;
  /** Term number counted per body (Council Term 5, WDC Term 3, …). */
  number: number | null;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
}

export interface TermPeriodEntry {
  body: GovernanceBody;
  number: number;
  isCurrent: boolean;
}

export interface TermPeriodInput {
  startDate: string;
  endDate: string | null;
  terms: TermPeriodEntry[];
}

export interface CommitteeMember {
  id: string;
  personId: string | null;
  personNameEn: string;
  personNameDv: string;
  personTitleEn: string;
  personTitleDv: string;
  organisationEn: string;
  organisationDv: string;
  isExternal: boolean;
  role: CommitteeRole;
  startDate: string;
  endDate: string | null;
  sortOrder: number;
}

export interface Committee {
  id: string;
  nameEn: string;
  nameDv: string;
  descriptionEn: string;
  descriptionDv: string;
  establishedDate: string | null;
  isActive: boolean;
  sortOrder: number;
  members: CommitteeMember[];
}

export type PersonInput = Omit<Person, 'id' | 'appointments' | 'createdAt' | 'photoUrl'>;
export type TermInput = Omit<Term, 'id'>;
export type CommitteeInput = Omit<Committee, 'id' | 'members'>;
export type AppointmentInput = Omit<Appointment, 'id' | 'termName'>;
export type CommitteeMemberInput = {
  committeeId: string;
  personId?: string | null;
  externalNameEn?: string;
  externalNameDv?: string;
  externalTitleEn?: string;
  externalTitleDv?: string;
  externalOrganisationEn?: string;
  externalOrganisationDv?: string;
  role: CommitteeRole;
  startDate: string;
  endDate: string | null;
  sortOrder: number;
};

export type SittingBody = 'council' | 'wdc';
export type SittingType = 'regular' | 'special' | 'emergency';
export type SittingStatus = 'draft' | 'scheduled' | 'in_progress' | 'completed' | 'postponed' | 'adjourned' | 'cancelled' | 'archived';
export type AttendanceStatus = 'present' | 'absent' | 'on_leave' | 'excused';

export interface SittingAgendaItem {
  id: string;
  sittingId: string;
  sortOrder: number;
  reference: string;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
  responsiblePersonId: string | null;
  responsiblePersonNameEn: string | null;
  responsiblePersonNameDv: string | null;
  outcomeEn: string;
  outcomeDv: string;
  notes: string;
  isPublic: boolean;
}

export interface SittingAttendance {
  id: string;
  sittingId: string;
  personId: string;
  personNameEn: string;
  personNameDv: string;
  status: AttendanceStatus;
  remarks: string;
}

export interface OrgUnit {
  id: string;
  nameEn: string;
  nameDv: string;
  roleEn: string;
  roleDv: string;
  parentId: string | null;
  sortOrder: number;
}

export type LegacyOrgUnitInput = Omit<OrgUnit, 'id'>;

// ---------- Position-based organisation structure (v3: groups + post slots) ----------

export type OrgUnitKind =
  | 'root'
  | 'governance'
  | 'committee'
  | 'secretariat'
  | 'corporate'
  | 'section'
  | 'unit'
  | 'department'
  | 'office'
  | 'other';
export type OrgPositionCategory = 'governance' | 'leadership' | 'management' | 'officer' | 'support';
export type OrgEmploymentType = 'permanent' | 'contract' | 'wage' | 'elected' | 'appointed' | 'volunteer' | 'other';
export type OrgAssignmentType = 'permanent' | 'acting' | 'interim' | 'elected' | 'appointed';
export type OrganisationVersionStatus = 'draft' | 'submitted' | 'changes_requested' | 'published' | 'archived';

export interface OrgChartHolder {
  personId: string;
  nameEn: string;
  nameDv: string;
  photoUrl: string | null;
  assignmentType: string;
  startDate: string;
}

export interface OrgChartUnit {
  id: string;
  code: string | null;
  nameEn: string;
  nameDv: string;
  descriptionEn: string;
  descriptionDv: string;
  kind: string;
  parentId: string | null;
  sortOrder: number;
}

export interface OrgChartGroup {
  id: string;
  unitId: string;
  code: string | null;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
  category: string;
  isLeadership: boolean;
  countsInEstablishment: boolean;
  gradeRange: string;
  employmentType: string;
  reportsToGroupId: string | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  sortOrder: number;
  approvedQuantity: number;
  occupiedQuantity: number;
  vacantQuantity: number;
}

export interface OrgChartPosition {
  id: string;
  groupId?: string;
  postNumber?: number;
  unitId: string;
  code: string | null;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
  category: string;
  isLeadership: boolean;
  grade?: string;
  employmentType?: string;
  reportsToPositionId: string | null;
  reportsToGroupId?: string | null;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  sortOrder: number;
  vacant: boolean;
  holder: OrgChartHolder | null;
}

export interface OrgUnitStat {
  unitId: string;
  nameEn: string;
  nameDv: string;
  approved: number;
  occupied: number;
  vacant: number;
}

export interface OrgChartStats {
  units: number;
  positions: number;
  filled: number;
  vacant: number;
  groups: number;
  approvedPosts: number;
  occupiedPosts: number;
  vacantPosts: number;
  vacancyRate: number;
  leadershipPosts: number;
  leadershipOccupied: number;
  leadershipVacant: number;
  byUnit: OrgUnitStat[];
  byGrade: { grade: string; count: number }[];
  byEmploymentType: { employmentType: string; count: number }[];
}

export interface OrgChartData {
  versionNumber: number;
  versionId: string | null;
  titleEn: string;
  titleDv: string;
  publishedAt: string | null;
  approvedAt: string | null;
  generatedAt: string | null;
  fingerprint: string;
  units: OrgChartUnit[];
  groups: OrgChartGroup[];
  positions: OrgChartPosition[];
  stats: OrgChartStats;
}

export interface OrgPreviewSnapshot {
  schema: number;
  fingerprint: string;
  generatedAt: string;
  titleEn: string;
  titleDv: string;
  units: OrgChartUnit[];
  groups: OrgChartGroup[];
  positions: OrgChartPosition[];
  stats: OrgChartStats;
  isPreview?: boolean;
}

export interface OrgUnitRecord {
  id: string;
  code: string | null;
  nameEn: string;
  nameDv: string;
  descriptionEn: string;
  descriptionDv: string;
  kind: OrgUnitKind;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface OrgUnitInput {
  code: string;
  nameEn: string;
  nameDv: string;
  descriptionEn: string;
  descriptionDv: string;
  kind: OrgUnitKind;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface OrgGroupRecord {
  id: string;
  unitId: string;
  unitNameEn: string;
  unitNameDv: string;
  code: string | null;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
  category: OrgPositionCategory;
  isLeadership: boolean;
  countsInEstablishment: boolean;
  gradeRange: string;
  employmentType: OrgEmploymentType;
  reportsToGroupId: string | null;
  reportsToGroupTitleEn: string;
  reportsToGroupTitleDv: string;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  sortOrder: number;
  isActive: boolean;
  approvedQuantity: number;
  occupiedQuantity: number;
  vacantQuantity: number;
}

export interface OrgGroupInput {
  unitId: string;
  code: string;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
  category: OrgPositionCategory;
  isLeadership: boolean;
  countsInEstablishment: boolean;
  gradeRange: string;
  employmentType: OrgEmploymentType;
  reportsToGroupId: string | null;
  effectiveFrom: string;
  effectiveTo: string;
  sortOrder: number;
  isActive: boolean;
  approvedQuantity: number;
}

export interface OrgSlotInput {
  code: string;
  grade: string;
  employmentType: OrgEmploymentType;
  effectiveFrom: string;
  effectiveTo: string;
  sortOrder: number;
  isActive: boolean;
}

export interface OrgAssignment {
  id: string;
  positionId: string;
  personId: string;
  personNameEn: string;
  personNameDv: string;
  personPhotoUrl: string | null;
  assignmentType: OrgAssignmentType;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  notes: string;
  createdAt: string;
}

export interface OrgPositionRecord {
  id: string;
  groupId: string;
  groupTitleEn: string;
  groupTitleDv: string;
  unitId: string;
  unitNameEn: string;
  unitNameDv: string;
  code: string | null;
  postNumber: number;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
  category: OrgPositionCategory;
  isLeadership: boolean;
  grade: string;
  employmentType: OrgEmploymentType;
  reportsToPositionId: string | null;
  reportsToGroupId: string | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  sortOrder: number;
  isActive: boolean;
  countsInEstablishment: boolean;
  currentAssignment: OrgAssignment | null;
  assignments: OrgAssignment[];
}

export interface OrgPositionInput {
  unitId: string;
  code: string;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
  category: OrgPositionCategory;
  isLeadership: boolean;
  reportsToPositionId: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface OrgWorkingData {
  units: OrgUnitRecord[];
  groups: OrgGroupRecord[];
  positions: OrgPositionRecord[];
  stats: OrgChartStats;
  hasUnpublishedChanges: boolean;
}

export interface OrgAssignmentInput {
  personId: string;
  assignmentType: OrgAssignmentType;
  startDate: string;
  notes: string;
  replace?: boolean;
}

export interface OrgVersionSummary {
  id: string;
  versionNumber: number;
  titleEn: string;
  titleDv: string;
  status: OrganisationVersionStatus;
  changeSummary: string;
  createdByName: string;
  submittedAt: string | null;
  submittedByName: string;
  approvedAt: string | null;
  approvedByName: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  stats: OrgChartStats | null;
  fingerprint: string | null;
}

export interface OrgVersionDetail extends OrgVersionSummary {
  snapshot: OrgPreviewSnapshot;
}

export interface OrgReviewItem extends OrgVersionDetail {
  submittedBy: string;
  comment: string;
}

export interface OrgOverview {
  stats: OrgChartStats;
  peopleCount: number;
  hasUnpublishedChanges: boolean;
  publishedVersion: OrgVersionSummary | null;
  openDraft: OrgVersionSummary | null;
  pendingReview: OrgVersionSummary | null;
}

export interface Sitting {
  attachments: AnnouncementAttachment[];
  id: string;
  reference: string;
  body: SittingBody;
  type: SittingType;
  status: SittingStatus;
  isPublic: boolean;
  date: string;
  startTime: string;
  endTime: string;
  venue: string;
  presidingPersonId: string | null;
  presidingPersonNameEn: string | null;
  presidingPersonNameDv: string | null;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
  minutesEn: string;
  minutesDv: string;
  agendaItems: SittingAgendaItem[];
  attendance: SittingAttendance[];
}

export type SittingInput = Omit<Sitting, 'id' | 'agendaItems' | 'attendance' | 'presidingPersonNameEn' | 'presidingPersonNameDv' | 'attachments'>;
export type AgendaItemInput = Omit<SittingAgendaItem, 'id' | 'responsiblePersonNameEn' | 'responsiblePersonNameDv'>;
export type AttendanceInput = { sittingId: string; personId: string; status: AttendanceStatus; remarks: string };

export type ResolutionStatus = 'draft' | 'approved' | 'implemented' | 'deferred' | 'cancelled';

export interface ResolutionUpdate {
  id: string;
  resolutionId: string;
  noteEn: string;
  noteDv: string;
  date: string;
}

export interface Resolution {
  id: string;
  reference: string;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
  sittingId: string | null;
  agendaItemId: string | null;
  decisionDate: string;
  status: ResolutionStatus;
  responsibleEn: string;
  responsibleDv: string;
  isPublic: boolean;
  updates: ResolutionUpdate[];
}

export type ResolutionInput = Omit<Resolution, 'id' | 'updates'>;
export type ResolutionUpdateInput = { resolutionId: string; noteEn: string; noteDv: string; date: string };

export type NewsCategory = 'general' | 'council' | 'development' | 'community' | 'event' | 'visit';
export type SocialPlatform = 'facebook' | 'youtube' | 'instagram' | 'x' | 'tiktok' | 'linkedin' | 'viber' | 'whatsapp';

export interface NewsArticle {
  id: string;
  titleEn: string;
  titleDv: string;
  summaryEn: string;
  summaryDv: string;
  bodyEn: string;
  bodyDv: string;
  category: NewsCategory;
  publishedDate: string;
  isPublished: boolean;
  featured: boolean;
  author: string;
}

export interface SocialLink {
  id: string;
  platform: SocialPlatform;
  url: string;
  isEnabled: boolean;
  sortOrder: number;
}

export type NewsArticleInput = Omit<NewsArticle, 'id'>;
export type SocialLinkInput = Omit<SocialLink, 'id'>;

export type DocumentCategory = 'guideline' | 'regulation' | 'policy' | 'council_publication' | 'wdc_publication' | 'form' | 'circular' | 'official_notice' | 'manual' | 'other';
export type DocumentVisibility = 'public' | 'restricted' | 'internal';

export interface DocumentFile {
  name: string;
  url: string;
  mimeType: string;
  size: number;
}

export interface Document {
  id: string;
  titleEn: string;
  titleDv: string;
  reference: string;
  category: DocumentCategory;
  documentDate: string;
  descriptionEn: string;
  descriptionDv: string;
  visibility: DocumentVisibility;
  file: DocumentFile | null;
}

export type DocumentInput = Omit<Document, 'id' | 'file'>;

export type MediaKind = 'image' | 'video' | 'other';

export interface MediaAsset {
  id: string;
  title: string;
  fileName: string;
  url: string;
  mimeType: string;
  size: number;
  kind: MediaKind;
  altText: string;
  caption: string;
  credit: string;
  createdAt: string;
}

export type MediaAssetInput = { title: string; altText: string; caption: string; credit: string };

export interface GalleryItem {
  id: string;
  mediaAssetId: string;
  url: string;
  kind: MediaKind;
  credit: string;
  captionEn: string;
  captionDv: string;
  altText: string;
  sortOrder: number;
}

export interface Gallery {
  id: string;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
  eventId: string | null;
  date: string;
  isPublished: boolean;
  sortOrder: number;
  items: GalleryItem[];
}

export type GalleryItemInput = Pick<GalleryItem, 'mediaAssetId' | 'captionEn' | 'captionDv' | 'altText'>;

export type GalleryInput = Omit<Gallery, 'id' | 'items'> & { items: GalleryItemInput[] };

export type WorkflowType = 'news' | 'events' | 'services' | 'galleries' | 'reports' | 'sittings' | 'resolutions';
export type WorkflowStatus = 'draft' | 'submitted' | 'changes_requested' | 'published';
export type WorkflowActionName = 'submit' | 'approve' | 'request-changes';

export interface WorkflowHistoryEntry {
  id: string;
  action: string;
  fromStatus: string;
  toStatus: string;
  comment: string;
  username: string;
  createdAt: string;
}

export interface WorkflowQueueItem {
  entityType: WorkflowType;
  entityId: string;
  titleEn: string;
  titleDv: string;
  submittedBy: string;
  submittedAt: string;
  comment: string;
  content: Record<string, unknown>;
}

export type PersonOption = Pick<Person, 'id' | 'nameEn' | 'nameDv'>;

export type HeroPage =
  | 'home' | 'about' | 'publications' | 'announcements' | 'projects' | 'council' | 'structure' | 'committees' | 'sittings'
  | 'resolutions' | 'news' | 'documents' | 'reports' | 'events' | 'services' | 'galleries';

export interface PageHeroSettings {
  page: HeroPage;
  mode: 'none' | 'image' | 'video';
  mediaAssetId: string | null;
  imageUrl: string | null;
  videoUrl: string;
  height: 'default' | 'medium' | 'tall';
  background: string;
  textColor: string;
  overlayColor: string;
  overlayOpacity: number;
  focalX: number;
  focalY: number;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
}

export type ReportType = 'six_monthly' | 'annual' | 'development_plan' | 'wdc' | 'lga' | 'project_progress' | 'other';

export interface IslandStat {
  id: string;
  labelEn: string;
  labelDv: string;
  valueEn: string;
  valueDv: string;
  descriptionEn: string;
  descriptionDv: string;
  icon: string;
  sortOrder: number;
  isActive: boolean;
}

export type IslandStatInput = Omit<IslandStat, 'id'>;

export interface TranslationCoverageModule {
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
  modules: TranslationCoverageModule[];
}

export interface DashboardActivity {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  username: string;
  createdAt: string;
}

export interface DashboardStats {
  publications: number;
  announcements: number;
  projects: number;
  pendingReviews: number;
  news: number;
  documents: number;
  reports: number;
  events: number;
  services: number;
  people: number;
  media: number;
  galleries: number;
}

export interface DashboardData {
  stats: DashboardStats;
  recentActivity: DashboardActivity[];
  canViewAudit: boolean;
  coverage: TranslationCoverage;
}

export interface BackupRestoreSummary {
  ok?: boolean;
  backupCreatedAt: string;
  tables: number;
  rows: number;
  files: number;
}

/** Head metadata returned by /api/share-meta for link previews and page titles. */
export interface ShareMeta {
  title: string | null;
  description: string | null;
  siteName: string | null;
  imageUrl: string | null;
  url: string;
  themeColor: string | null;
  faviconHref: string | null;
  faviconType: string | null;
  locale: string | null;
}

export interface Report {
  id: string;
  titleEn: string;
  titleDv: string;
  type: ReportType;
  periodStart: string;
  periodEnd: string | null;
  summaryEn: string;
  summaryDv: string;
  isPublished: boolean;
  publishedDate: string;
  file: DocumentFile | null;
}

export type ReportInput = Omit<Report, 'id' | 'file'>;

export interface ProjectUpdate {
  id: string;
  projectId: string;
  progress: number;
  noteEn: string;
  noteDv: string;
  date: string;
}

export type ProjectUpdateInput = { progress: number; noteEn: string; noteDv: string; date: string };

export type EventCategory = 'community' | 'cultural' | 'sports' | 'official' | 'workshop' | 'other';

export interface Event {
  id: string;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  descriptionDv: string;
  category: EventCategory;
  eventDate: string;
  startTime: string;
  endTime: string;
  location: string;
  isPublished: boolean;
}

export type EventInput = Omit<Event, 'id'>;

export interface Service {
  id: string;
  nameEn: string;
  nameDv: string;
  descriptionEn: string;
  descriptionDv: string;
  eligibilityEn: string;
  eligibilityDv: string;
  requiredDocumentsEn: string;
  requiredDocumentsDv: string;
  procedureEn: string;
  procedureDv: string;
  feesEn: string;
  feesDv: string;
  processingTimeEn: string;
  processingTimeDv: string;
  departmentEn: string;
  departmentDv: string;
  contactEmail: string;
  contactPhone: string;
  onlineUrl: string;
  isPublished: boolean;
  sortOrder: number;
}

export type ServiceInput = Omit<Service, 'id'>;
