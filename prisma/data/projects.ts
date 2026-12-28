import type {
  MilestoneStatus,
  ProjectSector,
  ProjectStatus,
} from '../../server/generated/prisma/client';

export interface MilestoneSeed {
  titleEn: string;
  titleDv: string;
  status: MilestoneStatus;
  dueDate: string | null;
  sortOrder: number;
}

export interface ProjectSeed {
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
  milestones: MilestoneSeed[];
}

export const projects: ProjectSeed[] = [
  {
    reference: 'TND/2024/031',
    titleEn: 'Harbour Road Duplication — Phase 2',
    titleDv: 'ހާބަރ ރޯޑް ދީބެލްކުރުން — ދެވަނަ މަރުޙަލާ',
    sector: 'transport',
    districtEn: 'Coastal District',
    districtDv: 'އައްސޭރި ސަރަޙައްދު',
    contractorEn: 'Meridian Civil Group',
    contractorDv: 'Meridian Civil Group',
    awardAmount: 48.6,
    awardDate: '2024-09-12',
    dueDate: '2026-08-30',
    progress: 62,
    status: 'on_track',
    descriptionEn:
      'Duplication of 7.4 km of Harbour Road to ease congestion between the port and the eastern industrial estates, including two new overpasses and a shared pedestrian and cycle path. Funded under the National Infrastructure Programme.',
    descriptionDv:
      'ހާބަރ ރޯޑްގެ 7.4 ކިލޯމީޓަރު ދީބެލްކުރުން — ބަނދަރާއި އިރުމަތީ އިންޑަސްޓްރިއަލް ސަރަޙައްދާ ދެމެދުގެ ހަރުފަޅުކަން ކުޑަކުރުމަށް، ދެ އާ އޯވަރޕާސް އަދި ހަމައެކު ފަތުވެރިންނާއި ބައިސިކަލް ދަތުރުކުރާ މަގެއް ހިމެނެއެވެ. ޤައުމީ އިންފްރާސްޓްރަކްޗަރ ޕްރޮގްރާމްގެ ދަށުން ފައިސާ ދެވެއެވެ.',
    milestones: [
      {
        titleEn: 'Detailed design approval',
        titleDv: 'ތަފްޞީލީ ޑިޒައިން ހުއްދަ',
        status: 'complete',
        dueDate: '2025-01-20',
        sortOrder: 1,
      },
      {
        titleEn: 'Utility relocation',
        titleDv: 'ޔުޓިލިޓީ ބަދަލުކުރުން',
        status: 'complete',
        dueDate: '2025-04-30',
        sortOrder: 2,
      },
      {
        titleEn: 'Overpass 1 substructure',
        titleDv: 'އޯވަރޕާސް 1 ގެ ދަށް ބައި',
        status: 'complete',
        dueDate: '2025-08-15',
        sortOrder: 3,
      },
      {
        titleEn: 'Overpass 2 substructure',
        titleDv: 'އޯވަރޕާސް 2 ގެ ދަށް ބައި',
        status: 'in_progress',
        dueDate: '2025-12-20',
        sortOrder: 4,
      },
      {
        titleEn: 'Pavement works',
        titleDv: 'މަގު ހެދުން',
        status: 'in_progress',
        dueDate: '2026-04-10',
        sortOrder: 5,
      },
      {
        titleEn: 'Pedestrian and cycle path',
        titleDv: 'ފަތުވެރިންނާއި ބައިސިކަލް މަގު',
        status: 'not_started',
        dueDate: '2026-06-30',
        sortOrder: 6,
      },
      {
        titleEn: 'Final handover',
        titleDv: 'ފަހު ޙަވާލުކުރުން',
        status: 'not_started',
        dueDate: '2026-08-30',
        sortOrder: 7,
      },
    ],
  },
  {
    reference: 'TND/2025/007',
    titleEn: 'Regional Water Resilience Scheme — North Basin',
    titleDv: 'ސަރަޙައްދީ ފެން ދެމެހެއްޓެނިވިކަމުގެ އޯކިއުލް — އުތުރު ބޭސިން',
    sector: 'water',
    districtEn: 'North Basin',
    districtDv: 'އުތުރު ބޭސިން',
    contractorEn: 'AquaTerra Utilities JV',
    contractorDv: 'AquaTerra Utilities JV',
    awardAmount: 31.2,
    awardDate: '2025-02-20',
    dueDate: '2027-02-15',
    progress: 24,
    status: 'delayed',
    descriptionEn:
      'Construction of two storage reservoirs and 18 km of trunk mains to secure dry-season supply for the North Basin. Progress is behind schedule following an extended wet-weather stand-down; a revised programme has been agreed with the contractor.',
    descriptionDv:
      'އުތުރު ބޭސިންގެ ހަނަފަސް މޫސުމުގެ ފެން ލިބޭނެކަން ކަށަވަރުކުރުމަށް ދެ ފެން ރައްކާކުރާ ފާލުން އަދި 18 ކިލޯމީޓަރުގެ މައި ޕައިޕްތައް ހެދުން. ދިގުލައިގެން އައި ވިއްސާރަ މޫސުމުގެ ސަބަބުން މަސައްކަތް ލަސްވެފައިވެއެވެ؛ ކޮންޓްރެކްޓަރާ އެކު އާ ޕްރޮގްރާމެއްގައި އެއްބަސްވެފައިވެއެވެ.',
    milestones: [
      {
        titleEn: 'Site establishment',
        titleDv: 'ސައިޓް ޤާއިމުކުރުން',
        status: 'complete',
        dueDate: '2025-05-10',
        sortOrder: 1,
      },
      {
        titleEn: 'Reservoir 1 excavation',
        titleDv: 'ރިޒަވައާ 1 ކޮނެގަތުން',
        status: 'in_progress',
        dueDate: '2025-11-30',
        sortOrder: 2,
      },
      {
        titleEn: 'Reservoir 2 excavation',
        titleDv: 'ރިޒަވައާ 2 ކޮނެގަތުން',
        status: 'delayed',
        dueDate: '2026-02-28',
        sortOrder: 3,
      },
      {
        titleEn: 'Trunk mains laying',
        titleDv: 'މައި ޕައިޕް އަޅަން ފެށުން',
        status: 'not_started',
        dueDate: '2026-07-31',
        sortOrder: 4,
      },
      {
        titleEn: 'Commissioning',
        titleDv: 'ކޮމިޝަނިންގ',
        status: 'not_started',
        dueDate: '2027-02-15',
        sortOrder: 5,
      },
    ],
  },
  {
    reference: 'TND/2024/019',
    titleEn: 'Solar Array and Storage — Central Hospital Campus',
    titleDv: 'ސޯލާ އެރޭ އާއި ސްޓޯރޭޖް — ސެންޓްރަލް ހޮސްޕިޓަލް ކެމްޕަސް',
    sector: 'energy',
    districtEn: 'Capital Territory',
    districtDv: 'ކެޕިޓަލް ޓެރިޓަރީ',
    contractorEn: 'Solstice Power Ltd',
    contractorDv: 'Solstice Power Ltd',
    awardAmount: 9.8,
    awardDate: '2024-06-03',
    dueDate: '2025-12-01',
    progress: 100,
    status: 'completed',
    descriptionEn:
      "Installation of a 4.2 MW rooftop and carpark solar array with battery storage across the Central Hospital campus, expected to offset roughly a third of the site's grid demand. Commissioning tests passed in November.",
    descriptionDv:
      'ސެންޓްރަލް ހޮސްޕިޓަލް ކެމްޕަސްގައި 4.2 މެގަވޮޓްގެ ޗާޓުމަތި އަދި ކާރު ޕާކުގައި ސޯލާ ޕެނަލް އަދި ބެޓެރީ ސްޓޯރޭޖް ހަރުކުރުން. މިތާގެ ގްރިޑް ބޭނުންކުރާ ހަކަތުގެ ތިން ބައިކުޅަ އެއްބައި ކުޑަކުރެވޭނެކަމަށް ބެލެވެއެވެ. ނޮވެމްބަރުގައި ކޮމިޝަނިންގ ޓެސްޓްތައް ކާމިޔާބުވެއްޖެއެވެ.',
    milestones: [
      {
        titleEn: 'Design and approvals',
        titleDv: 'ޑިޒައިން އަދި ހުއްދަތައް',
        status: 'complete',
        dueDate: '2024-09-30',
        sortOrder: 1,
      },
      {
        titleEn: 'Panel installation',
        titleDv: 'ޕެނަލް ހަރުކުރުން',
        status: 'complete',
        dueDate: '2025-05-30',
        sortOrder: 2,
      },
      {
        titleEn: 'Battery storage install',
        titleDv: 'ބެޓެރީ ސްޓޯރޭޖް ހަރުކުރުން',
        status: 'complete',
        dueDate: '2025-08-15',
        sortOrder: 3,
      },
      {
        titleEn: 'Grid connection and commissioning',
        titleDv: 'ގްރިޑް ގުޅުން އަދި ކޮމިޝަނިންގ',
        status: 'complete',
        dueDate: '2025-11-20',
        sortOrder: 4,
      },
    ],
  },
  {
    reference: 'TND/2025/014',
    titleEn: 'Twelve New Primary Classrooms — Valleyview Cluster',
    titleDv: 'ބާރަ އާ ޕްރައިމަރީ ކްލާސްރޫމް — ވެލީވިއު ކްލަސްޓަރ',
    sector: 'education',
    districtEn: 'Valleyview',
    districtDv: 'ވެލީވިއު',
    contractorEn: 'Brightline Constructors',
    contractorDv: 'Brightline Constructors',
    awardAmount: 6.4,
    awardDate: '2025-03-30',
    dueDate: '2026-05-31',
    progress: 41,
    status: 'on_track',
    descriptionEn:
      'Construction of twelve permanent classrooms, a library extension and accessible sanitary facilities across three schools in the Valleyview cluster, replacing demountable buildings first installed in 2009.',
    descriptionDv:
      'ވެލީވިއު ކްލަސްޓަރގެ ތިން ސްކޫލެއްގައި ބާރަ ދާއިމީ ކްލާސްރޫމް، ލައިބްރަރީ އިތުރުކުރުން އަދި ފަސޭހަކަން ލިބޭ ސިއްޙީ ތަންތަން ހެދުން. 2009 ގައި ހެދި ދަލގަނޑު އިމާރާތްތަކުގެ ބަދަލުގައެވެ.',
    milestones: [
      {
        titleEn: 'Site clearance',
        titleDv: 'ސައިޓް ސާފުކުރުން',
        status: 'complete',
        dueDate: '2025-06-30',
        sortOrder: 1,
      },
      {
        titleEn: 'Foundations and slab',
        titleDv: 'ފައުންޑޭޝަން އަދި ސްލެބް',
        status: 'in_progress',
        dueDate: '2025-12-15',
        sortOrder: 2,
      },
      {
        titleEn: 'Structure and roof',
        titleDv: 'އިމާރާތާއި ޗާޓު',
        status: 'not_started',
        dueDate: '2026-02-28',
        sortOrder: 3,
      },
      {
        titleEn: 'Fitout and handover',
        titleDv: 'ފިޓްއައުޓް އަދި ޙަވާލުކުރުން',
        status: 'not_started',
        dueDate: '2026-05-31',
        sortOrder: 4,
      },
    ],
  },
  {
    reference: 'TND/2025/022',
    titleEn: 'Integrated Health Records Platform',
    titleDv: 'އިންޓެގްރޭޓެޑް ހެލްތް ރެކޯޑް ޕްލެޓްފޯމް',
    sector: 'digital',
    districtEn: 'Nationwide',
    districtDv: 'ޤައުމީ ފެންވަރު',
    contractorEn: 'Corvus Systems',
    contractorDv: 'Corvus Systems',
    awardAmount: 14.75,
    awardDate: '2025-05-15',
    dueDate: '2027-01-31',
    progress: 18,
    status: 'at_risk',
    descriptionEn:
      'Rollout of a unified electronic health records platform across regional clinics. The project is at risk owing to outstanding security accreditation for the data centre; the Directorate has escalated to the Chief Information Officer with a recovery plan due.',
    descriptionDv:
      'ސަރަޙައްދީ ކްލިނިކްތަކުގައި އެއްބައިވާ އިލެކްޓްރޮނިކް ހެލްތް ރެކޯޑް ޕްލެޓްފޯމެއް ބޭނުންކުރުން ފެށުން. ޑޭޓާ ސެންޓަރުގެ ސެކިއުރިޓީ އެކްރެޑިޓޭޝަން ބާކީވުމުގެ ސަބަބުން މަޝްރޫޢު ނުރައްކާތެރި ޙާލަތުގައިވެއެވެ؛ ޑިރެކްޓަރޭޓުން މި ކަން ޗީފް އިންފޮމޭޝަން އޮފިސަރަށް ގެންގޮސްފައިވާއިރު، ރިކަވަރީ ޕްލޭނެއް ތައްޔާރުކުރަމުން ދެއެވެ.',
    milestones: [
      {
        titleEn: 'Data centre build',
        titleDv: 'ޑޭޓާ ސެންޓަރ ހެދުން',
        status: 'complete',
        dueDate: '2025-08-30',
        sortOrder: 1,
      },
      {
        titleEn: 'Security accreditation',
        titleDv: 'ސެކިއުރިޓީ އެކްރެޑިޓޭޝަން',
        status: 'delayed',
        dueDate: '2025-10-31',
        sortOrder: 2,
      },
      {
        titleEn: 'Pilot clinic rollout',
        titleDv: 'ޕައިލެޓް ކްލިނިކް ރޯލްއައުޓް',
        status: 'not_started',
        dueDate: '2026-06-30',
        sortOrder: 3,
      },
      {
        titleEn: 'Nationwide rollout',
        titleDv: 'ޤައުމީ ފެންވަރަށް ރޯލްއައުޓް',
        status: 'not_started',
        dueDate: '2027-01-31',
        sortOrder: 4,
      },
    ],
  },
  {
    reference: 'TND/2024/044',
    titleEn: 'Civic Square Refurbishment',
    titleDv: 'ސިވިކް ސްކޮއެރ އާކުރުން',
    sector: 'public_buildings',
    districtEn: 'Capital Territory',
    districtDv: 'ކެޕިޓަލް ޓެރިޓަރީ',
    contractorEn: 'Stonebridge Restoration',
    contractorDv: 'Stonebridge Restoration',
    awardAmount: 5.3,
    awardDate: '2024-11-08',
    dueDate: '2025-10-31',
    progress: 96,
    status: 'on_track',
    descriptionEn:
      'Heritage-sensitive refurbishment of Civic Square, including stone restoration, accessibility upgrades to the public gallery, and a new cooling plant. Final finishes and inspection of the gallery ramp are in progress.',
    descriptionDv:
      'ތާރީޚީ އަގުހުރި ސިވިކް ސްކޮއެރ އާކުރުން — ހިލަ ދާއިމީކުރުން، ޢާންމު ގެލެރީއަށް ފަސޭހަކަން އިތުރުކުރުން އަދި އާ ފިނިކުރާ ޕްލާންޓެއް. ގެލެރީ ރޭމްޕުގެ ފަހު ފިނިޝިންގ އަދި ބައްލަވާލުން ކުރިއަށްދަނީއެވެ.',
    milestones: [
      {
        titleEn: 'Stone restoration',
        titleDv: 'ހިލަ ދާއިމީކުރުން',
        status: 'complete',
        dueDate: '2025-05-31',
        sortOrder: 1,
      },
      {
        titleEn: 'Cooling plant replacement',
        titleDv: 'ފިނިކުރާ ޕްލާންޓް ބަދަލުކުރުން',
        status: 'complete',
        dueDate: '2025-07-31',
        sortOrder: 2,
      },
      {
        titleEn: 'Gallery accessibility works',
        titleDv: 'ގެލެރީ ފަސޭހަކަން ހެދުން',
        status: 'complete',
        dueDate: '2025-09-30',
        sortOrder: 3,
      },
      {
        titleEn: 'Final inspection',
        titleDv: 'ފަހު ބައްލަވާލުން',
        status: 'in_progress',
        dueDate: '2025-10-31',
        sortOrder: 4,
      },
    ],
  },
  {
    reference: 'TND/2025/003',
    titleEn: 'Rural Health Clinics Upgrade — Eastern Province',
    titleDv: 'ރަށްފުށުގެ ސިއްޙީ ކްލިނިކްތައް އާކުރުން — އިރުމަތީ ޕްރޮވިންސް',
    sector: 'health',
    districtEn: 'Eastern Province',
    districtDv: 'އިރުމަތީ ޕްރޮވިންސް',
    contractorEn: 'Consolidated Health Build Co',
    contractorDv: 'Consolidated Health Build Co',
    awardAmount: 22.1,
    awardDate: '2025-01-27',
    dueDate: '2026-11-30',
    progress: 33,
    status: 'on_track',
    descriptionEn:
      'Upgrade of six rural clinics to minimum service standards: new consultation wings, reliable power with backup generation, water storage, and telehealth rooms connected to the regional hospital network.',
    descriptionDv:
      'ހަ ރަށްފުށު ކްލިނިކެއް އެންމެ ދަށް ހިދުމަތުގެ މިންގަނޑަށް އާކުރުން: އާ މަޝްވަރާ ބައިތައް، ބެކަޕް ޖެނެރޭޓަރާ އެކު ދެމެހެއްޓެނިވި ހަކަތް، ފެން ރައްކާކުރުން، އަދި ސަރަޙައްދީ ހޮސްޕިޓަލް ނެޓްވޯކާ ގުޅިފައިވާ ޓެލެހެލްތު ކޮޓަރިތައް.',
    milestones: [
      {
        titleEn: 'Clinic 1 and 2 upgrade',
        titleDv: 'ކްލިނިކް 1 އަދި 2 އާކުރުން',
        status: 'complete',
        dueDate: '2025-07-31',
        sortOrder: 1,
      },
      {
        titleEn: 'Clinic 3 and 4 upgrade',
        titleDv: 'ކްލިނިކް 3 އަދި 4 އާކުރުން',
        status: 'in_progress',
        dueDate: '2026-01-31',
        sortOrder: 2,
      },
      {
        titleEn: 'Clinic 5 and 6 upgrade',
        titleDv: 'ކްލިނިކް 5 އަދި 6 އާކުރުން',
        status: 'not_started',
        dueDate: '2026-06-30',
        sortOrder: 3,
      },
      {
        titleEn: 'Telehealth commissioning',
        titleDv: 'ޓެލެހެލްތު ކޮމިޝަނިންގ',
        status: 'not_started',
        dueDate: '2026-11-30',
        sortOrder: 4,
      },
    ],
  },
];
