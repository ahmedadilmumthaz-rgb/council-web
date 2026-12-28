import type { Lang } from './i18n';

const MONTHS_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MONTHS_DV = [
  'ޖަނަވަރީ',
  'ފެބްރުއަރީ',
  'މާރިޗް',
  'އޭޕްރީލް',
  'މޭ',
  'ޖޫން',
  'ޖުލައި',
  'އޯގަސްޓް',
  'ސެޕްޓެންބަރު',
  'އޮކްޓޯބަރު',
  'ނޮވެންބަރު',
  'ޑިސެންބަރު',
];

export function formatDate(iso: string | null | undefined, lang: Lang = 'en'): string {
  if (!iso) return '—';

  // Date-only values are calendar dates, not instants: parse the parts directly
  // so the rendered day never shifts with the viewer's timezone.
  const dateOnly = iso.length === 10 ? iso.split('-').map(Number) : null;
  const d = dateOnly ? null : new Date(iso);
  const year = dateOnly ? dateOnly[0] : d!.getUTCFullYear();
  const month = dateOnly ? dateOnly[1] : d!.getUTCMonth() + 1;
  const day = dateOnly ? dateOnly[2] : d!.getUTCDate();
  if (!year || !month || !day || (d && Number.isNaN(d.getTime()))) return '—';

  const months = lang === 'dv' ? MONTHS_DV : MONTHS_EN;
  return `${day} ${months[month - 1]} ${year}`;
}

export function formatMoney(millions: number): string {
  return `${millions.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}M`;
}

export const PUB_STATUS_STYLE: Record<string, string> = {
  in_force: 'bg-primary-50 text-primary-800 border border-primary-100',
  amended: 'bg-accent-50 text-accent-800 border border-accent-100',
  repealed: 'bg-ink-100 text-ink-500 border border-ink-200',
  open_consultation: 'bg-warning-50 text-warning-800 border border-warning-200',
  draft: 'bg-ink-100 text-ink-500 border border-ink-200',
};

export const SECTOR_EMOJI: Record<string, string> = {
  transport: '🛣️',
  energy: '⚡',
  water: '💧',
  education: '🎓',
  health: '🏥',
  public_buildings: '🏛️',
  digital: '💻',
};

export const PROJECT_STATUS_STYLE: Record<string, string> = {
  on_track: 'bg-success-50 text-success-700 border border-success-200',
  delayed: 'bg-warning-50 text-warning-800 border border-warning-200',
  completed: 'bg-primary-50 text-primary-800 border border-primary-100',
  at_risk: 'bg-danger-50 text-danger-700 border border-danger-200',
};

export const PROJECT_BAR_COLOR: Record<string, string> = {
  on_track: 'bg-primary-500',
  delayed: 'bg-warning-500',
  completed: 'bg-success-500',
  at_risk: 'bg-danger-500',
};

export const MILESTONE_DOT: Record<string, string> = {
  complete: 'bg-success-500',
  in_progress: 'bg-primary-400',
  delayed: 'bg-danger-500',
  not_started: 'bg-ink-300',
};
