# Nellaidhoo Council Digital Governance & Website Platform

**Master Implementation Plan**

Version: 1.0  
Date: December 2026  
Organization: Nellaidhoo Council  
Platform: Public Council Website, Administration CMS and Digital Governance Records

---

# 1. Executive Summary

## 1.1 Project Vision

Develop a comprehensive, bilingual Digital Governance and Content Management Platform for Nellaidhoo Council.

The platform will replace or substantially modernize the current CMS and provide a unified system for managing:

- The official Nellaidhoo Council website.
- Council members, WDC members and staff.
- Council and WDC organizational structures.
- Council and WDC sittings, agendas and attendance.
- Official minutes, resolutions and decisions.
- Committees and appointments.
- Publications, policies, guidelines and regulations.
- News, announcements, tenders and public notices.
- Events, photographs and media galleries.
- Island development projects and progress.
- Six-monthly, annual and other official reports.
- Public services and downloadable forms.
- Website configuration, navigation, branding and media.
- Administrative users, permissions, approval workflows and audit records.

The platform must function as both a public information website and an internal administrative system for managing the Council's institutional information.

## 1.2 Core Objectives

1. Establish a single source of truth for Council, WDC, staff and governance information.
2. Provide a consistent English and Dhivehi experience with proper RTL support.
3. Digitize the management of Council and WDC sittings and official records.
4. Improve public access to Council decisions, publications, reports and development information.
5. Introduce controlled content preparation, review, approval and publication.
6. Preserve historical institutional records across Council terms.
7. Reduce duplicate data entry and manual document management.
8. Provide a modern, secure and maintainable CMS.
9. Prepare the platform for future online services and GIS integration.
10. Improve transparency and accessibility of public information.

## 1.3 Guiding Principles

- One source of truth for people and governance records.
- Structured records rather than unorganized text and file uploads.
- Bilingual by design, not as an afterthought.
- Public information separated from internal administrative information.
- Approval and accountability for official publications.
- Historical records must remain available and traceable.
- Reusable documents and media rather than duplicate uploads.
- Secure defaults and least-privilege access.
- Responsive, accessible and mobile-first public interfaces.
- Incremental implementation and migration without unnecessary disruption.

---

# 2. Project Scope

## 2.1 Public Website

The public website will provide the official digital presence of Nellaidhoo Council.

### Main sections

1. Home
2. About Nellaidhoo
3. About the Council
4. Council Members
5. Council Organizational Structure
6. Council Committees
7. Council Sittings
8. Council Decisions and Resolutions
9. Women's Development Committee (WDC)
10. WDC Members and Structure
11. WDC Sittings
12. Announcements and Public Notices
13. News and Updates
14. Events and Activities
15. Photo and Video Galleries
16. Publications and Downloads
17. Reports and Transparency
18. Island Development Projects
19. Public Services and Forms
20. Contact and Location

Navigation must be configurable through the CMS rather than hardcoded into the public frontend.

## 2.2 Administration CMS

The administrative system will provide modules for:

- Dashboard
- People and Governance
- Council Members
- WDC Members
- Staff
- Organizational Structure
- Council Terms and Appointments
- Council Sittings
- WDC Sittings
- Agendas and Attendance
- Committees
- Decisions and Resolutions
- Document Repository
- Reports
- Development Projects
- Pages and Content
- Announcements
- News
- Events and Galleries
- Publications
- Public Services
- Media Library
- Menu Builder
- Branding and Appearance
- Social Links
- General Settings
- Users and Permissions
- Approval Workflows
- Audit Logs
- System Health and Maintenance

## 2.3 Future Scope

The architecture should support future integration with:

- Online applications and public service requests.
- Council payment systems.
- GIS maps and public land information.
- Public project monitoring maps.
- Public meeting registration.
- Citizen feedback and complaints.
- Email and SMS notifications.
- Public data APIs.
- Additional government systems.

These features should not delay the initial delivery of the core website and governance platform.

---

# 3. System Architecture

## 3.1 Recommended Architecture

Use a modular monolithic architecture initially.

The public website and administration CMS should be separate application areas, but they should share the same core business logic and database.

This avoids unnecessary microservice complexity while maintaining clear module boundaries.

### Logical architecture

Public Website (Next.js)
- English interface
- Dhivehi interface
- Public records and directories
- Search and downloads
- News, reports and projects

Administration CMS (Next.js)
- Dashboard
- Governance management
- Content management
- Document management
- Workflow approvals
- System configuration

Shared Application Layer
- Authentication and authorization
- Validation
- Business services
- Publishing engine
- Audit logging
- Document and media services

Data Layer
- PostgreSQL
- Prisma ORM
- Object storage
- Cache and background jobs

Infrastructure
- Deployment and hosting
- HTTPS
- Backups
- Monitoring
- Error tracking

## 3.2 Recommended Technology Stack

| Layer | Technology |
|---|---|
| Framework | Next.js App Router |
| Language | TypeScript, strict mode |
| UI | Tailwind CSS |
| Components | shadcn/ui and Radix UI |
| Icons | Lucide |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | Auth.js / compatible session-based authentication |
| Validation | Zod |
| Forms | React Hook Form |
| Tables | TanStack Table |
| Data fetching | Server Components, Server Actions and REST where appropriate |
| Rich text | TipTap |
| Drag and drop | dnd-kit |
| Charts | Recharts |
| Maps | Leaflet / OpenStreetMap |
| Image processing | Sharp |
| Storage | S3-compatible storage or Cloudflare R2 |
| Background jobs | Redis-backed worker when required |
| Testing | Vitest and Playwright |
| Error monitoring | Sentry or equivalent |
| Deployment | Vercel or compatible Node.js hosting |

