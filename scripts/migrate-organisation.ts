// One-time, idempotent migration of the legacy organisation chart (org_units)
// into the position-based organisation module. Legacy tables are left untouched.
// Run after `prisma migrate deploy`:  npm run db:migrate-organisation
import 'dotenv/config';
import { createHash } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../server/generated/prisma/client';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required.');
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const MIGRATION_DATE = new Date('2026-12-29T00:00:00.000Z');

type UnitKey = 'council' | 'wdc' | 'secretariat';

const UNIT_DEFS: { key: UnitKey; nameEn: string; nameDv: string; descriptionEn: string; descriptionDv: string; kind: string; sortOrder: number }[] = [
  {
    key: 'council',
    nameEn: 'Council',
    nameDv: 'ކައުންސިލް',
    descriptionEn: 'Elected leadership and members of Nellaidhoo Council.',
    descriptionDv: 'ނެލަދޫ ކައުންސިލްގެ ރައީސްކަންކުރާ އަދި އިންތިހާބުކުރެވުނު މެންބަރުން.',
    kind: 'office',
    sortOrder: 0,
  },
  {
    key: 'wdc',
    nameEn: "Women's Development Committee",
    nameDv: 'އަންހެނުންގެ ތަރައްޤީގެ ކޮމެޓީ',
    descriptionEn: "The Women's Development Committee of Nellaidhoo.",
    descriptionDv: 'ނެލަދޫ އަންހެނުންގެ ތަރައްޤީގެ ކޮމެޓީ.',
    kind: 'committee',
    sortOrder: 1,
  },
  {
    key: 'secretariat',
    nameEn: 'Council Secretariat',
    nameDv: 'ކައުންސިލް ސެކްރެޓޭރިއަޓް',
    descriptionEn: 'Administrative staff supporting the Council and its committees.',
    descriptionDv: 'ކައުންސިލްއަށާއި ކޮމެޓީތަކަށް އެހީތެރިވާ އިދާރީ މުވައްޒަފުން.',
    kind: 'secretariat',
    sortOrder: 2,
  },
];

function classifyUnit(roleEn: string, roleDv: string): UnitKey {
  const role = `${roleEn} ${roleDv}`.toLowerCase();
  if (/\bwdc\b|women/.test(role)) return 'wdc';
  const trimmed = roleEn.trim().toLowerCase();
  if (
    ['council president', 'president', 'vice president', 'council member', 'member', 'councilor', 'councillor'].includes(trimmed)
  ) {
    return 'council';
  }
  return 'secretariat';
}

function classifyCategory(titleEn: string): { category: string; isLeadership: boolean } {
  const title = titleEn.trim().toLowerCase();
  if (/(^|\s)president$/.test(title) || title === 'president' || title === 'secretary general' || /chair/.test(title)) {
    return { category: 'leadership', isLeadership: true };
  }
  if (/secretary|executive|senior|finance|officer|head|manager/.test(title) && !/assistant/.test(title)) {
    return { category: 'management', isLeadership: false };
  }
  if (/assistant|teacher|diver|support/.test(title)) {
    return { category: 'support', isLeadership: false };
  }
  return { category: 'officer', isLeadership: false };
}

