// Controlled initial configuration for the endorsed Nellaidhoo Council
// organisational structure.
//
// Safety:
//   - Dry-run by default: prints existing records and the planned hierarchy.
//   - Requires --apply to write anything.
//   - Never deletes existing records: existing active units/groups/posts are
//     deactivated and kept (with all assignment history) as a preserved archive.
//   - Creates the endorsed structure as a working draft only; publication still
//     goes through the CMS review workflow (draft -> submit -> approve/publish).
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../server/generated/prisma/client';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required.');
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

type UnitKey =
  | 'root'
  | 'council-members'
  | 'wdc'
  | 'secretary-general'
  | 'corporate'
  | 'section'
  | 'municipal'
  | 'esd';

interface OfficialUnit {
  key: UnitKey;
  code: string;
  nameEn: string;
  nameDv: string;
  descriptionEn: string;
  descriptionDv: string;
  kind: string;
  parentKey: UnitKey | null;
  sortOrder: number;
}

type GroupKey =
  | 'council-members'
  | 'wdc-members'
  | 'secretary-general'
  | 'corporate-head'
  | 'finance-officer'
  | 'computer-technician'
  | 'corporate-aco'
  | 'legal-officer'
  | 'council-assistant'
  | 'section-head'
  | 'municipal-head'
  | 'municipal-aco'
  | 'municipal-ca'
  | 'miskithu-ca'
  | 'waste-ca'
  | 'driver'
  | 'esd-head'
  | 'esd-aco'
  | 'preschool-teacher'
  | 'preschool-ca'
  | 'sports-counselor';

interface OfficialGroup {
  key: GroupKey;
  code: string;
  unitKey: UnitKey;
  titleEn: string;
  titleDv: string;
  descriptionEn: string;
  category: string;
  isLeadership: boolean;
  countsInEstablishment: boolean;
  gradeRange: string;
  employmentType: string;
  reportsToKey: GroupKey | null;
  sortOrder: number;
  quantity: number;
}

const OFFICIAL_UNITS: OfficialUnit[] = [
  {
    key: 'root',
    code: 'COUNCIL-ROOT',
    nameEn: 'Thiladhunmathee Dhekunuburi Nellaidhoo Council',
    nameDv: 'ތިލަދުންމަތީ ދެކުނުބުރީ ނެލަދޫ ކައުންސިލް',
    descriptionEn: 'The endorsed organisational structure of Nellaidhoo Council.',
    descriptionDv: 'ނެލަދޫ ކައުންސިލްގެ ތަސްދީގުކޮށްފައިވާ އޮނިގަނޑު.',
    kind: 'root',
    parentKey: null,
    sortOrder: 0,
  },
  {
    key: 'council-members',
    code: 'COUNCIL-MEMBERS',
    nameEn: 'Council Members',
    nameDv: 'ކައުންސިލް މެންބަރުން',
    descriptionEn: 'Governance branch of elected Council members.',
    descriptionDv: 'އިންތިޚާބުކުރެވިފައިވާ ކައުންސިލް މެންބަރުންގެ ގަވަނަންސް ބައި.',
    kind: 'governance',
    parentKey: 'root',
    sortOrder: 10,
  },
  {
    key: 'wdc',
    code: 'COUNCIL-WDC',
    nameEn: 'Women Development Committee',
    nameDv: 'އަންހެން ތަރައްޤީގެ ކޮމިޓީ',
    descriptionEn: 'Lateral Women Development Committee branch.',
    descriptionDv: 'އަންހެން ތަރައްޤީގެ ކޮމިޓީގެ ވަކި ބައި.',
    kind: 'committee',
    parentKey: 'root',
    sortOrder: 20,
  },
  {
    key: 'secretary-general',
    code: 'COUNCIL-SG',
    nameEn: 'Secretary General',
    nameDv: 'ސެކްރެޓަރީ ޖެނެރަލް',
    descriptionEn: 'Administrative leadership of the Council.',
    descriptionDv: 'ކައުންސިލްގެ އިދާރީ ލީޑަރޝިޕް.',
    kind: 'secretariat',
    parentKey: 'root',
    sortOrder: 30,
  },
  {
    key: 'corporate',
    code: 'UNIT-CORPORATE',
    nameEn: 'Corporate Affairs Unit',
    nameDv: 'ކޯޕަރޭޓް އެފެއާޒް ޔުނިޓް',
    descriptionEn: 'Finance, IT, administration and legal posts.',
    descriptionDv: 'ފައިނޭންސް، އައިޓީ، އެޑްމިނިސްޓްރޭޝަން އަދި ލީގަލް މަގާމުތައް.',
    kind: 'corporate',
    parentKey: 'secretary-general',
    sortOrder: 10,
  },
  {
    key: 'section',
    code: 'SECTION-ESM',
    nameEn: 'Economic, Social and Municipal Services Section',
    nameDv: 'އިގްތިސާދީ، އިޖުތިމާޢީ އަދި މުނިސިޕަލް ޚިދުމަތްތަކުގެ ސެކްޝަން',
    descriptionEn: 'Two subordinate operational units.',
    descriptionDv: 'ދެ ބައިވަރު އޮޕަރޭޝަނަލް ޔުނިޓް.',
    kind: 'section',
    parentKey: 'secretary-general',
    sortOrder: 20,
  },
  {
    key: 'municipal',
    code: 'UNIT-MUNICIPAL',
    nameEn: 'Municipal Service & Infrastructure Management Unit',
    nameDv: 'މުނިސިޕަލް ޚިދުމަތާއި ބިނާރާއި ތަޢުމީރާތް މެނޭޖްމަންޓް ޔުނިޓް',
    descriptionEn: 'Municipal, Miskithu, waste, driver and related posts.',
    descriptionDv: 'މުނިސިޕަލް، މިސްކިތު، ވޭސްޓް، ޑްރައިވަރާއި ގުޅުންހުރި މަގާމުތައް.',
    kind: 'unit',
    parentKey: 'section',
    sortOrder: 10,
  },
  {
    key: 'esd',
    code: 'UNIT-ESD',
    nameEn: 'Economic & Social Development Unit',
    nameDv: 'އިގްތިސާދީ އަދި އިޖުތިމާޢީ ތަރައްޤީގެ ޔުނިޓް',
    descriptionEn: 'Development, preschool, sports and related posts.',
    descriptionDv: 'ތަރައްޤީ، ޕްރީސްކޫލް، ސްޕޯޓްސް އަދި ގުޅުންހުރި މަގާމުތައް.',
    kind: 'unit',
    parentKey: 'section',
    sortOrder: 20,
  },
];