Technology versions must be selected and locked at project setup. Avoid mixing incompatible Prisma, Next.js or authentication versions.

## 3.3 Application Structure

Recommended project structure:

```text
src/
├── app/
│   ├── (public)/
│   │   ├── [locale]/
│   │   └── api/
│   ├── (admin)/
│   │   └── admin/
│   └── api/
│
├── modules/
│   ├── auth/
│   ├── users/
│   ├── people/
│   ├── governance/
│   ├── council/
│   ├── wdc/
│   ├── staff/
│   ├── terms/
│   ├── sittings/
│   ├── attendance/
│   ├── committees/
│   ├── resolutions/
│   ├── documents/
│   ├── reports/
│   ├── projects/
│   ├── content/
│   ├── news/
│   ├── events/
│   ├── galleries/
│   ├── services/
│   ├── media/
│   ├── navigation/
│   ├── workflows/
│   ├── notifications/
│   └── audit/
│
├── components/
│   ├── ui/
│   ├── public/
│   ├── admin/
│   └── shared/
│
├── lib/
│   ├── auth/
│   ├── db/
│   ├── permissions/
│   ├── storage/
│   ├── validation/
│   ├── localization/
│   └── utilities/
│
└── styles/
```

Each module should contain its own:
- Types
- Validation schemas
- Business services
- Database access
- API handlers
- UI components
- Tests

Business logic must not be duplicated between API routes, server actions and frontend components.

## 3.4 Public and Admin Routing

Recommended public URLs:

```text
/en
/dv

/en/about
/en/council
/en/council/members
/en/council/structure
/en/council/committees
/en/council/sittings
/en/council/resolutions

/en/wdc
/en/wdc/members
/en/wdc/sittings

/en/announcements
/en/news
/en/events
/en/gallery
/en/publications
/en/reports
/en/projects
/en/services
/en/contact
```

Dhivehi routes should use equivalent localized routes or a consistent locale-routing strategy.

Administration:

```text
/admin
/admin/governance
/admin/people
/admin/council-members
/admin/wdc-members
/admin/staff
/admin/structure
/admin/sittings
/admin/wdc-sittings
/admin/committees
/admin/resolutions
/admin/documents
/admin/reports
/admin/projects
/admin/content
/admin/news
/admin/events
/admin/galleries
/admin/publications
/admin/services
/admin/media
/admin/navigation
/admin/settings
/admin/users
/admin/workflows
/admin/audit-logs
```

Administration routes must never be exposed as public content.

---

# 4. Public Website Design and Information Architecture

## 4.1 Homepage

The homepage should provide a clear overview of Council activities and the most relevant public information.

Recommended sections:

1. Main hero banner.
2. Council introduction.
3. Quick access to Council services.
4. Latest announcements.
5. Upcoming Council and WDC sittings.
6. Latest Council news.
7. Island development highlights.
8. Latest publications.
9. Latest reports.
10. Recent events and photographs.
11. Council contact information.
12. Footer with navigation and social media.

Homepage sections should be configurable through the CMS.

## 4.2 About Nellaidhoo

Include:

- Island introduction.
- Island history.
- Geographic information.
- Population and statistics, where verified.
- Location and map.
- Economy and community information.
- Important facilities.
- Photographs and historical media.

Content should be bilingual and editable through the CMS.

## 4.3 About the Council

Include:

- Council introduction.
- Council responsibilities.
- Council history.
- Current Council members.
- Council term.
- President and Vice President.
- Council organizational structure.
- Committees.
- Council contact information.

Past Council terms and historical members should be accessible through an archive.

## 4.4 Council Members

Public member profiles should include:

- Full name EN/DV.
- Photograph.
- Position.
- Council term.
- Appointment period.
- Relevant public biography.
- Public contact details, if approved.
- Committee memberships.
- Current or former status.

The CMS must distinguish a person's identity from their individual appointments and membership periods.

## 4.5 Council Organizational Structure

Provide a visual structure chart.

Requirements:

- Hierarchical display.
- Linked member profiles.
- Position labels in both languages.
- Department or administrative unit nodes.
- Active and historical structure.
- Sortable hierarchy.
- Mobile-friendly display.
- Print-friendly version.

The structure must use existing Person and Appointment records rather than independently entered names.

## 4.6 Council Committees

Each committee should have:

- Committee name EN/DV.
- Description.
- Establishment date.
- Current status.
- Chairperson.
- Vice Chairperson.
- Secretary.
- Members.
- Appointment periods.
- Related sittings.
- Documents and reports.

## 4.7 Council Sittings

The public listing should support:

- Search by sitting number.
- Year filter.
- Sitting type filter.
- Date filter.
- Status filter.
- Document availability.

Each sitting detail page should include, where approved for publication:

- Official sitting number.
- Sitting type.
- Date and time.
- Venue.
- Presiding member.
- Agenda.
- Attendance.
- Minutes.
- Related documents.
- Resolutions and decisions.

Weekly, monthly and quarterly sitting publication should be supported through the same structured records. Frequency should be a reporting or calendar classification, not a restriction on the sitting types that can be recorded.

## 4.8 WDC Section

Provide a separate WDC public area.

Include:

- WDC introduction.
- Current WDC members.
- WDC organizational structure.
- WDC sittings.
- WDC agendas.
- WDC attendance.
- WDC minutes.
- WDC activities.
- WDC reports.
- WDC photographs and events.

