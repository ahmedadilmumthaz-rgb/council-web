import type {
  AdminRole,
  AdminSession,
  AdminUser,
  Announcement,
  BackupRestoreSummary,
  AnnouncementInput,
  Appointment,
  AppointmentInput,
  AuditLog,
  BilingualText,
  Committee,
  DashboardData,
  OrgUnit,
  OrgUnitInput,
  LegacyOrgUnitInput,
  OrgAssignmentInput,
  OrgChartData,
  OrgGroupInput,
  OrgGroupRecord,
  OrgOverview,
  OrgPositionInput,
  OrgPositionRecord,
  OrgPreviewSnapshot,
  OrgReviewItem,
  OrgSlotInput,
  OrgUnitRecord,
  OrgVersionDetail,
  OrgVersionSummary,
  OrgWorkingData,
  CommitteeInput,
  CommitteeMemberInput,
  Document,
  DocumentInput,
  Event,
  EventInput,
  FontSlot,
  FontStyle,
  FormAnswers,
  FormSubmission,
  FormTemplate,
  FormTemplateInput,
  IslandStat,
  IslandStatInput,
  MediaAsset,
  MediaAssetInput,
  Milestone,
  MilestoneImageInput,
  MilestoneInput,
  NavItem,
  NavItemInput,
  NewsArticle,
  NewsArticleInput,
  PageName,
  Person,
  PersonInput,
  Project,
  ProjectInput,
  ProjectUpdate,
  ProjectUpdateInput,
  PublicRegistrationForm,
  Publication,
  PublicationInput,
  Gallery,
  GalleryInput,
  PageHeroSettings,
  PersonOption,
  WorkflowActionName,
  WorkflowHistoryEntry,
  WorkflowQueueItem,
  WorkflowStatus,
  WorkflowType,
  RegistrationForm,
  RegistrationFormInput,
  Report,
  ReportInput,
  Resolution,
  Service,
  ServiceInput,
  ShareMeta,
  ResolutionInput,
  ResolutionUpdate,
  ResolutionUpdateInput,
  Sitting,
  SittingAgendaItem,
  SittingAttendance,
  SittingInput,
  AgendaItemInput,
  AttendanceInput,
  SitePages,
  SiteSettings,
  SocialLink,
  SocialLinkInput,
  Term,
  TermInput,
  TermPeriodInput,
  TranslationCoverage,
  TranslationLanguage,
  TranslationSettings,
  TranslationSettingsInput,
  UserInput,
} from './types';

export function errorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) return error.message;
  return error instanceof Error ? error.message : 'Request failed.';
}

export class ApiRequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: 'same-origin',
    ...init,
    headers: {
      // FormData bodies (font/uploads) must let the browser set the boundary.
      ...(typeof init?.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    try {
      const data = (await response.json()) as { error?: unknown };
      if (typeof data.error === 'string' && data.error.length > 0) {
        message = data.error;
      }
    } catch {
      // Ignore JSON parse failures and keep the fallback message.
    }
    throw new ApiRequestError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    return (await response.json()) as T;
  }

  return undefined as T;
}

export async function fetchSettings(): Promise<SiteSettings> {
  return request<SiteSettings>('/api/settings');
}

/**
 * Announcements
 */

export function fetchAnnouncements() {
  return request<Announcement[]>('/api/announcements');
}

export function fetchAnnouncement(id: string) {
  return request<Announcement>(`/api/announcements/${id}`);
}

export function fetchAnnouncementForm(id: string) {
  return request<PublicRegistrationForm>(`/api/announcements/${id}/form`);
}

/**
 * Admin: Announcements
 */

export function adminFetchAnnouncements(params: {
  search?: string;
  page?: number;
}) {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.page) query.set('page', params.page.toString());

  return request<{
    announcements: Announcement[];
    total: number;
    pages: number;
    currentPage: number;
  }>(`/api/admin/announcements?${query.toString()}`);
}