const OFFICIAL_GROUPS: OfficialGroup[] = [
  {
    key: 'council-members',
    code: 'GRP-COUNCIL-MEMBERS',
    unitKey: 'council-members',
    titleEn: 'Council Members',
    titleDv: 'ކައުންސިލް މެންބަރުން',
    descriptionEn: 'Governance branch members.',
    category: 'governance',
    isLeadership: false,
    countsInEstablishment: true,
    gradeRange: '',
    employmentType: 'elected',
    reportsToKey: null,
    sortOrder: 10,
    quantity: 5,
  },
  {
    key: 'wdc-members',
    code: 'GRP-WDC-MEMBERS',
    unitKey: 'wdc',
    titleEn: 'Women Development Committee Members',
    titleDv: 'އަންހެން ތަރައްޤީގެ ކޮމިޓީ މެންބަރުން',
    descriptionEn: 'Women Development Committee branch members.',
    category: 'governance',
    isLeadership: false,
    countsInEstablishment: true,
    gradeRange: '',
    employmentType: 'elected',
    reportsToKey: null,
    sortOrder: 10,
    quantity: 5,
  },
  {
    key: 'secretary-general',
    code: 'GRP-SECRETARY-GENERAL',
    unitKey: 'secretary-general',
    titleEn: 'Secretary General',
    titleDv: 'ސެކްރެޓަރީ ޖެނެރަލް',
    descriptionEn: 'Administrative head of the Council.',
    category: 'leadership',
    isLeadership: true,
    countsInEstablishment: false,
    gradeRange: '',
    employmentType: 'permanent',
    reportsToKey: null,
    sortOrder: 10,
    quantity: 1,
  },
  {
    key: 'corporate-head',
    code: 'GRP-CORP-ACE',
    unitKey: 'corporate',
    titleEn: 'Assistant Council Executive',
    titleDv: 'އެސިސްޓަންޓް ކައުންސިލް އެގްޒެކްޓިވް',
    descriptionEn: 'Corporate Affairs Unit head.',
    category: 'leadership',
    isLeadership: true,
    countsInEstablishment: true,
    gradeRange: 'MS3',
    employmentType: 'permanent',
    reportsToKey: 'secretary-general',
    sortOrder: 10,
    quantity: 1,
  },
  {
    key: 'finance-officer',
    code: 'GRP-CORP-FINANCE',
    unitKey: 'corporate',
    titleEn: 'Finance Officer',
    titleDv: 'ފައިނޭންސް އޮފިސަރ',
    descriptionEn: 'Finance posts.',
    category: 'officer',
    isLeadership: false,
    countsInEstablishment: true,
    gradeRange: 'MS2/MS1',
    employmentType: 'permanent',
    reportsToKey: 'corporate-head',
    sortOrder: 20,
    quantity: 2,
  },
  {
    key: 'computer-technician',
    code: 'GRP-CORP-IT',
    unitKey: 'corporate',
    titleEn: 'Computer Technician',
    titleDv: 'ކޮމްޕިއުޓަރ ޓެކްނިޝަން',
    descriptionEn: 'Information technology post.',
    category: 'officer',
    isLeadership: false,
    countsInEstablishment: true,
    gradeRange: 'MS2/MS1',
    employmentType: 'permanent',
    reportsToKey: 'corporate-head',
    sortOrder: 30,
    quantity: 1,
  },
  {
    key: 'corporate-aco',
    code: 'GRP-CORP-ACO',
    unitKey: 'corporate',
    titleEn: 'Assistant Council Officer to Senior Council Officer',
    titleDv: 'އެސިސްޓަންޓް ކައުންސިލް އޮފިސަރުން ސީނިއަރ ކައުންސިލް އޮފިސަރަށް',
    descriptionEn: 'Administration posts.',
    category: 'officer',
    isLeadership: false,
    countsInEstablishment: true,
    gradeRange: 'GS3 to MS2',
    employmentType: 'permanent',
    reportsToKey: 'corporate-head',
    sortOrder: 40,
    quantity: 3,
  },
  {
    key: 'legal-officer',
    code: 'GRP-CORP-LEGAL',
    unitKey: 'corporate',
    titleEn: 'Legal Officer',
    titleDv: 'ލީގަލް އޮފިސަރ',
    descriptionEn: 'Legal post.',
    category: 'officer',
    isLeadership: false,
    countsInEstablishment: true,
    gradeRange: 'CS9-2',
    employmentType: 'permanent',
    reportsToKey: 'corporate-head',
    sortOrder: 50,
    quantity: 1,
  },
  {
    key: 'council-assistant',
    code: 'GRP-CORP-ASSISTANT',
    unitKey: 'corporate',
    titleEn: 'Council Assistant',
    titleDv: 'ކައުންސިލް އެސިސްޓަންޓް',
    descriptionEn: 'Administration support posts.',
    category: 'support',
    isLeadership: false,
    countsInEstablishment: true,
    gradeRange: 'SS1',
    employmentType: 'permanent',
    reportsToKey: 'corporate-head',
    sortOrder: 60,
    quantity: 2,
  },
  {
    key: 'section-head',
    code: 'GRP-SECTION-HEAD',
    unitKey: 'section',
    titleEn: 'Council Executive',
    titleDv: 'ކައުންސިލް އެގްޒެކްޓިވް',
    descriptionEn: 'Economic, Social and Municipal Services Section head.',
    category: 'leadership',
    isLeadership: true,
    countsInEstablishment: false,
    gradeRange: 'EX1',
    employmentType: 'permanent',
    reportsToKey: 'secretary-general',
    sortOrder: 10,
    quantity: 1,
  },
  {
    key: 'municipal-head',
    code: 'GRP-MUNI-HEAD',
    unitKey: 'municipal',
    titleEn: 'A. Council Executive',
    titleDv: 'އޭ. ކައުންސިލް އެގްޒެކްޓިވް',
    descriptionEn: 'Municipal Service & Infrastructure Management Unit head.',
    category: 'leadership',
    isLeadership: true,
    countsInEstablishment: true,
    gradeRange: 'MS3',
    employmentType: 'permanent',
    reportsToKey: 'section-head',
    sortOrder: 10,
    quantity: 1,
  },
  {
    key: 'municipal-aco',
    code: 'GRP-MUNI-ACO',
    unitKey: 'municipal',
    titleEn: 'Assistant Council Officer to Senior Council Officer',
    titleDv: 'އެސިސްޓަންޓް ކައުންސިލް އޮފިސަރުން ސީނިއަރ ކައުންސިލް އޮފިސަރަށް',
    descriptionEn: 'Municipal services officer posts.',
    category: 'officer',
    isLeadership: false,
    countsInEstablishment: true,
    gradeRange: 'GS3 to MS2',
    employmentType: 'permanent',
    reportsToKey: 'municipal-head',
    sortOrder: 20,
    quantity: 2,
  },
  {
    key: 'municipal-ca',
    code: 'GRP-MUNI-ASSISTANT',
    unitKey: 'municipal',
    titleEn: 'Council Assistant (Municipal)',
    titleDv: 'ކައުންސިލް އެސިސްޓަންޓް (މުނިސިޕަލް)',
    descriptionEn: 'Wage / contract posts.',
    category: 'support',
    isLeadership: false,
    countsInEstablishment: true,
    gradeRange: 'SS1',
    employmentType: 'contract',
    reportsToKey: 'municipal-head',
    sortOrder: 30,
    quantity: 4,
  },
  {
    key: 'miskithu-ca',
    code: 'GRP-MUNI-MISKITHU',
    unitKey: 'municipal',
    titleEn: 'Council Assistant (Miskithu)',
    titleDv: 'ކައުންސިލް އެސިސްޓަންޓް (މިސްކިތު)',
    descriptionEn: 'Miskithu support posts.',
    category: 'support',
    isLeadership: false,
    countsInEstablishment: true,
    gradeRange: 'SS1',
    employmentType: 'permanent',
    reportsToKey: 'municipal-head',
    sortOrder: 40,
    quantity: 5,
  },
  {
    key: 'waste-ca',
    code: 'GRP-MUNI-WASTE',
    unitKey: 'municipal',
    titleEn: 'Council Assistant (Waste)',
    titleDv: 'ކައުންސިލް އެސިސްޓަންޓް (ވޭސްޓް)',
    descriptionEn: 'Waste management support posts.',
    category: 'support',
    isLeadership: false,
    countsInEstablishment: true,
    gradeRange: 'SS1',
    employmentType: 'permanent',
    reportsToKey: 'municipal-head',
    sortOrder: 50,
    quantity: 5,
  },
  {
    key: 'driver',
    code: 'GRP-MUNI-DRIVER',
    unitKey: 'municipal',
    titleEn: 'Driver',
    titleDv: 'ޑްރައިވަރ',
    descriptionEn: 'Driver post.',
    category: 'support',
    isLeadership: false,
    countsInEstablishment: true,
    gradeRange: 'SS2',
    employmentType: 'permanent',
    reportsToKey: 'municipal-head',
    sortOrder: 60,
    quantity: 1,
  },
  {
    key: 'esd-head',
    code: 'GRP-ESD-HEAD',
    unitKey: 'esd',
    titleEn: 'A. Council Executive',
    titleDv: 'އޭ. ކައުންސިލް އެގްޒެކްޓިވް',
    descriptionEn: 'Economic & Social Development Unit head.',
    category: 'leadership',
    isLeadership: true,
    countsInEstablishment: true,
    gradeRange: 'MS3',
    employmentType: 'permanent',
    reportsToKey: 'section-head',
    sortOrder: 10,
    quantity: 1,
  },
  {
    key: 'esd-aco',
    code: 'GRP-ESD-ACO',
    unitKey: 'esd',
    titleEn: 'Assistant Council Officer to Senior Council Officer',
    titleDv: 'އެސިސްޓަންޓް ކައުންސިލް އޮފިސަރުން ސީނިއަރ ކައުންސިލް އޮފިސަރަށް',
    descriptionEn: 'Social development officer posts.',
    category: 'officer',
    isLeadership: false,
    countsInEstablishment: true,
    gradeRange: 'GS3 to MS2',
    employmentType: 'permanent',
    reportsToKey: 'esd-head',
    sortOrder: 20,
    quantity: 2,
  },
  {
    key: 'preschool-teacher',
    code: 'GRP-ESD-PRESCHOOL-TEACHER',
    unitKey: 'esd',
    titleEn: 'Preschool Teacher',
    titleDv: 'ޕްރީސްކޫލް ޓީޗަރ',
    descriptionEn: 'Preschool teaching posts (GS3/GS4, wage/contract).',
    category: 'officer',
    isLeadership: false,
    countsInEstablishment: true,
    gradeRange: 'GS3/GS4',
    employmentType: 'wage',
    reportsToKey: 'esd-head',
    sortOrder: 30,
    quantity: 2,
  },
  {
    key: 'preschool-ca',
    code: 'GRP-ESD-PRESCHOOL-ASSISTANT',
    unitKey: 'esd',
    titleEn: 'Council Assistant (Preschool)',
    titleDv: 'ކައުންސިލް އެސިސްޓަންޓް (ޕްރީސްކޫލް)',
    descriptionEn: 'Preschool support post (wage).',
    category: 'support',
    isLeadership: false,
    countsInEstablishment: true,
    gradeRange: 'SS1',
    employmentType: 'wage',
    reportsToKey: 'esd-head',
    sortOrder: 40,
    quantity: 1,
  },
  {
    key: 'sports-counselor',
    code: 'GRP-ESD-SPORTS',
    unitKey: 'esd',
    titleEn: 'Sports Counselor',
    titleDv: 'ސްޕޯޓްސް ކައުންސެލަރ',
    descriptionEn: 'Sports development post.',
    category: 'officer',
    isLeadership: false,
    countsInEstablishment: true,
    gradeRange: 'GS3',
    employmentType: 'permanent',
    reportsToKey: 'esd-head',
    sortOrder: 50,
    quantity: 1,
  },
];