The WDC must have its own administrative permissions while sharing the common Person, Document, Media and Workflow systems.

## 4.9 News and Announcements

Maintain separate content types.

News:
- Council activities.
- Community activities.
- Development updates.
- Events.
- Official visits.
- Public programmes.

Announcements:
- Public notices.
- Meeting announcements.
- Service interruptions.
- Deadlines.
- Application notices.
- Official circulars.

Both should support bilingual content, featured images, categories, tags, attachments, publication dates, expiry dates and approval.

## 4.10 Events and Galleries

An Event record should be separate from its Gallery.

Event information:
- Title EN/DV.
- Description EN/DV.
- Event date.
- Location.
- Category.
- Featured image.
- Related news.
- Gallery.

Gallery information:
- Gallery title.
- Related event.
- Date.
- Description.
- Photographs.
- Captions.
- Credits.
- Alt text.

This prevents duplicate event records and repeated media uploads.

## 4.11 Publications

Provide a central publication directory.

Categories:

- Guidelines.
- Rules and regulations.
- Policies.
- Council publications.
- WDC publications.
- Forms.
- Circulars.
- Official notices.
- Manuals.
- Other approved publications.

Features:
- Search.
- Category filtering.
- Year filtering.
- Document preview.
- Download.
- Document reference.
- Publication date.
- Version information.
- Related documents.

## 4.12 Reports and Transparency

Create a dedicated reporting and transparency centre.

Report types:

- Six-monthly Council reports.
- Annual Council reports.
- Island Development Plan reports.
- WDC reports.
- LGA-related reports.
- Project progress reports.
- Other official reports.

Each report should have a reporting period and publication date.

The system should also maintain internal preparation and submission tracking.

## 4.13 Development Projects

Provide a structured public development project directory.

Project information:

- Project title EN/DV.
- Project reference.
- Sector.
- Description.
- Funding source.
- Implementing agency.
- Contractor, if applicable.
- Approved budget, where public.
- Start date.
- Expected completion date.
- Actual completion date.
- Current status.
- Verified progress percentage.
- Location.
- Project photographs.
- Related documents.
- Progress updates.

Project statuses:

- Planned.
- Procurement.
- Ongoing.
- Delayed.
- Suspended.
- Completed.
- Cancelled.

Progress must be updated through dated records, with the responsible user recorded.

A future version can display projects on an interactive island GIS map.

## 4.14 Public Services and Forms

Each service should include:

- Service name.
- Description.
- Eligibility.
- Required documents.
- Application procedure.
- Applicable fees.
- Processing time, where defined.
- Responsible department.
- Contact information.
- Downloadable forms.
- Online application URL, where available.

The service directory should be capable of linking to future digital service applications.

## 4.15 Contact and Location

Include:

- Council contact details.
- Email.
- Telephone.
- Office address.
- Office opening hours.
- Location map.
- Social media.
- Contact form, if enabled.

The contact form must include spam prevention and controlled notification routing.

---

# 5. CMS Administration Modules

## 5.1 Dashboard

The administration dashboard should show:

- Total published pages.
- Draft content.
- Pending approvals.
- Upcoming Council sittings.
- Upcoming WDC sittings.
- Recent administrative activity.
- Latest announcements.
- Reports due.
- Recent uploads.
- Project status summary.
- System health.

Dashboard widgets should be permission-aware.

## 5.2 People and Governance

A unified person directory must be the source of truth for Council members, WDC members, staff, committee participants and organizational structure.

A person should be created once and linked to multiple appointments.

Person fields:

- ID.
- Full name EN/DV.
- Photograph.
- Public biography EN/DV.
- Address EN/DV, if required.
- Public contact details.
- Private contact details with restricted access.
- Record status.
- Created and updated timestamps.

## 5.3 Membership and Appointments

Support:

- Council membership.
- WDC membership.
- Staff appointments.
- Committee appointments.
- Other authorized institutional roles.

Every appointment should have:

- Person.
- Institution or body.
- Position.
- Term.
- Start date.
- End date.
- Appointment status.
- Sort order.
- Supporting document, where applicable.

Historical appointments must not be overwritten.

## 5.4 Council Terms

A Term record should contain:

- Term name or number.
- Start date.
- End date.
- Institution/body.
- Status.
- Related appointments.

Past terms must remain accessible.

## 5.5 Organizational Structure Builder

Use a visual hierarchy editor.

Features:

- Drag and drop.
- Parent/child relationships.
- Link existing Person records.
- Create department or generic organizational nodes.
- Bilingual position labels.
- Preview.
- Version history.
- Publish approval.

## 5.6 Sittings Management

Separate Council and WDC sittings using a shared sitting engine with a body field.

Sitting fields:

- Official reference.
- Body.
- Sitting type.
- Category.
- Date.
- Start and end time.
- Venue.
- Presiding member.
- Status.
- Title EN/DV.
- Description EN/DV.
- Agenda.
- Attendance.
- Documents.
- Decisions.
- Publication state.

Support:

- Draft.
- Scheduled.
- In progress.
- Completed.
- Postponed.
- Adjourned.
- Cancelled.
- Archived.

The actual sitting status and public publishing status must be separate concepts.

## 5.7 Agenda Builder

Features:

- Add, edit and delete agenda items.
- Drag-and-drop ordering.
- Bilingual title and description.
- Agenda item reference.
- Responsible person, if applicable.
- Outcome or decision.
- Supporting documents.
- Internal notes.
- Public visibility control.

An agenda item must not automatically become a published decision.

## 5.8 Attendance Management