async function main() {
  const [existingPositions, existingVersions, existingUnits] = await Promise.all([
    prisma.organisationPosition.count(),
    prisma.organisationVersion.count(),
    prisma.organisationUnit.count(),
  ]);
  if (existingPositions > 0 || existingVersions > 0 || existingUnits > 0) {
    console.log('Organisation structure already contains data; nothing to migrate.');
    return;
  }

  const legacy = await prisma.orgUnit.findMany({ orderBy: [{ createdAt: 'asc' }] });
  if (legacy.length === 0) {
    console.log('No legacy organisation chart entries found; nothing to migrate.');
    return;
  }

  const summary = await prisma.$transaction(async (tx) => {
    const units = new Map<UnitKey, string>();
    for (const def of UNIT_DEFS) {
      const unit = await tx.organisationUnit.create({
        data: {
          code: `UNIT-${def.key.toUpperCase()}`,
          nameEn: def.nameEn,
          nameDv: def.nameDv,
          descriptionEn: def.descriptionEn,
          descriptionDv: def.descriptionDv,
          kind: def.kind,
          sortOrder: def.sortOrder,
          isActive: true,
        },
      });
      units.set(def.key, unit.id);
    }

    const people = await tx.person.findMany();
    const peopleByName = new Map(people.map((person) => [person.nameEn.trim().toLowerCase(), person]));
    const currentAppointments = await tx.appointment.findMany({ where: { isCurrent: true }, orderBy: { startDate: 'asc' } });
    const startByPerson = new Map<string, Date>();
    for (const appointment of currentAppointments) {
      if (!startByPerson.has(appointment.personId)) startByPerson.set(appointment.personId, appointment.startDate);
    }

    const positionByLegacyId = new Map<string, string>();
    const groupByLegacyId = new Map<string, string>();
    const holderByLegacyId = new Map<string, { personId: string; startDate: Date }>();
    let createdPeople = 0;
    let index = 0;

    // Pass 1: units and people are in place; create every position without a
    // reporting line so parents can be linked in pass 2 regardless of order.
    for (const node of legacy) {
      index += 1;
      const nameEn = node.nameEn.trim();
      const nameDv = node.nameDv.trim();
      const titleEn = (node.roleEn || node.nameEn).trim();
      const titleDv = (node.roleDv || node.nameDv).trim();

      let person = peopleByName.get(nameEn.toLowerCase());
      if (!person) {
        person = await tx.person.create({
          data: { nameEn, nameDv: nameDv || nameEn, isActive: true },
        });
        peopleByName.set(nameEn.toLowerCase(), person);
        createdPeople += 1;
      }

      const unitKey = classifyUnit(node.roleEn || node.nameEn, node.roleDv || node.nameDv);
      const { category, isLeadership } = classifyCategory(titleEn);
      const group = await tx.organisationPositionGroup.create({
        data: {
          unitId: units.get(unitKey) as string,
          code: `GRP-LEGACY-${String(index).padStart(3, '0')}`,
          titleEn,
          titleDv,
          descriptionEn: '',
          descriptionDv: '',
          category,
          isLeadership,
          countsInEstablishment: true,
          gradeRange: '',
          employmentType: 'permanent',
          sortOrder: node.sortOrder,
          isActive: true,
        },
      });
      const position = await tx.organisationPosition.create({
        data: {
          unitId: units.get(unitKey) as string,
          groupId: group.id,
          postNumber: 1,
          code: `LEGACY-${String(index).padStart(3, '0')}`,
          titleEn,
          titleDv,
          descriptionEn: '',
          descriptionDv: '',
          category,
          isLeadership,
          grade: '',
          employmentType: 'permanent',
          sortOrder: node.sortOrder,
          isActive: true,
        },
      });
      positionByLegacyId.set(node.id, position.id);
      groupByLegacyId.set(node.id, group.id);
      holderByLegacyId.set(node.id, {
        personId: person.id,
        startDate: startByPerson.get(person.id) ?? MIGRATION_DATE,
      });
    }

    // Pass 2: reporting lines from the legacy parent links.
    let linked = 0;
    for (const node of legacy) {
      if (!node.parentId) continue;
      const positionId = positionByLegacyId.get(node.id);
      const parentPositionId = positionByLegacyId.get(node.parentId);
      const groupId = groupByLegacyId.get(node.id);
      const parentGroupId = groupByLegacyId.get(node.parentId);
      if (!positionId || !parentPositionId || !groupId || !parentGroupId || positionId === parentPositionId) continue;
      await tx.organisationPosition.update({
        where: { id: positionId },
        data: { reportsToPositionId: parentPositionId },
      });
      await tx.organisationPositionGroup.update({
        where: { id: groupId },
        data: { reportsToGroupId: parentGroupId },
      });
      linked += 1;
    }

    // Pass 3: every legacy node had a named person, so each becomes a current
    // assignment. A person may hold several positions (as in the legacy chart);
    // each position has exactly one current holder.
    let assignments = 0;
    for (const node of legacy) {
      const positionId = positionByLegacyId.get(node.id);
      const holder = holderByLegacyId.get(node.id);
      if (!positionId || !holder) continue;
      await tx.positionAssignment.create({
        data: {
          positionId,
          personId: holder.personId,
          assignmentType: 'permanent',
          startDate: holder.startDate,
          isCurrent: true,
          notes: 'Migrated from the legacy organisation chart.',
        },
      });
      assignments += 1;
    }

    // Snapshot for the initial published version (same shape as server/organisation.ts).
    const unitRows = await tx.organisationUnit.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    const positionRows = await tx.organisationPosition.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        assignments: {
          where: { isCurrent: true },
          take: 1,
          include: { person: true },
        },
      },
    });
    const unitIds = new Set(unitRows.map((unit) => unit.id));
    const activePositions = positionRows.filter((position) => unitIds.has(position.unitId));
    const positionIds = new Set(activePositions.map((position) => position.id));

    const snapshotUnits = unitRows.map((unit) => ({
      id: unit.id,
      code: unit.code,
      nameEn: unit.nameEn,
      nameDv: unit.nameDv,
      descriptionEn: unit.descriptionEn,
      descriptionDv: unit.descriptionDv,
      kind: unit.kind,
      parentId: unit.parentId && unitIds.has(unit.parentId) ? unit.parentId : null,
      sortOrder: unit.sortOrder,
    }));
    const snapshotPositions = activePositions.map((position) => {
      const current = position.assignments[0];
      const holder = current
        ? {
            personId: current.personId,
            nameEn: current.person.nameEn,
            nameDv: current.person.nameDv,
            photoUrl: current.person.photoFile ? `/api/media/${current.person.photoFile}` : null,
            assignmentType: current.assignmentType,
            startDate: current.startDate.toISOString().slice(0, 10),
          }
        : null;
      return {
        id: position.id,
        unitId: position.unitId,
        code: position.code,
        titleEn: position.titleEn,
        titleDv: position.titleDv,
        descriptionEn: position.descriptionEn,
        descriptionDv: position.descriptionDv,
        category: position.category,
        isLeadership: position.isLeadership,
        reportsToPositionId:
          position.reportsToPositionId && positionIds.has(position.reportsToPositionId) ? position.reportsToPositionId : null,
        sortOrder: position.sortOrder,
        vacant: holder === null,
        holder,
      };
    });
    const filled = snapshotPositions.filter((position) => position.holder !== null).length;
    const fingerprint = createHash('sha256').update(JSON.stringify({ units: snapshotUnits, positions: snapshotPositions })).digest('hex');
    const now = new Date();
    const snapshot = {
      schema: 1,
      fingerprint,
      generatedAt: now.toISOString(),
      titleEn: 'Organisation structure',
      titleDv: '',
      units: snapshotUnits,
      positions: snapshotPositions,
      stats: {
        units: snapshotUnits.length,
        positions: snapshotPositions.length,
        filled,
        vacant: snapshotPositions.length - filled,
      },
    };

    await tx.organisationVersion.create({
      data: {
        versionNumber: 1,
        titleEn: 'Organisation structure',
        titleDv: '',
        status: 'published',
        snapshot,
        changeSummary: 'Initial structure migrated from the legacy organisation chart.',
        createdByName: 'System migration',
        submittedAt: now,
        submittedByName: 'System migration',
        approvedAt: now,
        approvedByName: 'System migration',
        publishedAt: now,
      },
    });

    return {
      legacyEntries: legacy.length,
      units: unitRows.length,
      positions: snapshotPositions.length,
      assignments,
      linkedReports: linked,
      createdPeople,
      filled,
      vacant: snapshotPositions.length - filled,
    };
  });

  console.log('Organisation migration complete:', summary);
}

main()
  .catch((error) => {
    console.error('Organisation migration failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