function summarize() {
  const establishment = OFFICIAL_GROUPS.filter((group) => group.countsInEstablishment);
  const leadership = OFFICIAL_GROUPS.filter((group) => !group.countsInEstablishment);
  const total = OFFICIAL_GROUPS.reduce((sum, group) => sum + group.quantity, 0);
  const approved = establishment.reduce((sum, group) => sum + group.quantity, 0);
  const governance = OFFICIAL_GROUPS.filter((group) => group.category === 'governance').reduce((sum, group) => sum + group.quantity, 0);
  const byUnit = OFFICIAL_UNITS.map((unit) => {
    const quantity = establishment
      .filter((group) => group.unitKey === unit.key)
      .reduce((sum, group) => sum + group.quantity, 0);
    return { unit, quantity };
  }).filter((row) => row.quantity > 0);
  return {
    total,
    approved,
    governance,
    administrative: approved - governance,
    leadership: leadership.reduce((sum, group) => sum + group.quantity, 0),
    leadershipRoles: leadership,
    byUnit,
  };
}

async function currentState() {
  const [units, activeUnits, groups, activeGroups, slots, activeSlots, assignments, versions] = await Promise.all([
    prisma.organisationUnit.count(),
    prisma.organisationUnit.count({ where: { isActive: true } }),
    prisma.organisationPositionGroup.count(),
    prisma.organisationPositionGroup.count({ where: { isActive: true } }),
    prisma.organisationPosition.count(),
    prisma.organisationPosition.count({ where: { isActive: true } }),
    prisma.positionAssignment.count(),
    prisma.organisationVersion.count(),
  ]);
  return { units, activeUnits, groups, activeGroups, slots, activeSlots, assignments, versions };
}