Automatically populate attendance from the active membership of the relevant body on the sitting date.

Attendance statuses:

- Present.
- Absent.
- On leave.
- Excused.

Features:

- Mark all present.
- Individual status editing.
- Bulk update.
- Attendance remarks.
- Recorded by.
- Updated by.
- Timestamp.
- Attendance report.

Attendance history must remain intact when members leave their positions.

## 5.9 Decisions and Resolutions

Introduce a dedicated Resolution entity.

Fields:

- Resolution reference.
- Title EN/DV.
- Description EN/DV.
- Related sitting.
- Related agenda item.
- Decision date.
- Status.
- Responsible department or person.
- Supporting documents.
- Implementation updates.
- Public visibility.
- Approval status.

This module allows decisions to be tracked independently from the meeting at which they were made.

## 5.10 Document Repository

All official documents should be stored centrally and reused across modules.

Document metadata:

- Title EN/DV.
- Reference number.
- Category.
- Document type.
- Official date.
- Publication date.
- Reporting period, where applicable.
- Related sitting.
- Related agenda item.
- Related resolution.
- Related project.
- Related report.
- File.
- Version.
- Language.
- Visibility.
- Approval status.
- Created by.
- Approved by.

Visibility levels:

- Public.
- Restricted.
- Internal.

Documents should be private by default. Public access must require an explicit publication decision.

Document versions should preserve previous files and their publication history.

## 5.11 Reports Management

The reporting module should provide an internal report preparation and publication register.

Fields:

- Report type.
- Report title.
- Reporting period.
- Due date.
- Responsible officer.
- Preparation status.
- Review status.
- Approval status.
- Submission date, if applicable.
- Publication date.
- Document reference.
- Supporting documents.

Provide a calendar and dashboard for upcoming and overdue reports.

## 5.12 Development Projects Management

The project module should maintain a project register, progress history, financial information where authorized, photographs and documents.

Progress changes must be recorded as dated updates rather than simply overwriting a percentage.

## 5.13 Pages and Content

The CMS should support:

- Static pages.
- Landing pages.
- Bilingual rich-text content.
- Hero banners.
- Page sections.
- Featured content.
- SEO metadata.
- Scheduled publishing.
- Preview.
- Revision history.
- Approval.

Use reusable page templates rather than unrestricted page construction for every page.

## 5.14 News and Announcements

Support separate content types with shared publishing infrastructure.

Features:

- Bilingual titles and content.
- Categories.
- Tags.
- Featured images.
- Attachments.
- Related events.
- Author.
- Reviewer.
- Publication date.
- Expiry date.
- Scheduled publication.
- Archive.

## 5.15 Events and Galleries

The administration interface should allow an editor to create an event and attach a gallery without recreating the event information.

Support bulk photo uploads, image optimization, captions, credits and alt text.

## 5.16 Public Services

Allow authorized editors to manage the service directory and downloadable application forms.

## 5.17 Media Library

Central media library with:

- Image and video records.
- Document assets.
- Search and filters.
- Upload progress.
- Image cropping.
- Automatic optimization.
- Thumbnail generation.
- Alt text.
- Captions.
- Copyright/credit.
- Usage tracking.
- File replacement.
- Orphaned media detection.

---

# 6. Settings and Appearance Redesign

The current CMS settings analysis identifies several usability issues. The redesigned settings interface must address them directly.

## 6.1 General Settings

Organization Profile:

- Council name EN/DV.
- Address EN/DV.
- About text EN/DV.
- Contact email.
- Contact telephone.
- Website URL.
- Logo.
- Favicon.

Design requirements:

- Consistent bilingual field pairing.
- Proper Dhivehi RTL layout.
- Adequate input widths.
- Live public header preview.
- Image crop and preview.
- Automatic favicon generation from one master image.

Do not require users to upload six different favicon files.

## 6.2 Menu Builder

Replace manual position numbers with a visual drag-and-drop menu tree.

Menu item types:

- Group.
- Internal page.
- External URL.
- Dynamic collection.

Each item should contain:

- Internal key.
- Public title EN/DV.
- Target type.
- Target path or URL.
- Parent item.
- Sort order.
- Visibility.
- Optional opening behavior.

Features:

- Nesting.
- Reordering.
- Desktop preview.
- Mobile preview.
- Validation of broken links.
- Duplicate key detection.
- Save draft.
- Publish changes.

## 6.3 Branding and Page Hero

Provide a searchable page selector.

Hero media modes:

- None.
- Image.
- Video embed or streaming URL.

Do not permit image and video hero modes to be independently enabled at the same time.

Settings:

- Height.
- Background.
- Text color.
- Overlay.
- Overlay opacity.
- Image focal point.
- Title EN/DV.
- Description EN/DV.

Provide a live preview showing the actual text on the selected media.

Use visual color pickers and preset brand colors instead of raw CSS value inputs.

## 6.4 Social Links

Support dynamic social platforms, including:

- Facebook.
- YouTube.
- Instagram.
- X.
- TikTok.
- LinkedIn.
- Viber.
- WhatsApp.

Features:

- Platform-specific URL validation.
- Enable/disable.
- Ordering.
- Preview.
- Clear platform labels.

Do not permit a URL for one platform to be saved under another platform without validation.

## 6.5 Maintenance Mode

Maintenance settings should support:

- Enable/disable.
- Confirmation modal.
- Bilingual title.
- Bilingual message.
- Expected return time.
- Scheduled start and end.
- Secure staff bypass.
- Maintenance preview.

The bypass mechanism must use secure, expiring authentication and must not expose a predictable public token.