export function adminCreateAnnouncement(data: AnnouncementInput) {
  return request<Announcement>('/api/admin/announcements', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function adminUpdateAnnouncement(id: string, data: AnnouncementInput) {
  return request<Announcement>(`/api/admin/announcements/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function adminDeleteAnnouncement(id: string) {
  return request<{ success: true }>(`/api/admin/announcements/${id}`, {
    method: 'DELETE',
  });
}


export async function fetchHomeStats(): Promise<IslandStat[]> {
  return request<IslandStat[]>('/api/home-stats');
}

export async function fetchPages(): Promise<SitePages> {
  return request<SitePages>('/api/pages');
}

export async function fetchPublications(): Promise<Publication[]> {
  return request<Publication[]>('/api/publications');
}

export async function fetchProjects(): Promise<Project[]> {
  return request<Project[]>('/api/projects');
}

export async function fetchMilestones(): Promise<Milestone[]> {
  return request<Milestone[]>('/api/milestones');
}

export async function fetchPeople(): Promise<Person[]> {
  return request<Person[]>('/api/people');
}

export async function fetchStructure(): Promise<OrgChartData> {
  return request<OrgChartData>('/api/structure');
}

/** Server-built page title/description/social preview metadata for a public path. */
export async function fetchShareMeta(path: string): Promise<ShareMeta> {
  return request<ShareMeta>(`/api/share-meta?path=${encodeURIComponent(path)}`);
}

export async function fetchCommittees(): Promise<Committee[]> {
  return request<Committee[]>('/api/committees');
}

export async function fetchSittings(): Promise<Sitting[]> {
  return request<Sitting[]>('/api/sittings');
}

export async function fetchSitting(id: string): Promise<Sitting> {
  return request<Sitting>(`/api/sittings/${id}`);
}

export async function fetchResolutions(): Promise<Resolution[]> {
  return request<Resolution[]>('/api/resolutions');
}

export async function fetchNews(): Promise<NewsArticle[]> {
  return request<NewsArticle[]>('/api/news');
}

export async function fetchNewsArticle(id: string): Promise<NewsArticle> {
  return request<NewsArticle>(`/api/news/${id}`);
}

export async function fetchDocuments(): Promise<Document[]> {
  return request<Document[]>('/api/documents');
}

export async function fetchReports(): Promise<Report[]> {
  return request<Report[]>('/api/reports');
}

export async function fetchEvents(): Promise<Event[]> {
  return request<Event[]>('/api/events');
}

export async function fetchGalleries(): Promise<Gallery[]> {
  return request<Gallery[]>('/api/galleries');
}

export async function fetchHeroes(): Promise<PageHeroSettings[]> {
  return request<PageHeroSettings[]>('/api/heroes');
}

export async function fetchServices(): Promise<Service[]> {
  return request<Service[]>('/api/services');
}

export async function fetchService(id: string): Promise<Service> {
  return request<Service>(`/api/services/${id}`);
}

export async function fetchEvent(id: string): Promise<Event> {
  return request<Event>(`/api/events/${id}`);
}

export async function fetchResolution(id: string): Promise<Resolution> {
  return request<Resolution>(`/api/resolutions/${id}`);
}

export async function fetchPublicationForms(publicationId: string): Promise<PublicRegistrationForm[]> {
  return request<PublicRegistrationForm[]>(`/api/publications/${publicationId}/forms`);
}

export async function submitForm(formId: string, answers: FormAnswers): Promise<void> {
  await request<{ ok: boolean }>(`/api/forms/${formId}/submissions`, {
    method: 'POST',
    body: JSON.stringify({ answers }),
  });
}

export const adminApi = {
  session: () => request<AdminSession>('/api/admin/session'),

  login: (username: string, password: string) =>
    request<{ user: AdminUser }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  forgotPassword: (email: string) =>
    request<{ ok: boolean; message: string }>('/api/admin/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (token: string, password: string) =>
    request<{ ok: boolean; message: string }>('/api/admin/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    }),

  logout: () => request<void>('/api/admin/logout', { method: 'POST' }),

  users: {
    list: () => request<AdminUser[]>('/api/admin/users'),
    create: (input: UserInput) =>
      request<AdminUser>('/api/admin/users', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: UserInput) =>
      request<AdminUser>(`/api/admin/users/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/users/${id}`, { method: 'DELETE' }),
  },

  roles: {
    list: () => request<AdminRole[]>('/api/admin/roles'),
  },

  audit: {
    list: () => request<AuditLog[]>('/api/admin/audit?limit=100'),
  },

  people: {
    uploadPhoto: (id: string, file: File) => {
      const body = new FormData();
      body.append('file', file);
      return request<Person>(`/api/admin/people/${id}/photo`, { method: 'POST', body });
    },
    removePhoto: (id: string) => request<Person>(`/api/admin/people/${id}/photo`, { method: 'DELETE' }),
    list: () => request<Person[]>('/api/admin/people'),
    create: (input: PersonInput) => request<Person>('/api/admin/people', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: PersonInput) => request<Person>(`/api/admin/people/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/people/${id}`, { method: 'DELETE' }),
  },

  appointments: {
    create: (input: AppointmentInput) => request<Appointment>('/api/admin/appointments', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: AppointmentInput) => request<Appointment>(`/api/admin/appointments/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/appointments/${id}`, { method: 'DELETE' }),
  },

  terms: {
    list: () => request<Term[]>('/api/admin/terms'),
    create: (input: TermInput) => request<Term>('/api/admin/terms', { method: 'POST', body: JSON.stringify(input) }),
    createPeriod: (input: TermPeriodInput) =>
      request<Term[]>('/api/admin/terms/period', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: TermInput) => request<Term>(`/api/admin/terms/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/terms/${id}`, { method: 'DELETE' }),
  },

  organisation: {
    working: () => request<OrgWorkingData>('/api/admin/organisation'),
    overview: () => request<OrgOverview>('/api/admin/organisation/overview'),
    preview: () => request<OrgPreviewSnapshot>('/api/admin/organisation/preview'),
    createUnit: (input: OrgUnitInput) =>
      request<OrgUnitRecord>('/api/admin/organisation/units', { method: 'POST', body: JSON.stringify(input) }),
    updateUnit: (id: string, input: OrgUnitInput) =>
      request<OrgUnitRecord>(`/api/admin/organisation/units/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    removeUnit: (id: string) => request<void>(`/api/admin/organisation/units/${id}`, { method: 'DELETE' }),
    createGroup: (input: OrgGroupInput) =>
      request<OrgGroupRecord>('/api/admin/organisation/groups', { method: 'POST', body: JSON.stringify(input) }),
    updateGroup: (id: string, input: OrgGroupInput) =>
      request<OrgGroupRecord>(`/api/admin/organisation/groups/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    removeGroup: (id: string) => request<void>(`/api/admin/organisation/groups/${id}`, { method: 'DELETE' }),
    addSlot: (groupId: string, input: Partial<OrgSlotInput> = {}) =>
      request<OrgPositionRecord>(`/api/admin/organisation/groups/${groupId}/slots`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    updateSlot: (id: string, input: OrgSlotInput) =>
      request<OrgPositionRecord>(`/api/admin/organisation/slots/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    removeSlot: (id: string) => request<void>(`/api/admin/organisation/slots/${id}`, { method: 'DELETE' }),
    createPosition: (input: OrgPositionInput) =>
      request<OrgPositionRecord>('/api/admin/organisation/positions', { method: 'POST', body: JSON.stringify(input) }),
    updatePosition: (id: string, input: OrgPositionInput) =>
      request<OrgPositionRecord>(`/api/admin/organisation/positions/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    removePosition: (id: string) => request<void>(`/api/admin/organisation/positions/${id}`, { method: 'DELETE' }),
    assign: (positionId: string, input: OrgAssignmentInput) =>
      request<OrgPositionRecord>(`/api/admin/organisation/positions/${positionId}/assignments`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    endAssignment: (id: string, input: { endDate?: string } = {}) =>
      request<OrgPositionRecord>(`/api/admin/organisation/assignments/${id}/end`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    removeAssignment: (id: string) =>
      request<void>(`/api/admin/organisation/assignments/${id}`, { method: 'DELETE' }),
    versions: () => request<OrgVersionSummary[]>('/api/admin/organisation/versions'),
    version: (id: string) => request<OrgVersionDetail>(`/api/admin/organisation/versions/${id}`),
    saveDraft: (input: { changeSummary?: string; titleEn?: string; titleDv?: string }) =>
      request<OrgVersionDetail>('/api/admin/organisation/versions/draft', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    submitVersion: (id: string) =>
      request<OrgVersionDetail>(`/api/admin/organisation/versions/${id}/submit`, { method: 'POST', body: '{}' }),
    withdrawVersion: (id: string) =>
      request<OrgVersionDetail>(`/api/admin/organisation/versions/${id}/withdraw`, { method: 'POST', body: '{}' }),
    approveVersion: (id: string) =>
      request<OrgVersionDetail>(`/api/admin/organisation/versions/${id}/approve`, { method: 'POST', body: '{}' }),
    requestChanges: (id: string, comment: string) =>
      request<OrgVersionDetail>(`/api/admin/organisation/versions/${id}/request-changes`, {
        method: 'POST',
        body: JSON.stringify({ comment }),
      }),
    discardVersion: (id: string) => request<void>(`/api/admin/organisation/versions/${id}`, { method: 'DELETE' }),
    reviewQueue: () => request<OrgReviewItem[]>('/api/admin/organisation/review-queue'),
  },

  structure: {
    list: () => request<OrgUnit[]>('/api/admin/structure'),
    create: (input: LegacyOrgUnitInput) => request<OrgUnit>('/api/admin/structure', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: LegacyOrgUnitInput) => request<OrgUnit>(`/api/admin/structure/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/structure/${id}`, { method: 'DELETE' }),
  },

  committees: {
    list: () => request<Committee[]>('/api/admin/committees'),
    create: (input: CommitteeInput) => request<Committee>('/api/admin/committees', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: CommitteeInput) => request<Committee>(`/api/admin/committees/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/committees/${id}`, { method: 'DELETE' }),
  },

  committeeMembers: {
    create: (input: CommitteeMemberInput) => request<{ id: string }>('/api/admin/committee-members', { method: 'POST', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/committee-members/${id}`, { method: 'DELETE' }),
  },

  sittings: {
    uploadAttachment: (id: string, file: File) => {
      const body = new FormData();
      body.append('file', file);
      return request<Sitting>(`/api/admin/sittings/${id}/attachments`, { method: 'POST', body });
    },
    removeAttachment: (id: string, attachmentId: string) =>
      request<Sitting>(`/api/admin/sittings/${id}/attachments/${attachmentId}`, { method: 'DELETE' }),
    list: () => request<Sitting[]>('/api/admin/sittings'),
    create: (input: SittingInput) => request<Sitting>('/api/admin/sittings', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: SittingInput) => request<Sitting>(`/api/admin/sittings/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/sittings/${id}`, { method: 'DELETE' }),
  },

  agendaItems: {
    create: (input: AgendaItemInput) => request<SittingAgendaItem>('/api/admin/agenda-items', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: AgendaItemInput) => request<SittingAgendaItem>(`/api/admin/agenda-items/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/agenda-items/${id}`, { method: 'DELETE' }),
  },

  attendance: {
    create: (input: AttendanceInput) => request<SittingAttendance>('/api/admin/attendance', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, status: AttendanceInput['status'], remarks?: string) =>
      request<SittingAttendance>(`/api/admin/attendance/${id}`, { method: 'PUT', body: JSON.stringify({ status, remarks: remarks ?? '' }) }),
    remove: (id: string) => request<void>(`/api/admin/attendance/${id}`, { method: 'DELETE' }),
  },

  resolutions: {
    list: () => request<Resolution[]>('/api/admin/resolutions'),
    create: (input: ResolutionInput) => request<Resolution>('/api/admin/resolutions', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: ResolutionInput) => request<Resolution>(`/api/admin/resolutions/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/resolutions/${id}`, { method: 'DELETE' }),
  },

  resolutionUpdates: {
    create: (input: ResolutionUpdateInput) => request<ResolutionUpdate>('/api/admin/resolution-updates', { method: 'POST', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/resolution-updates/${id}`, { method: 'DELETE' }),
  },

  news: {
    list: () => request<NewsArticle[]>('/api/admin/news'),
    create: (input: NewsArticleInput) => request<NewsArticle>('/api/admin/news', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: NewsArticleInput) => request<NewsArticle>(`/api/admin/news/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/news/${id}`, { method: 'DELETE' }),
  },

  socialLinks: {
    list: () => request<SocialLink[]>('/api/admin/social-links'),
    create: (input: SocialLinkInput) => request<SiteSettings>('/api/admin/social-links', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: SocialLinkInput) => request<SiteSettings>(`/api/admin/social-links/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<SiteSettings>(`/api/admin/social-links/${id}`, { method: 'DELETE' }),
  },

  documents: {
    list: () => request<Document[]>('/api/admin/documents'),
    create: (input: DocumentInput) => request<Document>('/api/admin/documents', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: DocumentInput) => request<Document>(`/api/admin/documents/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/documents/${id}`, { method: 'DELETE' }),
    uploadFile: (id: string, file: File) => {
      const body = new FormData();
      body.append('file', file);
      return request<Document>(`/api/admin/documents/${id}/file`, { method: 'POST', body });
    },
    removeFile: (id: string) => request<Document>(`/api/admin/documents/${id}/file`, { method: 'DELETE' }),
  },

  media: {
    list: () => request<MediaAsset[]>('/api/admin/media'),
    upload: (file: File) => {
      const body = new FormData();
      body.append('file', file);
      return request<MediaAsset>('/api/admin/media', { method: 'POST', body });
    },
    update: (id: string, input: MediaAssetInput) => request<MediaAsset>(`/api/admin/media/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/media/${id}`, { method: 'DELETE' }),
  },

  reports: {
    list: () => request<Report[]>('/api/admin/reports'),
    create: (input: ReportInput) => request<Report>('/api/admin/reports', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: ReportInput) => request<Report>(`/api/admin/reports/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/reports/${id}`, { method: 'DELETE' }),
    uploadFile: (id: string, file: File) => {
      const body = new FormData();
      body.append('file', file);
      return request<Report>(`/api/admin/reports/${id}/file`, { method: 'POST', body });
    },
    removeFile: (id: string) => request<Report>(`/api/admin/reports/${id}/file`, { method: 'DELETE' }),
  },

  announcements: {
    list: () => request<Announcement[]>('/api/admin/announcements'),
    create: (input: AnnouncementInput) =>
      request<Announcement>('/api/admin/announcements', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: AnnouncementInput) =>
      request<Announcement>(`/api/admin/announcements/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/announcements/${id}`, { method: 'DELETE' }),
    uploadAttachment: (id: string, file: File) => {
      const body = new FormData();
      body.append('file', file);
      return request<Announcement>(`/api/admin/announcements/${id}/attachments`, { method: 'POST', body });
    },
    removeAttachment: (id: string, attachmentId: string) =>
      request<Announcement>(`/api/admin/announcements/${id}/attachments/${attachmentId}`, { method: 'DELETE' }),
  },

  publications: {
    list: () => request<Publication[]>('/api/admin/publications'),
    create: (input: PublicationInput) =>
      request<Publication>('/api/admin/publications', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    update: (id: string, input: PublicationInput) =>
      request<Publication>(`/api/admin/publications/${id}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    remove: (id: string) => request<void>(`/api/admin/publications/${id}`, { method: 'DELETE' }),
    uploadAttachment: (id: string, file: File) => {
      const body = new FormData();
      body.append('file', file);
      return request<Publication>(`/api/admin/publications/${id}/attachments`, { method: 'POST', body });
    },
    removeAttachment: (id: string, attachmentId: string) =>
      request<Publication>(`/api/admin/publications/${id}/attachments/${attachmentId}`, { method: 'DELETE' }),
  },

  projects: {
    list: () => request<Project[]>('/api/admin/projects'),
    create: (input: ProjectInput) =>
      request<Project>('/api/admin/projects', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: ProjectInput) =>
      request<Project>(`/api/admin/projects/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/projects/${id}`, { method: 'DELETE' }),
  },

  milestones: {
    create: (projectId: string, input: MilestoneInput) =>
      request<Milestone>(`/api/admin/projects/${projectId}/milestones`, { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: MilestoneInput) =>
      request<Milestone>(`/api/admin/milestones/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/milestones/${id}`, { method: 'DELETE' }),
    addImage: (milestoneId: string, input: MilestoneImageInput) =>
      request<Milestone>(`/api/admin/milestones/${milestoneId}/images`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    updateImage: (imageId: string, input: { captionEn?: string; captionDv?: string; altText?: string; sortOrder?: number }) =>
      request<Milestone>(`/api/admin/milestone-images/${imageId}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    removeImage: (imageId: string) => request<void>(`/api/admin/milestone-images/${imageId}`, { method: 'DELETE' }),
  },

  projectUpdates: {
    list: (projectId: string) => request<ProjectUpdate[]>(`/api/admin/projects/${projectId}/updates`),
    create: (projectId: string, input: ProjectUpdateInput) =>
      request<ProjectUpdate>(`/api/admin/projects/${projectId}/updates`, { method: 'POST', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/project-updates/${id}`, { method: 'DELETE' }),
  },

  events: {
    list: () => request<Event[]>('/api/admin/events'),
    create: (input: EventInput) => request<Event>('/api/admin/events', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: EventInput) => request<Event>(`/api/admin/events/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/events/${id}`, { method: 'DELETE' }),
  },

  sittingPeople: () => request<PersonOption[]>('/api/admin/sitting-people'),

  heroes: {
    list: () => request<PageHeroSettings[]>('/api/admin/heroes'),
    save: (hero: PageHeroSettings) => request<PageHeroSettings>(`/api/admin/heroes/${hero.page}`, { method: 'PUT', body: JSON.stringify(hero) }),
    reset: (page: string) => request<void>(`/api/admin/heroes/${page}`, { method: 'DELETE' }),
  },

  workflow: {
    queue: () => request<WorkflowQueueItem[]>('/api/admin/workflow/queue'),
    get: (type: WorkflowType, id: string) => request<{ status: WorkflowStatus; history: WorkflowHistoryEntry[] }>(`/api/admin/workflow/${type}/${id}`),
    act: (type: WorkflowType, id: string, action: WorkflowActionName, comment = '') =>
      request<{ status: WorkflowStatus }>(`/api/admin/workflow/${type}/${id}/${action}`, { method: 'POST', body: JSON.stringify({ comment }) }),
  },

  galleries: {
    list: () => request<Gallery[]>('/api/admin/galleries'),
    create: (input: GalleryInput) => request<Gallery>('/api/admin/galleries', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: GalleryInput) => request<Gallery>(`/api/admin/galleries/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/galleries/${id}`, { method: 'DELETE' }),
  },

  services: {
    list: () => request<Service[]>('/api/admin/services'),
    create: (input: ServiceInput) => request<Service>('/api/admin/services', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: ServiceInput) => request<Service>(`/api/admin/services/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/services/${id}`, { method: 'DELETE' }),
  },

  fonts: {
    upload: (slot: FontSlot, file: File) => {
      const body = new FormData();
      body.append('font', file);
      return request<SiteSettings>(`/api/admin/fonts/${slot}`, { method: 'POST', body });
    },
    remove: (slot: FontSlot) => request<SiteSettings>(`/api/admin/fonts/${slot}`, { method: 'DELETE' }),
    saveStyle: (slot: FontSlot, style: FontStyle) =>
      request<SiteSettings>(`/api/admin/fonts/${slot}/style`, {
        method: 'PUT',
        body: JSON.stringify(style),
      }),
  },

  // Legacy (kept for compatibility)
  font: {
    upload: (file: File) => {
      const body = new FormData();
      body.append('font', file);
      return request<SiteSettings>('/api/admin/font', { method: 'POST', body });
    },
    remove: () => request<SiteSettings>('/api/admin/font', { method: 'DELETE' }),
  },

  branding: {
    save: (input: SiteSettings['branding']) =>
      request<SiteSettings>('/api/admin/branding', {
        method: 'PUT',
        body: JSON.stringify({
          siteNameEn: input.siteName.en,
          siteNameDv: input.siteName.dv,
          taglineEn: input.tagline.en,
          taglineDv: input.tagline.dv,
          officeNameEn: input.officeName.en,
          officeNameDv: input.officeName.dv,
          addressEn: input.address.en,
          addressDv: input.address.dv,
          email: input.email,
          phone: input.phone,
          hotline: input.hotline,
          hoursEn: input.hours.en,
          hoursDv: input.hours.dv,
          footerBlurbEn: input.footerBlurb.en,
          footerBlurbDv: input.footerBlurb.dv,
          primaryColor: input.colorScheme?.primary ?? '',
          secondaryColor: input.colorScheme?.secondary ?? '',
          shareLanguage: input.shareLanguage === 'en' ? 'en' : 'dv',
        }),
      }),
    uploadLogo: (file: File) => {
      const body = new FormData();
      body.append('logo', file);
      return request<SiteSettings>('/api/admin/logo', { method: 'POST', body });
    },
    removeLogo: () => request<SiteSettings>('/api/admin/logo', { method: 'DELETE' }),
    uploadShareImage: (file: File) => {
      const body = new FormData();
      body.append('image', file);
      return request<SiteSettings>('/api/admin/share-image', { method: 'POST', body });
    },
    removeShareImage: () => request<SiteSettings>('/api/admin/share-image', { method: 'DELETE' }),
  },

  dashboard: {
    get: () => request<DashboardData>('/api/admin/dashboard'),
    coverage: () => request<TranslationCoverage>('/api/admin/dashboard/translation-coverage'),
  },

  islandStats: {
    list: () => request<IslandStat[]>('/api/admin/island-stats'),
    create: (input: IslandStatInput) =>
      request<IslandStat>('/api/admin/island-stats', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: IslandStatInput) =>
      request<IslandStat>(`/api/admin/island-stats/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/island-stats/${id}`, { method: 'DELETE' }),
  },

  backup: {
    downloadUrl: '/api/admin/backup',
    restore: (file: File) => {
      const body = new FormData();
      body.append('backup', file);
      return request<BackupRestoreSummary>('/api/admin/backup/restore', { method: 'POST', body });
    },
  },

  translation: {
    get: () => request<TranslationSettings>('/api/admin/translation'),
    save: (input: TranslationSettingsInput) =>
      request<TranslationSettings>('/api/admin/translation', {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    translate: (input: { text: string; from: TranslationLanguage; to: TranslationLanguage }) =>
      request<{ text: string }>('/api/admin/translate', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
  },

  nav: {
    list: () => request<NavItem[]>('/api/admin/nav'),
    create: (input: NavItemInput) => request<NavItem>('/api/admin/nav', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: NavItemInput) => request<NavItem>(`/api/admin/nav/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/nav/${id}`, { method: 'DELETE' }),
    reorder: (ids: string[]) => request<void>('/api/admin/nav/order', { method: 'PUT', body: JSON.stringify({ ids }) }),
  },

  pages: {
    save: (page: PageName, values: Record<string, BilingualText>) =>
      request<SitePages>(`/api/admin/pages/${page}`, { method: 'PUT', body: JSON.stringify({ values }) }),
    reset: (page: PageName) => request<SitePages>(`/api/admin/pages/${page}`, { method: 'DELETE' }),
  },

  formTemplates: {
    list: () => request<FormTemplate[]>('/api/admin/form-templates'),
    create: (input: FormTemplateInput) => request<FormTemplate>('/api/admin/form-templates', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: FormTemplateInput) => request<FormTemplate>(`/api/admin/form-templates/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/form-templates/${id}`, { method: 'DELETE' }),
  },

  forms: {
    list: () => request<RegistrationForm[]>('/api/admin/forms'),
    create: (input: RegistrationFormInput) => request<RegistrationForm>('/api/admin/forms', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: RegistrationFormInput) => request<RegistrationForm>(`/api/admin/forms/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/admin/forms/${id}`, { method: 'DELETE' }),
    submissions: (id: string) => request<FormSubmission[]>(`/api/admin/forms/${id}/submissions`),
    removeSubmission: (formId: string, submissionId: string) => request<void>(`/api/admin/forms/${formId}/submissions/${submissionId}`, { method: 'DELETE' }),
  },
};

