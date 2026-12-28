import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';
import { env } from './env';

const adapter = // Without a timeout an unreachable database leaves requests hanging forever.
new PrismaPg({ connectionString: env.databaseUrl, connectionTimeoutMillis: 5000 });

// Prisma 7 requires a driver adapter. A single client is shared by every route.
export const prisma = new PrismaClient({ adapter });
