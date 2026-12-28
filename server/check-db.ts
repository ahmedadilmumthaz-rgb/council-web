import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });
async function main() {
  const count = await prisma.publication.count();
  console.log('Publications count:', count);
  const pubs = await prisma.publication.findMany({ take: 3 });
  console.log('Sample publications:', pubs.map(p => ({ id: p.id, titleEn: p.titleEn })));
}
main().finally(() => prisma.$disconnect());