function printPlan() {
  const summary = summarize();
  console.log('\nOfficial Nellaidhoo Council organisation structure plan:\n');
  console.log('Units:');
  for (const unit of OFFICIAL_UNITS) {
    console.log(`  - ${unit.nameEn} [${unit.kind}]${unit.parentKey ? ` (under ${unit.parentKey})` : ''}`);
  }
  console.log('\nPosition groups:');
  for (const group of OFFICIAL_GROUPS) {
    const flags = [
      group.gradeRange ? `grade ${group.gradeRange}` : null,
      group.employmentType,
      group.countsInEstablishment ? null : 'leadership role outside the 45-post establishment count',
      group.reportsToKey ? `reports to ${group.reportsToKey}` : null,
    ].filter(Boolean);
    console.log(`  - ${group.titleEn} x${group.quantity} (${group.unitKey}) — ${flags.join('; ')}`);
  }
  console.log('\nTotals:');
  console.log(`  Total post slots: ${summary.total}`);
  console.log(`  Approved establishment posts: ${summary.approved} (${summary.governance} governance/WDC + ${summary.administrative} administrative)`);
  console.log(`  Leadership roles outside establishment count: ${summary.leadership}`);
  console.log('  Establishment by unit:');
  for (const row of summary.byUnit) console.log(`    - ${row.unit.nameEn}: ${row.quantity}`);
}