## 6.6 System Health

Display:

- Database status.
- Storage usage.
- Application status.
- Last successful backup.
- Background job failures.
- Publishing failures.
- Recent system errors.
- Pending approvals.

Technical details must only be visible to authorized administrators.

---

# 7. Bilingual and Localization Strategy

## 7.1 Languages

Primary languages:

- Dhivehi (dv).
- English (en).

Dhivehi must use RTL layout and a suitable self-hosted Thaana font.

## 7.2 Localization Requirements

- Proper `dir="rtl"` for Dhivehi.
- Correct text alignment.
- Language-aware navigation.
- Language-aware SEO metadata.
- Language-aware document labels.
- Consistent date and number formatting.
- Responsive bilingual forms.
- Correct handling of mixed English and Dhivehi content.

## 7.3 Content Translation

Use explicit translation actions.

Translation workflow:

1. Editor writes source-language content.
2. Editor requests translation.
3. System generates translated draft.
4. Translation receives a Needs Review status.
5. Authorized reviewer checks the translation.
6. Reviewer marks it reviewed.
7. Content can proceed through the publishing workflow.

Machine-translated official content must not be published automatically.

## 7.4 Translation Data

Use a consistent localization pattern.

For public content, use translation records or validated JSONB structures.

For important governance records, maintain structured relational data with localized text fields or translations.

Language completion should be tracked separately from publication approval.

---

# 8. Approval and Publishing Workflows

## 8.1 Workflow Engine

Introduce a reusable workflow engine rather than implementing separate approval logic in every module.

Workflow stages:

Draft → Submitted → Under Review → Changes Requested or Approved → Scheduled → Published → Archived.

## 8.2 Approval Configuration

Different content types should have different approval policies.

Examples:

News:
- Editor.
- Reviewer.
- Authorized publisher.

Council minutes:
- Secretariat preparation.
- Authorized review.
- Official approval.
- Publication.

WDC records:
- WDC-authorized preparation.
- WDC review and approval.
- Publication.

Reports:
- Responsible officer.
- Reviewer.
- Authorized approver.
- Publication.

## 8.3 Workflow History

Every approval action should record:

- Entity type.
- Entity ID.
- Workflow stage.
- User.
- Action.
- Timestamp.
- Comments.
- Previous status.
- New status.

## 8.4 Revision Management

Published content must not be silently overwritten.

Maintain:

- Revision number.
- Previous content.
- Changed by.
- Changed date.
- Change reason.
- Approval status.
- Publication date.

For official documents, retain previous published versions and clearly identify the current version.

---

# 9. Database Architecture

## 9.1 Core Database Principles

- PostgreSQL relational database.
- Prisma ORM.
- Foreign-key integrity.
- Unique constraints.
- Indexed search fields.
- JSONB only where appropriate.
- Explicit deletion and retention policies.
- Audit records for important changes.
- No duplicate person records.
- Historical data preservation.

## 9.2 Main Database Models

### Identity and Access

- User
- Role
- Permission
- UserRole
- RolePermission
- Session
- LoginEvent

### People and Governance

- Person
- Term
- Membership
- Appointment
- OrganizationUnit
- StructureNode
- Committee
- CommitteeMembership

### Sittings

- Sitting
- SittingAgenda
- SittingAttendance
- Resolution
- ResolutionUpdate

### Documents

- Document
- DocumentVersion
- DocumentRelation
- DocumentCategory

### Reports and Projects

- Report
- ReportPeriod
- DevelopmentProject
- ProjectUpdate
- ProjectCategory
- ProjectDocument

### Content

- Page
- PageRevision
- PageSection
- NewsArticle
- Announcement
- Event
- Gallery
- GalleryItem
- Publication
- Service

### Media and Navigation

- MediaAsset
- MediaUsage
- MenuItem
- PageHero
- SocialLink

### Workflows and Auditing

- WorkflowDefinition
- WorkflowInstance
- WorkflowStep
- ApprovalAction
- AuditLog
- Notification
- Redirect

### System

- OrganizationSettings
- SystemSetting
- MaintenanceSettings
- ScheduledTask

## 9.3 Important Relationships

Person:
- Has many appointments.
- Has many memberships.
- May appear in multiple organizational units.
- May have committee memberships.
- May have attendance records.

Sitting:
- Belongs to a body.
- Has many agenda items.
- Has many attendance records.
- Has many related documents.
- May have resolutions.

Document:
- Has many versions.
- May be related to multiple entities.
- Has one central identity.
- Has explicit access and publication status.

DevelopmentProject:
- Has many progress updates.
- Has many documents.
- Has many media assets.
- May have a GIS location.

Event:
- May have one or more galleries.
- May be related to news content.

## 9.4 Database Integrity

Use:

- Unique official references.
- Unique membership and attendance constraints.
- Transactions for related updates.
- Foreign keys.
- Appropriate indexes.
- Controlled cascades.
- Soft deletion where historical retention is necessary.

Do not cascade-delete official records simply because a person, committee or content item is no longer active.

---

# 10. API and Business Logic Architecture

## 10.1 API Principles

Use REST endpoints or server actions according to the operation.

All write operations must:

- Authenticate the user.
- Check permissions.
- Validate input.
- Execute business rules.
- Record audit history.
- Return consistent responses.

## 10.2 API Groups

Authentication:
- `/api/auth/*`

People:
- `/api/people`
- `/api/people/[id]`

Governance:
- `/api/terms`
- `/api/appointments`
- `/api/structure`
- `/api/committees`

