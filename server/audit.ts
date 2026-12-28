import { prisma } from './prisma';
import type { AuthedUser } from './auth';
import type { Prisma } from './generated/prisma/client';

/**
 * Records an audit entry. Never throws — an audit failure must not break the
 * operation that triggered it.
 */
export async function audit(
  user: AuthedUser | null,
  action: string,
  entityType: string,
  entityId?: string | null,
  details?: unknown
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: user?.id ?? null,
        action,
        entityType,
        entityId: entityId ?? null,
        after: details !== undefined ? (details as Prisma.InputJsonValue) : undefined,
      },
    });
  } catch {
    // Swallow — auditing is best-effort.
  }
}
