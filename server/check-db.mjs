import pkg from './generated/prisma/client';
const { PrismaClient } = pkg;
const prisma = new PrismaClient();
async function main() {
  const count = await prisma.publication.count();
  console.log('Publications count:', count);
  const pubs = await prisma.publication.findMany({ take: 3 });
  console.log('Sample publications:', pubs.map(p => ({ id: p.id, titleEn: p.titleEn })));
}
main().finally(() => prisma.$disconnect());