Sittings:
- `/api/sittings`
- `/api/sittings/[id]/agenda`
- `/api/sittings/[id]/attendance`
- `/api/sittings/[id]/documents`

Resolutions:
- `/api/resolutions`

Documents:
- `/api/documents`
- `/api/documents/[id]/versions`

Reports:
- `/api/reports`

Projects:
- `/api/projects`
- `/api/projects/[id]/updates`

Content:
- `/api/pages`
- `/api/news`
- `/api/announcements`
- `/api/events`
- `/api/galleries`
- `/api/publications`
- `/api/services`

Administration:
- `/api/admin/users`
- `/api/admin/roles`
- `/api/admin/settings`
- `/api/admin/navigation`
- `/api/admin/workflows`
- `/api/admin/audit`

Public APIs should expose only published and authorized information.

## 10.3 Business Logic Services

Important services:

- PersonService
- AppointmentService
- SittingService
- AttendanceService
- ResolutionService
- DocumentService
- ReportService
- ProjectService
- PublishingService
- WorkflowService
- MediaService
- AuditService
- NotificationService

Keep business rules outside UI components.

---

# 11. Security Architecture

## 11.1 Authentication

Requirements:

- Secure login.
- Password hashing.
- Password reset.
- Session management.
- Optional or enforced MFA for privileged roles.
- Session revocation.
- Login rate limiting.
- Secure cookies.
- Administrative account protection.

## 11.2 Role-Based and Permission-Based Access

Roles should group permissions rather than directly control every operation.

Suggested roles:

- SUPER_ADMIN
- COUNCIL_ADMIN
- COUNCIL_SECRETARIAT
- WDC_ADMIN
- WDC_EDITOR
- CONTENT_EDITOR
- CONTENT_REVIEWER
- DOCUMENT_MANAGER
- PROJECT_EDITOR
- VIEWER

Permissions should be granular.

Examples:

- `council.members.create`
- `council.members.update`
- `council.sittings.create`
- `council.sittings.approve`
- `council.sittings.publish`
- `wdc.sittings.manage`
- `documents.create`
- `documents.approve`
- `documents.publish`
- `reports.manage`
- `projects.update`
- `website.pages.manage`
- `settings.manage`
- `users.manage`
- `audit.view`

## 11.3 Data Access

Separate:

- Public information.
- Internal administrative information.
- Restricted records.
- Private personal information.

Do not assume that all information stored in a public-facing entity is safe to display.

## 11.4 File Security

- Private storage by default.
- MIME type verification.
- File signature validation.
- File size limits.
- Malware scanning where supported.
- Safe download headers.
- Restricted access to internal files.
- Presigned uploads.
- Controlled public file URLs.

## 11.5 Audit Logging

Record:

- User.
- Action.
- Entity.
- Entity ID.
- Timestamp.
- Before and after values where appropriate.
- IP address or request metadata where appropriate.
- Outcome.

Audit logs should be append-only for normal application users.

## 11.6 Backup and Recovery

- Automated PostgreSQL backups.
- Object storage versioning or replication.
- Defined retention policy.
- Encrypted backup storage.
- Backup monitoring.
- Periodic restore testing.
- Documented disaster recovery procedure.

---

# 12. Search, Notifications and Public Integration

## 12.1 Search

Initial search can use PostgreSQL full-text search and indexed fields.

Search should cover:

- Pages.
- People.
- Sittings.
- Resolutions.
- Documents.
- Publications.
- Reports.
- News.
- Announcements.
- Projects.

Dhivehi search quality must be tested separately. If PostgreSQL search is insufficient, introduce a dedicated search engine later.

## 12.2 Notifications

Internal notifications:

- New content submitted.
- Approval requested.
- Changes requested.
- Content approved.
- Publication completed.
- Upcoming sitting.
- Report approaching deadline.
- Failed publishing job.

Email notifications may use the Council's authorized Office 365 mail configuration.

## 12.3 Public Feeds

Future public integrations:

- RSS/Atom news feed.
- Public sitting calendar in iCalendar format.
- Public document API.
- Public project data API.
- Public report index.

Only published information should be exposed.

---

# 13. Media and Document Storage

## 13.1 Storage Architecture

Use object storage for media and documents rather than storing large files directly in PostgreSQL.

PostgreSQL stores metadata and references.

Object storage contains:

- Images.
- Videos or video references.
- PDFs.
- Reports.
- Publications.
- Other authorized files.

## 13.2 Image Processing

Use Sharp for:

- Resizing.
- WebP/AVIF generation.
- Thumbnails.
- Responsive image variants.
- Favicon generation.
- Image optimization.

## 13.3 Video

Avoid large raw video uploads through the application server.

Prefer:
- YouTube/Vimeo embeds where appropriate.
- Cloudflare Stream or equivalent for hosted streaming.
- Restricted upload limits for supported media workflows.

## 13.4 Document Preview

Provide in-browser PDF preview where supported.

The original uploaded document must be retained as the source file.

---

# 14. UI/UX Design System

## 14.1 Public Website

Design direction:

- Institutional and professional.
- Clean typography.
- Deep teal or council brand identity.
- Appropriate gold or accent highlights.
- Strong contrast.
- Clear information hierarchy.
- Responsive layouts.
- Mobile-first navigation.

The visual design should remain consistent with the Council's identity and existing public website.

## 14.2 Administration Interface

Design direction:

- Clean workspace.
- Neutral background.
- White content cards.
- Consistent borders and spacing.
- Clear page headers.
- Searchable data tables.
- Contextual actions.
- Responsive drawers and dialogs.
- Consistent save, preview and publish actions.

