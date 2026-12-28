import type { PublicationCategory, PublicationStatus } from '../../server/generated/prisma/client';

export interface PublicationSeed {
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
}

export const publications: PublicationSeed[] = [
  {
    docNumber: 'ACT 2025-014',
    titleEn: 'Public Procurement (Amendment) Act 2025',
    titleDv: 'ޕަބްލިކް ޕްރޮކިއުރމަންޓް (އިޞްލާޙު) ޤާނޫނު 2025',
    category: 'law',
    status: 'in_force',
    summaryEn:
      'Amends the Public Procurement Act to strengthen transparency in contract awards, require publication of award notices within five working days, and introduce an independent review panel for complaints.',
    summaryDv:
      'ޕަބްލިކް ޕްރޮކިއުރމަންޓް ޤާނޫނު އިޞްލާޙުކޮށް، ކޮންޓްރެކްޓް ދޫކުރުމުގައި ފާނަވަސްކަން ބަދަހިކޮށް، އަތުލުމުގެ އިޢުލާން 5 ދުވަހުގެ ތެރޭގައި ޝާއިޢުކުރުން ލާޒިމުކޮށް، ޝަކުވާތަކަށް އަޑުއަހާނެ މިނިވަން ރިވިއު ޕެނަލެއް އުފައްދައެވެ.',
    bodyEn: `An Act to amend the Public Procurement Act.

Section 1 — Short title
This Act may be cited as the Public Procurement (Amendment) Act 2025.

Section 2 — Publication of award notices
Every contracting authority shall publish the outcome of a tender award, including the name of the successful bidder and the contract value, within five working days of the award decision.

Section 3 — Independent review panel
An Independent Procurement Review Panel is established to hear complaints from bidders. The Panel must issue a written determination within thirty days.

Section 4 — Commencement
This Act comes into force on the first day of the fourth month after assent.`,
    bodyDv: `ޕަބްލިކް ޕްރޮކިއުރމަންޓް ޤާނޫނު އިޞްލާޙުކުރުމަށް ހެދިފައިވާ ޤާނޫނެކެވެ.

މާއްދާ 1 — ކުރު ނަން
މި ޤާނޫނަށް ކިޔާނީ ޕަބްލިކް ޕްރޮކިއުރމަންޓް (އިޞްލާޙު) ޤާނޫނު 2025 އެވެ.

މާއްދާ 2 — އަތުލުމުގެ އިޢުލާން ޝާއިޢުކުރުން
ކޮންމެ ކޮންޓްރެކްޓިންގ އޮތޯރިޓީއަކުވެސް ޓެންޑަރ އަތުލުމުގެ ނަތީޖާ، ކާމިޔާބުވި ބިޑްކުރި ފަރާތާއި ކޮންޓްރެކްޓްގެ އަދަދު ހިމަނައި، ނިންމުން ނެގުމުގެ 5 ދުވަހުގެ ތެރޭގައި ޝާއިޢުކުރަންވާނެއެވެ.

މާއްދާ 3 — މިނިވަން ރިވިއު ޕެނަލް
ބިޑްކުރާ ފަރާތްތަކުގެ ޝަކުވާ ބަލައިގަންނަން މިނިވަން ޕްރޮކިއުރމަންޓް ރިވިއު ޕެނަލެއް އުފައްދައެވެ. ލިޔުމުން ނިންމުމެއް 30 ދުވަހުގެ ތެރޭގައި ދޫކުރަންވާނެއެވެ.

މާއްދާ 4 — ފެށުން
މި ޤާނޫނު އަމަލުކުރަން ފަށާނީ އެއްބަސްވުމަށްފަހު 4 ވަނަ މަހުގެ ފުރަތަމަ ދުވަހުއެވެ.`,
    publishedDate: '2025-06-30',
    effectiveDate: '2025-10-01',
    tagsEn: ['procurement', 'transparency', 'contracts'],
    tagsDv: ['ޕްރޮކިއުރމަންޓް', 'ފާނަވަސްކަން', 'ކޮންޓްރެކްޓް'],
  },
  {
    docNumber: 'ACT 2024-003',
    titleEn: 'Data Protection Act 2024',
    titleDv: 'ޑޭޓާ ޕްރޮޓެކްޝަން ޤާނޫނު 2024',
    category: 'law',
    status: 'in_force',
    summaryEn:
      'Establishes the Office of the Data Protection Commissioner, sets rules for the collection and processing of personal data by public bodies, and grants citizens rights of access and correction.',
    summaryDv:
      'ޑޭޓާ ޕްރޮޓެކްޝަން ކޮމިޝަނަރުގެ އޮފީސް އުފައްދައި، ސަރުކާރު އިދާރާތަކުން ޒާތީ މަޢުލޫމާތު އެއްކުރުމާއި ބޭނުންކުރުމަށް ގަވާއިދުތައް ކަނޑައަޅައި، ރައްޔިތުންނަށް މަޢުލޫމާތު ބައްލަވާލުމާއި އިޞްލާޙުކުރުމުގެ ޙައްޤު ދެއެވެ.',
    bodyEn: `An Act to protect the privacy of personal data.

Section 1 — Establishment of the Commissioner
There is established the Office of the Data Protection Commissioner.

Section 2 — Rights of data subjects
Every person has the right to access personal data held about them by a public body, and to request correction of inaccurate data.

Section 3 — Obligations of public bodies
Public bodies shall process personal data lawfully, fairly and transparently, and only for the purpose for which it was collected.`,
    bodyDv: `ޒާތީ މަޢުލޫމާތުގެ ޚާއްޞިއްޔަތު ޙިމާޔަތްކުރުމަށް ހެދިފައިވާ ޤާނޫނެކެވެ.

މާއްދާ 1 — ކޮމިޝަނަރުގެ އޮފީސް އުފެއްދުން
ޑޭޓާ ޕްރޮޓެކްޝަން ކޮމިޝަނަރުގެ އޮފީހެއް އުފައްދައެވެ.

މާއްދާ 2 — ޑޭޓާ ސަބްޖެކްޓްތަކުގެ ޙައްޤުތައް
ކޮންމެ މީހަކަށްވެސް ސަރުކާރު އިދާރާއަކު އެމީހާއާ ބެހޭގޮތުން ބަހައްޓާ ޒާތީ މަޢުލޫމާތު ބައްލަވާލުމާއި، ނުރަނގަޅު މަޢުލޫމާތު އިޞްލާޙުކުރުމަށް އެދުމުގެ ޙައްޤު ލިބިގެންވެއެވެ.

މާއްދާ 3 — ސަރުކާރު އިދާރާތަކުގެ ޒިންމާތައް
ސަރުކާރު އިދާރާތަކުން ޒާތީ މަޢުލޫމާތު ޤާނޫނާ އެއްގޮތަށް، އިންޞާފާއި ފާނަވަސްކަމާ އެކު، އެއްކުރި ބޭނުނަށް އެކަނި ބޭނުންކުރަންވާނެއެވެ.`,
    publishedDate: '2024-03-18',
    effectiveDate: '2024-09-01',
    tagsEn: ['data', 'privacy', 'digital'],
    tagsDv: ['ޑޭޓާ', 'ޚާއްޞިއްޔަތު', 'ޑިޖިޓަލް'],
  },
  {
    docNumber: 'REG 2025-021',
    titleEn: 'Environmental Impact Assessment Regulations',
    titleDv: 'ތިމާވެށްޓަށް ކުރާ އަސަރު ބައްލަވާލުމުގެ ގަވާއިދު',
    category: 'regulation',
    status: 'in_force',
    summaryEn:
      'Sets out when an environmental impact assessment is required for public works, the format of the assessment report, and public consultation duties before approval.',
    summaryDv:
      'ސަރުކާރުގެ މަސައްކަތްތަކަށް ތިމާވެށްޓަށް ކުރާ އަސަރު ބައްލަވާލުން ކުރަންޖެހޭނެ ޙާލަތުތައް، ރިޕޯޓުގެ ގޮތްގަނޑު، އަދި ހުއްދަ ދިނުމުގެ ކުރިން ޢާންމު މަޝްވަރާކުރުމުގެ ޒިންމާ ކަނޑައަޅައެވެ.',
    bodyEn: `Regulation 1 — Application
These Regulations apply to all public works projects likely to have a significant effect on the environment.

Regulation 2 — Screening
A contracting authority shall request a screening opinion from the Environment Directorate before tendering any works exceeding the published threshold.

Regulation 3 — Consultation
Where a full assessment is required, the public shall be given not less than twenty-eight days to comment on the assessment report.`,
    bodyDv: `ގަވާއިދު 1 — ޢަމަލުކުރާ ދާއިރާ
ތިމާވެށޓަށް ފާހަގަކުރެވޭ އަސަރެއް ކުރުން އެކަށީގެންވާ ކޮންމެ ސަރުކާރު މަޝްރޫޢަކަށް މި ގަވާއިދު ޢަމަލުކުރާނެއެވެ.

ގަވާއިދު 2 — ސްކްރީނިންގ
ޝާއިޢުކުރެވިފައިވާ ހައިސިއްޔަތުގެ މައްޗަށް އަރާ ކޮންމެ މަސައްކަތެއް ޓެންޑަރކުރުމުގެ ކުރިން ކޮންޓްރެކްޓިންގ އޮތޯރިޓީއަކު އެންވަޔަރަންމަންޓް ޑިރެކްޓަރޭޓުގެ ސްކްރީނިންގ ރައުޔެއް އެދެންވާނެއެވެ.

ގަވާއިދު 3 — މަޝްވަރާ
ފުރިހަމަ އެސެސްމަންޓެއް ބޭނުންވާ ޙާލަތުގައި، އެސެސްމަންޓް ރިޕޯޓާ ބެހޭގޮތުން ޚިޔާލު ފާޅުކުރުމަށް ޢާންމުންނަށް މަދުވެގެން 28 ދުވަހުގެ ފުރުޞަތު ދޭންވާނެއެވެ.`,
    publishedDate: '2025-02-11',
    effectiveDate: '2025-05-01',
    tagsEn: ['environment', 'planning', 'works'],
    tagsDv: ['ތިމާވެށްޓް', 'ޕްލޭނިންގ', 'މަސައްކަތް'],
  },
  {
    docNumber: 'REG 2024-008',
    titleEn: 'Public Financial Management (Amendment) Regulations',
    titleDv: 'ޢާންމު މާލީ އިންތިޒާމްކުރުން (އިޞްލާޙު) ގަވާއިދު',
    category: 'regulation',
    status: 'amended',
    summaryEn:
      'Requires quarterly publication of budget execution reports by every ministry and sets audit trail standards for electronic payment systems. Amended in 2025 to shorten the reporting window.',
    summaryDv:
      'ކޮންމެ ވުޒާރާއަކުވެސް ކުއާޓަރަކަށް އެއްފަހަރު ބަޖެޓް ތަންފީޒު ރިޕޯޓެއް ޝާއިޢުކުރުން ލާޒިމުކޮށް، އިލެކްޓްރޮނިކް ފައިސާ ދޫކުރާ ނިޒާމްތަކަށް އޮޑިޓް ޓްރެއިލް ބެހެއްޓުމުގެ މިންގަނޑު ކަނޑައަޅައެވެ. 2025 ވަނަ އަހަރު ރިޕޯޓުކުރާ މުއްދަތު ކުރުކުރެވިއްޖެއެވެ.',
    bodyEn: `Regulation 1 — Quarterly reports
Every ministry and department shall publish a budget execution report within twenty-one days of the end of each quarter.

Regulation 2 — Audit trail
All electronic payment systems used by public bodies shall retain a complete audit trail for a minimum of ten years.

Amendment of 2025: the reporting window under Regulation 1 was reduced from thirty to twenty-one days.`,
    bodyDv: `ގަވާއިދު 1 — ކުއާޓަރީ ރިޕޯޓްތައް
ކޮންމެ ވުޒާރާއަކާއި ޑިޕާޓްމަންޓަކުވެސް ކޮންމެ ކުއާޓަރެއް ނިމުމަށްފަހު 21 ދުވަހުގެ ތެރޭގައި ބަޖެޓް ތަންފީޒު ރިޕޯޓެއް ޝާއިޢުކުރަންވާނެއެވެ.

ގަވާއިދު 2 — އޮޑިޓް ޓްރެއިލް
ސަރުކާރު އިދާރާތަކުން ބޭނުންކުރާ ކޮންމެ އިލެކްޓްރޮނިކް ފައިސާ ނިޒާމަކުން މަދުވެގެން 10 އަހަރުގެ ފުރިހަމަ އޮޑިޓް ޓްރެއިލެއް ބަހައްޓަންވާނެއެވެ.

2025 ގެ އިޞްލާޙު: ގަވާއިދު 1 ގެ ދަށުން ރިޕޯޓުކުރާ މުއްދަތު 30 ދުވަހުން 21 ދުވަހަށް ކުރުކުރެވިއްޖެއެވެ.`,
    publishedDate: '2024-08-05',
    effectiveDate: '2025-01-01',
    tagsEn: ['finance', 'audit', 'budget'],
    tagsDv: ['މާލިއްޔަތު', 'އޮޑިޓް', 'ބަޖެޓް'],
  },
  {
    docNumber: 'GLD 2025-006',
    titleEn: 'Guidelines on Publishing Open Contract Data',
    titleDv: 'ހުޅުވިފައިވާ ކޮންޓްރެކްޓް ޑޭޓާ ޝާއިޢުކުރުމުގެ މަގުދައްކާ ލިޔުން',
    category: 'guideline',
    status: 'in_force',
    summaryEn:
      'Step-by-step guidance for departments on publishing contract award data in the open data portal, including required fields, data quality checks and publication workflow.',
    summaryDv:
      'ޑިޕާޓްމަންޓްތަކަށް ހުޅުވިފައިވާ ޑޭޓާ ޕޯޓަލްގައި ކޮންޓްރެކްޓް އަތުލުމުގެ މަޢުލޫމާތު ޝާއިޢުކުރުމަށް ފިޔަވަޅުމަތީ އިރުޝާދު، ބޭނުންވާ ފީލްޑްތައް، ޑޭޓާގެ ފެންވަރު ބައްލަވާލުން އަދި ޝާއިޢުކުރާ ދައުރު ހިމެނެއެވެ.',
    bodyEn: `1. Purpose
These guidelines help departments publish contract award data in a consistent, machine-readable form.

2. Required fields
Each published record must include the tender reference, award date, contract value, contractor name and registration number.

3. Quality checks
Before publication, data officers shall verify that every field is complete and that the contract value matches the signed agreement.

4. Workflow
Records are reviewed by a second officer before release. Corrections are published as amendments, never by silent deletion.`,
    bodyDv: `1. ބޭނުން
މި މަގުދައްކާ ލިޔުމަކީ ޑިޕާޓްމަންޓްތަކުން ކޮންޓްރެކްޓް އަތުލުމުގެ ޑޭޓާ އެއްގޮތަކަށް، މެޝިނަށް ކިޔޭގޮތަށް ޝާއިޢުކުރުމަށް އެހީތެރިވާނެ ލިޔުންތަކެކެވެ.

2. ބޭނުންވާ ފީލްޑްތައް
ޝާއިޢުކުރާ ކޮންމެ ރެކޯޑެއްގައި ޓެންޑަރ ރެފަރެންސް، އަތުލި ތާރީޚް، ކޮންޓްރެކްޓްގެ އަދަދު، ކޮންޓްރެކްޓަރުގެ ނަމާއި ރެޖިސްޓްރޭޝަން ނަންބަރު ހިމެންނަންވާނެއެވެ.

3. ފެންވަރު ބައްލަވާލުން
ޝާއިޢުކުރުމުގެ ކުރިން، ޑޭޓާ އޮފިސަރުންނަށް ކޮންމެ ފީލްޑެއް ފުރިހަމަކަމާއި، ކޮންޓްރެކްޓްގެ އަދަދު ސޮއިކުރެވިފައިވާ އެއްބަސްވުމާ ދިމަވެފައިވާކަން ތަޙްޤީޤުކުރަންވާނެއެވެ.

4. ދައުރު
ރެކޯޑްތައް ޝާއިޢުކުރުމުގެ ކުރިން ދެވަނަ އޮފިސަރަކު ބައްލަވާނެއެވެ. އިޞްލާޙުތައް ޝާއިޢުކުރަނީ އިޞްލާޙުތަކެއްގެ ގޮތުގައެވެ، ސިއްރުގައި ޑިލީޓްކޮށްގެން ނޫނެވެ.`,
    publishedDate: '2025-04-22',
    effectiveDate: '2025-07-01',
    tagsEn: ['open data', 'procurement', 'standards'],
    tagsDv: ['ހުޅުވިފައިވާ ޑޭޓާ', 'ޕްރޮކިއުރމަންޓް', 'މިންގަނޑު'],
  },
  {
    docNumber: 'GLD 2025-011',
    titleEn: 'Citizen Participation Framework (Consultation Draft)',
    titleDv: 'ރައްޔިތުން ބައިވެރިވުމުގެ އޮނިގަނޑު (މަޝްވަރާ ޑްރާފް)',
    category: 'guideline',
    status: 'open_consultation',
    summaryEn:
      'Draft framework describing how the public can comment on proposed regulations and planning decisions, including notice periods, hearing procedures and how feedback is recorded. Comments are open until the end of the consultation window.',
    summaryDv:
      'ތަޢާރަފުކުރަން ހުށަހަޅާ ގަވާއިދުތަކާއި ޕްލޭނިންގ ނިންމުންތަކަށް ޢާންމުންނަށް ޚިޔާލު ފާޅުކުރެވޭނެ ގޮތުގެ ޑްރާފް އޮނިގަނޑެކެވެ؛ އިޢުލާނުގެ މުއްދަތުތައް، އަޑުއެހުމުގެ އުޞޫލުތައް އަދި ފީޑްބެކް ރެކޯޑްކުރާ ގޮތް ހިމެނެއެވެ. ޚިޔާލު ފާޅުކުރުމުގެ މުއްދަތު ނިމެންދން ހުޅުވިފައިވެއެވެ.',
    bodyEn: `Draft — for public consultation.

1. Notice of consultation
Proposed regulations shall be published with a plain-language summary and a minimum notice period of thirty days.

2. Public hearings
Where more than fifty written comments are received, a public hearing shall be scheduled within fifteen days of the closing date.

3. Recording of feedback
Every comment shall be logged, and a disposition table published alongside the final regulation explaining how feedback was addressed.`,
    bodyDv: `ޑްރާފް — ޢާންމު މަޝްވަރާއަށެވެ.

1. މަޝްވަރާގެ އިޢުލާނު
ތަޢާރަފުކުރަން ހުށަހަޅާ ގަވާއިދުތައް ދޭހަވާ ބަހުން ލިޔެވިފައިވާ ޚުލާޞާއަކާއި، މަދުވެގެން 30 ދުވަހުގެ އިޢުލާނު މުއްދަތަކާ އެކު ޝާއިޢުކުރަންވާނެއެވެ.

2. ޢާންމު އަޑުއެހުންތައް
ލިޔުމުން 50 އަށްވުރެ ގިނަ ޚިޔާލު ލިބިއްޖެނަމަ، ނިމޭ ދުވަހުން 15 ދުވަހުގެ ތެރޭގައި ޢާންމު އަޑުއެހުމެއް ކަނޑައަޅަންވާނެއެވެ.

3. ފީޑްބެކް ރެކޯޑްކުރުން
ކޮންމެ ޚިޔާލެއް ރެކޯޑްކުރަންވާނެއެވެ؛ އަދި ފީޑްބެކް ބައްލަވައިގެން ކުރެވުނު ކަންތައް ބަޔާންކުރާ ދިސްޕޮޒިޝަން ތާވަލެއް ނިންމާ ގަވާއިދާ އެކު ޝާއިޢުކުރަންވާނެއެވެ.`,
    publishedDate: '2025-11-03',
    effectiveDate: null,
    tagsEn: ['consultation', 'participation', 'draft'],
    tagsDv: ['މަޝްވަރާ', 'ބައިވެރިވުން', 'ޑްރާފް'],
  },
  {
    docNumber: 'REG 2023-002',
    titleEn: 'Government Tenders (Small Works) Regulations 2023',
    titleDv: 'ސަރުކާރު ޓެންޑަރ (ކުދި މަސައްކަތް) ގަވާއިދު 2023',
    category: 'regulation',
    status: 'repealed',
    summaryEn:
      'Formerly set simplified tender procedures for small public works. Repealed in 2025 and replaced by the Small Works Framework under the Public Procurement (Amendment) Act 2025.',
    summaryDv:
      'ކުދި ސަރުކާރު މަސައްކަތްތަކަށް އާންމުކުރެވިފައިވި ޓެންޑަރ އުޞޫލުތައް ކަނޑައަޅައިދިނެވެ. 2025 ވަނަ އަހަރު މި ގަވާއިދު ބާޠިލުކޮށް، ޕަބްލިކް ޕްރޮކިއުރމަންޓް (އިޞްލާޙު) ޤާނޫނު 2025 ގެ ދަށުން ކުދި މަސައްކަތުގެ އޮނިގަނޑުން ބަދަލުކުރެވިއްޖެއެވެ.',
    bodyEn: `Note — This regulation was repealed with effect from 1 March 2025 by the Small Works Framework.

Historical text is retained for reference by researchers and auditors.

Regulation 1 — Simplified procedure
Contracts below the threshold in the Schedule may be awarded after obtaining not less than three written quotations.`,
    bodyDv: `ނޯޓް — މި ގަވާއިދު 2025 މާރިޗް 1 އިން ފެށިގެން ކުދި މަސައްކަތުގެ އޮނިގަނޑުން ބާޠިލުކުރެވިއްޖެއެވެ.

ތާރީޚީ ލިޔުން ދިރާސާކުރާ ފަރާތްތަކާއި އޮޑިޓަރުންނަށް ރެފަރެންސްއެއްގެ ގޮތުގައި ބަހައްޓައެވެ.

ގަވާއިދު 1 — އާންމުކުރެވިފައިވާ އުޞޫލު
ޝެޑިއުލްގައި ބަޔާންކޮށްފައިވާ ހައިސިއްޔަތުގެ ދަށުގައިވާ ކޮންޓްރެކްޓްތައް އަތުލެވޭނީ މަދުވެގެން ތިން ލިޔުމުން ހުށަހެޅިފައިވާ އަގު ލިސްޓަކަށްފަހުއެވެ.`,
    publishedDate: '2023-01-30',
    effectiveDate: '2023-04-01',
    tagsEn: ['procurement', 'small works', 'historical'],
    tagsDv: ['ޕްރޮކިއުރމަންޓް', 'ކުދި މަސައްކަތް', 'ތާރީޚީ'],
  },
];