async function apply() {
  const summary = summarize();
  if (summary.approved !== 45 || summary.governance !== 10 || summary.administrative !== 35) {
    throw new Error('Expected establishment totals changed; review the configuration before applying.');
  }

  const existingRoot = await prisma.organisationUnit.findUnique({ where: { code: 'COUNCIL-ROOT' } });
  if (existingRoot) {
    console.log('The endorsed structure (COUNCIL-ROOT) already exists. Nothing was changed.');
    return;
  }

  const result = await prisma.$transaction(async (tx) => {
    const archivedUnits = await tx.organisationUnit.findMany({ where: { isActive: true }, select: { id: true } });
    const archivedGroups = await tx.organisationPositionGroup.findMany({ where: { isActive: true }, select: { id: true } });
    const archivedSlots = await tx.organisationPosition.findMany({ where: { isActive: true }, select: { id: true } });

    // Preserve existing records and assignment history by deactivating rather
    // than deleting them.
    await tx.organisationUnit.updateMany({ where: { isActive: true }, data: { isActive: false } });
    await tx.organisationPositionGroup.updateMany({ where: { isActive: true }, data: { isActive: false } });
    await tx.organisationPosition.updateMany({ where: { isActive: true }, data: { isActive: false } });

    const unitIds = new Map<UnitKey, string>();
    for (const unit of OFFICIAL_UNITS) {
      const row = await tx.organisationUnit.create({
        data: {
          code: unit.code,
          nameEn: unit.nameEn,
          nameDv: unit.nameDv,
          descriptionEn: unit.descriptionEn,
          descriptionDv: unit.descriptionDv,
          kind: unit.kind,
          parentId: unit.parentKey ? unitIds.get(unit.parentKey) ?? null : null,
          sortOrder: unit.sortOrder,
          isActive: true,
        },
      });
      unitIds.set(unit.key, row.id);
    }

    const groupIds = new Map<GroupKey, string>();
    for (const group of OFFICIAL_GROUPS) {
      const row = await tx.organisationPositionGroup.create({
        data: {
          unitId: unitIds.get(group.unitKey) as string,
          code: group.code,
          titleEn: group.titleEn,
          titleDv: group.titleDv,
          descriptionEn: group.descriptionEn,
          descriptionDv: '',
          category: group.category,
          isLeadership: group.isLeadership,
          countsInEstablishment: group.countsInEstablishment,
          gradeRange: group.gradeRange,
          employmentType: group.employmentType,
          sortOrder: group.sortOrder,
          isActive: true,
        },
      });
      groupIds.set(group.key, row.id);
    }
    for (const group of OFFICIAL_GROUPS) {
      if (!group.reportsToKey) continue;
      await tx.organisationPositionGroup.update({
        where: { id: groupIds.get(group.key) as string },
        data: { reportsToGroupId: groupIds.get(group.reportsToKey) as string },
      });
    }

    let slotCount = 0;
    for (const group of OFFICIAL_GROUPS) {
      const groupId = groupIds.get(group.key) as string;
      const unitId = unitIds.get(group.unitKey) as string;
      for (let postNumber = 1; postNumber <= group.quantity; postNumber += 1) {
        await tx.organisationPosition.create({
          data: {
            unitId,
            groupId,
            postNumber,
            code: `${group.code}-${String(postNumber).padStart(2, '0')}`,
            titleEn: group.titleEn,
            titleDv: group.titleDv,
            descriptionEn: group.descriptionEn,
            descriptionDv: '',
            category: group.category,
            isLeadership: group.isLeadership,
            grade: '',
            employmentType: group.employmentType,
            sortOrder: group.sortOrder,
            isActive: true,
          },
        });
        slotCount += 1;
      }
    }

    return {
      archivedUnits: archivedUnits.length,
      archivedGroups: archivedGroups.length,
      archivedSlots: archivedSlots.length,
      units: unitIds.size,
      groups: groupIds.size,
      slots: slotCount,
    };
  });

  console.log('\nApplied the endorsed organisation structure as working records:');
  console.log(`  Created ${result.units} units, ${result.groups} position groups and ${result.slots} post slots.`);
  console.log(
    `  Preserved (deactivated, not deleted): ${result.archivedUnits} units, ${result.archivedGroups} groups and ${result.archivedSlots} posts, with all assignment history.`
  );
  console.log(`  Approved establishment posts: ${summary.approved} (${summary.governance} governance/WDC + ${summary.administrative} administrative).`);
  console.log(`  Leadership roles outside establishment count: ${summary.leadership}.`);
  console.log('\nNext: review the working structure and Preview in the CMS, then save a draft, submit it for review and approve/publish it.');
}

async function main() {
  const applyFlag = process.argv.includes('--apply');
  const state = await currentState();
  console.log('Current organisation records:', state);
  printPlan();
  if (!applyFlag) {
    console.log('\nDry run only. Review the plan above, then run with --apply to create the working configuration.');
    return;
  }
  await apply();
}

main()
  .catch((error) => {
    console.error('Official organisation configuration failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