## 14.3 Reusable Components

- PageHeader
- Breadcrumbs
- DataTable
- BilingualField
- BilingualRichTextEditor
- MediaUploader
- DocumentUploader
- DocumentPreview
- ApprovalPanel
- WorkflowTimeline
- AuditTimeline
- AttendanceGrid
- MenuTree
- OrganizationChart
- ColorPicker
- LivePreview
- SearchCommandPalette
- ConfirmDialog
- StatusBadge
- EmptyState
- SkeletonLoader

## 14.4 Accessibility

Target WCAG 2.2 AA where practical.

Include:

- Keyboard navigation.
- Visible focus.
- Accessible form labels.
- Screen-reader support.
- Sufficient contrast.
- Alternative text.
- RTL accessibility testing.
- Mobile touch targets.

---

# 15. Migration from Current CMS

Migration must be treated as a formal project workstream.

## 15.1 Discovery

Audit:

- Current database schema.
- Existing CMS features.
- Public routes.
- Menus.
- Settings.
- Council information.
- Members.
- Sitting records.
- News and announcements.
- Publications.
- Uploaded documents.
- Images.
- User accounts.
- Existing permissions.

## 15.2 Migration Mapping

Map existing data into the new model.

Examples:

- Existing members → Person and Appointment.
- Existing sittings → Sitting.
- Existing agenda records → SittingAgenda.
- Existing attendance → SittingAttendance.
- Existing documents → Document and DocumentVersion.
- Existing news → NewsArticle.
- Existing publications → Publication.
- Existing settings → OrganizationSettings.
- Existing menus → MenuItem.
- Existing media → MediaAsset.

## 15.3 Migration Rules

- Preserve original records.
- Deduplicate people carefully.
- Preserve historical memberships.
- Retain document references.
- Preserve original files.
- Validate bilingual content.
- Generate migration error reports.
- Avoid silently dropping unsupported content.

## 15.4 URL Migration

Create a route mapping between the old and new public URLs.

Implement permanent redirects where appropriate.

Test:
- Existing indexed pages.
- Existing document links.
- Existing language routes.
- External links to Council publications.

## 15.5 Migration Verification

Before production:

- Compare source and target record counts.
- Verify document accessibility.
- Verify images.
- Verify bilingual content.
- Check public URLs.
- Check historical records.
- Obtain administrative approval of the migrated content.

---

# 16. Testing and Quality Assurance

## 16.1 Unit Tests

Test:

- Validation schemas.
- Permission checks.
- Appointment date logic.
- Sitting workflows.
- Attendance calculations.
- Approval transitions.
- Document relationships.
- Publishing rules.
- URL validation.

## 16.2 Integration Tests

Test:

- Database operations.
- API authorization.
- Workflow approvals.
- File uploads.
- Audit logging.
- Public content visibility.
- Scheduled publication.

## 16.3 End-to-End Tests

Critical flows:

1. Create a person.
2. Appoint a Council member.
3. Build organizational structure.
4. Create a Council sitting.
5. Add agenda items.
6. Record attendance.
7. Attach minutes.
8. Submit for approval.
9. Approve and publish.
10. View public sitting details.
11. Create a WDC sitting.
12. Publish a report.
13. Create a project update.
14. Create a news article and gallery.
15. Reorder website navigation.
16. Enable maintenance mode safely.

## 16.4 Bilingual Testing

Native Dhivehi review must verify:

- Thaana font rendering.
- RTL direction.
- Mixed-language text.
- Date formatting.
- Text truncation.
- Responsive layout.
- Translation completeness.
- Public document labels.

## 16.5 Performance

Target:

- Fast public page loading.
- Optimized image delivery.
- Cached public content.
- Efficient database queries.
- Reliable file downloads.
- Good Core Web Vitals.
- Lighthouse accessibility score above 95 as a target.

---

# 17. Implementation Roadmap

The following is the recommended delivery sequence. The estimates are planning ranges, not fixed contractual deadlines. Actual duration depends on staffing, data quality and approval requirements.

## Phase 0 — Discovery and Requirements

Estimated: 1–2 weeks.

Activities:
- Inspect the current CMS.
- Audit the database.
- Review the current public website.
- Inventory content and media.
- Confirm governance workflows.
- Confirm roles and responsibilities.
- Finalize domain and hosting arrangements.
- Approve the target architecture.

Deliverables:
- Requirements document.
- Database migration inventory.
- User and permission matrix.
- Approved design direction.
- Technical implementation specification.

## Phase 1 — Platform Foundation

Estimated: 2–3 weeks.

Activities:
- Repository setup.
- Database setup.
- Authentication.
- Permissions.
- Admin layout.
- Public layout.
- Bilingual framework.
- Audit logging.
- Media storage.
- Workflow foundation.
- General settings.

Deliverable:
A working platform foundation with secure administration and bilingual public structure.

## Phase 2 — People and Governance

Estimated: 2–3 weeks.

Activities:
- Person management.
- Council members.
- WDC members.
- Staff.
- Council terms.
- Appointments.
- Committees.
- Organizational structure builder.
- Historical membership.

Deliverable:
Unified people and governance management.

## Phase 3 — Sittings and Official Records

Estimated: 3–4 weeks.

Activities:
- Council sitting management.
- WDC sitting management.
- Agenda builder.
- Attendance.
- Document attachments.
- Minutes.
- Decisions and resolutions.
- Public sitting pages.
- Approval workflows.

Deliverable:
Complete Council and WDC sitting management.

## Phase 4 — Website Content and Publications

