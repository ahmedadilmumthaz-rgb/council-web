import { Router } from 'express';
import { prisma } from '../prisma';
import { audit } from '../audit';
import { requirePermission } from '../auth';
import { islandStatDto } from '../serialize';
import { ApiError, asObject, integer, oneOf, text, type Body } from '../validation';

// Icon keys accepted from the CMS. The frontend maps each key to a lucide icon
// (see src/lib/statIcons.ts).
export const ISLAND_STAT_ICONS = [
  'users',
  'user-round',
  'users-round',
  'store',
  'globe',
  'home',
  'map',
  'building',
  'briefcase',
  'landmark',
  'heart',
  'graduation',
] as const;

export const islandStatsRouter = Router();

islandStatsRouter.use(requirePermission('pages.manage'));

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function uuidParam(value: unknown, label: string): string {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
    throw new ApiError(400, `${label} is not valid.`);
  }
  return value;
}

function islandStatData(body: Body) {
  const valueEn = text(body, 'valueEn', { label: 'Value (English)', max: 80, required: false });
  const valueDv = text(body, 'valueDv', { label: 'Value (Dhivehi)', max: 80, required: false });
  if (!valueEn.trim() && !valueDv.trim()) {
    throw new ApiError(400, 'Enter a value for the statistic.');
  }
  return {
    labelEn: text(body, 'labelEn', { label: 'Label (English)', max: 120 }),
    labelDv: text(body, 'labelDv', { label: 'Label (Dhivehi)', max: 120 }),
    valueEn,
    valueDv,
    descriptionEn: text(body, 'descriptionEn', { label: 'Description (English)', max: 240, required: false }),
    descriptionDv: text(body, 'descriptionDv', { label: 'Description (Dhivehi)', max: 240, required: false }),
    icon: oneOf(body, 'icon', ISLAND_STAT_ICONS, 'Icon'),
    sortOrder: integer(body, 'sortOrder', 'Sort order', { min: 0, max: 10_000, fallback: 0 }),
    isActive: typeof body.isActive === 'boolean' ? body.isActive : true,
  };
}

islandStatsRouter.get('/', async (_req, res) => {
  const rows = await prisma.islandStat.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
  res.json(rows.map(islandStatDto));
});

islandStatsRouter.post('/', async (req, res) => {
  const row = await prisma.islandStat.create({ data: islandStatData(asObject(req.body)) });
  await audit(res.locals.user, 'island_stat.create', 'island_stat', row.id, { labelEn: row.labelEn });
  res.status(201).json(islandStatDto(row));
});

islandStatsRouter.put('/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Statistic id');
  const existing = await prisma.islandStat.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'That statistic no longer exists.');
  const row = await prisma.islandStat.update({ where: { id }, data: islandStatData(asObject(req.body)) });
  await audit(res.locals.user, 'island_stat.update', 'island_stat', id, { labelEn: row.labelEn });
  res.json(islandStatDto(row));
});

islandStatsRouter.delete('/:id', async (req, res) => {
  const id = uuidParam(req.params.id, 'Statistic id');
  const existing = await prisma.islandStat.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'That statistic no longer exists.');
  await prisma.islandStat.delete({ where: { id } });
  await audit(res.locals.user, 'island_stat.delete', 'island_stat', id, { labelEn: existing.labelEn });
  res.status(204).end();
});
