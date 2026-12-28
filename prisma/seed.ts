import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../server/generated/prisma/client';
import { publications } from './data/publications';
import { projects } from './data/projects';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is required to seed the database.');
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

function asDate(value: string | null): Date | null {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

async function main() {
  let publicationCount = 0;
  for (const publication of publications) {
    await prisma.publication.upsert({
      where: { docNumber: publication.docNumber },
      update: {},
      create: {
        ...publication,
        publishedDate: new Date(`${publication.publishedDate}T00:00:00.000Z`),
        effectiveDate: asDate(publication.effectiveDate),
      },
    });
    publicationCount += 1;
  }

  let projectCount = 0;
  let milestoneCount = 0;
  for (const project of projects) {
    const { milestones, ...fields } = project;
    const saved = await prisma.project.upsert({
      where: { reference: project.reference },
      update: {},
      create: {
        ...fields,
        awardDate: new Date(`${project.awardDate}T00:00:00.000Z`),
        dueDate: asDate(project.dueDate),
      },
    });
    projectCount += 1;

    const existing = await prisma.milestone.count({ where: { projectId: saved.id } });
    if (existing === 0 && milestones.length > 0) {
      await prisma.milestone.createMany({
        data: milestones.map((milestone) => ({
          projectId: saved.id,
          ...milestone,
          dueDate: asDate(milestone.dueDate),
        })),
      });
      milestoneCount += milestones.length;
    }
  }

  console.log(
    `Seed complete: ${publicationCount} publications, ${projectCount} projects, ${milestoneCount} new milestones.`
  );
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