Estimated: 3–4 weeks.

Activities:
- Page management.
- Hero builder.
- Menu builder.
- News.
- Announcements.
- Publications.
- Document repository.
- Media library.
- Social links.
- Public downloads.

Deliverable:
Full public content management.

## Phase 5 — Reports and Development

Estimated: 2–3 weeks.

Activities:
- Report register.
- Six-monthly reporting.
- Annual reports.
- Development Plan reporting.
- LGA-related reporting.
- Project registry.
- Progress updates.
- Public transparency centre.

Deliverable:
Reporting and development information platform.

## Phase 6 — Events, Services and Public Enhancements

Estimated: 1–2 weeks.

Activities:
- Event management.
- Galleries.
- Public services.
- Downloadable forms.
- Public calendar.
- Search improvements.

Deliverable:
Complete public website feature set.

## Phase 7 — Migration, QA and Launch

Estimated: 2–3 weeks.

Activities:
- Data migration.
- File migration.
- URL redirects.
- Security testing.
- Performance testing.
- Bilingual verification.
- Staff training.
- Production deployment.

Deliverable:
Production-ready Council website and CMS.

### Overall planning estimate

Approximately 16–24 weeks, depending on the actual migration workload, team size and complexity of approval procedures.

A usable foundation can be released earlier, but the full platform should not be considered complete until governance records, publishing, migration and quality assurance have been verified.

---

# 18. Acceptance Criteria

The project should be considered ready for launch when the following conditions are met.

## Public Website

- English and Dhivehi versions work correctly.
- Dhivehi pages display proper RTL.
- Public pages are responsive.
- Council and WDC information is accessible.
- Sittings and documents can be browsed.
- Publications and reports can be searched.
- News and announcements are accessible.
- Events and galleries work.
- Project information is available.
- Public pages do not expose drafts or restricted records.

## CMS

- Authorized users can log in.
- Permissions are enforced on the server.
- People are stored without duplication.
- Council and WDC records are manageable.
- Sittings, agendas and attendance work.
- Documents can be reused.
- Content approval works.
- Revisions are retained.
- Menu and branding settings work.
- Media uploads are validated.
- Audit logs capture important changes.

## Security and Operations

- Administrative access is protected.
- Sensitive data is not publicly exposed.
- Backups run successfully.
- A restoration test has been completed.
- Monitoring is operational.
- Production deployment is documented.
- Staff have received training.

---

# 19. Risks and Mitigation

| Risk | Mitigation |
|---|---|
| Incomplete legacy data | Conduct discovery and migration inventory first |
| Duplicate people | Use a unified Person model and review matching records |
| Incorrect historical records | Preserve source records and require verification |
| Bilingual content gaps | Track translation completeness and require review |
| Unauthorized publication | Enforce permission and approval checks server-side |
| Document exposure | Private storage by default and controlled publication |
| Large media uploads | Direct object storage uploads and image processing |
| Scope expansion | Separate core delivery from future enhancements |
| Staff adoption | Provide training and simple administrative workflows |
| Hosting failures | Backups, monitoring and recovery procedures |
| Broken old links | Maintain redirects and test indexed URLs |

---

# 20. Project Deliverables

The complete implementation should produce:

1. Public Nellaidhoo Council website.
2. Administration CMS.
3. PostgreSQL database and Prisma schema.
4. Authentication and permission system.
5. People and governance module.
6. Council and WDC sitting management.
7. Attendance and agenda management.
8. Decisions and resolutions module.
9. Document repository.
10. Reports management.
11. Development project registry.
12. News and announcement management.
13. Events and gallery management.
14. Publications management.
15. Public services directory.
16. Bilingual page and navigation management.
17. Media library.
18. Approval and publishing engine.
19. Audit logging.
20. Migration scripts and reports.
21. Automated tests.
22. Deployment and backup documentation.
23. Administrator user guide.
24. Staff training material.

---

# 21. Recommended Development Priorities

The implementation should follow these priorities.

**Priority 1 — Platform foundation**
- Authentication.
- Permissions.
- Bilingual framework.
- Database.
- Audit logging.
- Media and document storage.
- Workflow engine.

**Priority 2 — Institutional governance**
- People.
- Council and WDC.
- Terms and appointments.
- Organizational structure.
- Sittings.
- Attendance.
- Agendas.
- Resolutions.

**Priority 3 — Public information**
- Publications.
- Documents.
- Pages.
- Announcements.
- News.
- Reports.

**Priority 4 — Development and community**
- Development projects.
- Project progress.
- Events.
- Galleries.
- Public services.

**Priority 5 — Advanced capabilities**
- Public APIs.
- GIS integration.
- Calendar subscriptions.
- Notifications.
- Advanced search.
- Citizen-facing digital services.

---

# 22. Final Architecture Recommendation

Build the platform as a modular, bilingual Council governance and public information system, not simply a redesigned CMS.

The public website should be the presentation layer of structured institutional records. The administration CMS should manage the information, approvals, documents and publishing lifecycle behind it.

The most important architectural decisions are:

1. A unified Person and Appointment model.
2. Shared Council and WDC sitting infrastructure.
3. Central document and media repositories.
4. Independent approval and publication states.
5. Permanent historical records.
6. Granular role and permission management.
7. Complete audit history.
8. A consistent bilingual content architecture.
9. Public information generated only from approved records.
10. Incremental migration and implementation.

This approach will give Nellaidhoo Council a platform capable of supporting its public website, institutional governance, official records, reporting and future digital services without repeatedly rebuilding the underlying system.
