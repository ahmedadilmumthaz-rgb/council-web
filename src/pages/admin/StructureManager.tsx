import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Eye,
  History,
  Layers,
  Network,
  Pencil,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  UserRound,
  Users,
  XCircle,
} from 'lucide-react';
import { adminApi, errorMessage } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { useLang } from '../../lib/i18n';
import { PermissionsContext } from './Workflow';
import { PeopleManager } from './PeopleManager';
import { OrganisationChart } from '../../components/OrganisationChart';
import { BilingualField, Field, SelectField, inputClass } from '../../components/admin/Fields';
import type {
  OrgAssignment,
  OrgAssignmentType,
  OrgChartStats,
  OrgEmploymentType,
  OrgGroupInput,
  OrgGroupRecord,
  OrgOverview,
  OrgPositionCategory,
  OrgPositionRecord,
  OrgPreviewSnapshot,
  OrgSlotInput,
  OrgUnitInput,
  OrgUnitKind,
  OrgUnitRecord,
  OrgVersionSummary,
  OrgWorkingData,
  OrganisationVersionStatus,
  Person,
} from '../../lib/types';

const todayIso = () => new Date().toISOString().slice(0, 10);

const UNIT_KINDS: OrgUnitKind[] = [
  'root',
  'governance',
  'committee',
  'secretariat',
  'corporate',
  'section',
  'unit',
  'department',
  'office',
  'other',
];
const CATEGORIES: OrgPositionCategory[] = ['governance', 'leadership', 'management', 'officer', 'support'];
const EMPLOYMENT_TYPES: OrgEmploymentType[] = ['permanent', 'contract', 'wage', 'elected', 'appointed', 'volunteer', 'other'];
const ASSIGNMENT_TYPES: OrgAssignmentType[] = ['permanent', 'acting', 'interim', 'elected', 'appointed'];

const UNIT_KIND_LABEL: Record<OrgUnitKind, string> = {
  root: 'Root organisation',
  governance: 'Governance branch',
  committee: 'Committee branch',
  secretariat: 'Administrative leadership',
  corporate: 'Corporate unit',
  section: 'Section',
  unit: 'Unit / sub-unit',
  department: 'Department',
  office: 'Office',
  other: 'Other',
};

const CATEGORY_LABEL: Record<OrgPositionCategory, string> = {
  governance: 'Governance / membership',
  leadership: 'Leadership',
  management: 'Management',
  officer: 'Officer',
  support: 'Support',
};

const EMPLOYMENT_LABEL: Record<OrgEmploymentType, string> = {
  permanent: 'Permanent',
  contract: 'Contract',
  wage: 'Wage',
  elected: 'Elected / member',
  appointed: 'Appointed',
  volunteer: 'Volunteer',
  other: 'Other',
};

const ASSIGNMENT_LABEL: Record<OrgAssignmentType, string> = {
  permanent: 'Permanent',
  acting: 'Acting',
  interim: 'Interim',
  elected: 'Elected',
  appointed: 'Appointed',
};

const STATUS_LABEL: Record<OrganisationVersionStatus, string> = {
  draft: 'Draft',
  changes_requested: 'Changes requested',
  submitted: 'Waiting for review',
  published: 'Published',
  archived: 'Archived',
};

const STATUS_STYLE: Record<OrganisationVersionStatus, string> = {
  draft: 'bg-ink-100 text-ink-700',
  changes_requested: 'bg-warning-100 text-warning-800',
  submitted: 'bg-primary-100 text-primary-800',
  published: 'bg-success-100 text-success-800',
  archived: 'bg-ink-100 text-ink-500',
};

const primaryButton =
  'inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60';
const secondaryButton =
  'inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50 disabled:opacity-50';
const smallButton =
  'inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold ring-1 transition-colors disabled:opacity-50';
const smallNeutral = `${smallButton} text-ink-700 ring-ink-200 hover:bg-ink-50`;
const smallPrimary = `${smallButton} text-primary-700 ring-primary-200 hover:bg-primary-50`;
const smallDanger = `${smallButton} text-danger-700 ring-danger-200 hover:bg-danger-50`;

function StatusBadge({ status }: { status: OrganisationVersionStatus }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${STATUS_STYLE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

function Notice({ error, notice }: { error?: string | null; notice?: string | null }) {
  if (error) {
    return <p className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>;
  }
  if (notice) {
    return <p className="rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-sm text-success-700">{notice}</p>;
  }
  return null;
}

function statsLine(stats: OrgChartStats | null): string {
  if (!stats) return '';
  const approved = stats.approvedPosts ?? stats.positions ?? 0;
  const occupied = stats.occupiedPosts ?? stats.filled ?? 0;
  const vacant = stats.vacantPosts ?? stats.vacant ?? 0;
  return `${approved} approved posts · ${occupied} occupied · ${vacant} vacant${stats.vacancyRate !== undefined ? ` (${stats.vacancyRate}% vacant)` : ''}`;
}

type SubTab = 'dashboard' | 'structure' | 'people' | 'preview' | 'versions';

export function StructureManager() {
  const permissions = useContext(PermissionsContext);
  const canManage = permissions.includes('people.manage');
  const canApprove = permissions.includes('content.publish');
  const [sub, setSub] = useState<SubTab>('dashboard');

  const tabs: { value: SubTab; label: string; icon: React.ReactNode }[] = [
    { value: 'dashboard', label: 'Dashboard', icon: <ClipboardList size={14} /> },
    { value: 'structure', label: 'Structure', icon: <Network size={14} /> },
    ...(canManage ? [{ value: 'people' as SubTab, label: 'People', icon: <Users size={14} /> }] : []),
    { value: 'preview', label: 'Preview', icon: <Eye size={14} /> },
    { value: 'versions', label: 'Versions & publishing', icon: <Send size={14} /> },
  ];

  return (
    <section className="mt-6">
      <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <h2 className="font-display text-lg font-bold text-ink-900">Organisation structure</h2>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-500">
          Manage units, position groups with approved post quantities, individual post slots, grades, employment types and
          assignments. Changes stay in the working structure until a version is approved and published; the public
          organisation chart only shows the latest published version.
        </p>
        <div className="mt-4 inline-flex flex-wrap gap-1 rounded-2xl bg-ink-100 p-1">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setSub(tab.value)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all ${
                sub === tab.value ? 'bg-white text-primary-800 shadow-card' : 'text-ink-600 hover:text-ink-900'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
        {!canManage && (
          <p className="mt-3 rounded-xl bg-ink-50 px-3 py-2 text-xs text-ink-500">
            You have read-only access to the working structure. Ask an editor with people permission to make changes.
          </p>
        )}
      </div>

      {sub === 'dashboard' && <Dashboard onNavigate={setSub} canApprove={canApprove} />}
      {sub === 'structure' && <StructurePanel canManage={canManage} />}
      {sub === 'people' && canManage && <PeopleManager />}
      {sub === 'preview' && <PreviewPanel />}
      {sub === 'versions' && <VersionsPanel canManage={canManage} canApprove={canApprove} />}
    </section>
  );
}

// ---------- Dashboard ----------

function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'primary',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ReactNode;
  tone?: 'primary' | 'warning' | 'success';
}) {
  const iconTone =
    tone === 'warning'
      ? 'bg-warning-50 text-warning-700'
      : tone === 'success'
        ? 'bg-success-50 text-success-700'
        : 'bg-primary-50 text-primary-700';
  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">{label}</p>
        <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${iconTone}`}>{icon}</span>
      </div>
      <p className="mt-2 font-display text-2xl font-extrabold text-ink-900">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-ink-500">{hint}</p>}
    </div>
  );
}

function BreakdownRow({ label, value, total }: { label: string; value: number; total: number }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-ink-700">{label}</span>
        <span className="text-ink-500">
          {value} {total > 0 ? `· ${pct}%` : ''}
        </span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-ink-100">
        <div className="h-full rounded-full bg-primary-600" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Dashboard({ onNavigate, canApprove }: { onNavigate: (tab: SubTab) => void; canApprove: boolean }) {
  const { pick } = useLang();
  const [overview, setOverview] = useState<OrgOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [comment, setComment] = useState('');

  const load = useCallback(async () => {
    try {
      setOverview(await adminApi.organisation.overview());
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const approve = async () => {
    if (!overview?.pendingReview) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await adminApi.organisation.approveVersion(overview.pendingReview.id);
      setNotice(`Version ${result.versionNumber} approved and published.`);
      setComment('');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const requestChanges = async () => {
    if (!overview?.pendingReview) return;
    if (!comment.trim()) {
      setError('Add a comment explaining what needs to change.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await adminApi.organisation.requestChanges(overview.pendingReview.id, comment.trim());
      setNotice(`Changes requested for version ${result.versionNumber}.`);
      setComment('');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!overview) {
    return (
      <div className="mt-4 space-y-3">
        {error ? (
          <Notice error={error} />
        ) : (
          <p className="rounded-2xl border border-ink-100 bg-white px-5 py-8 text-sm text-ink-500 shadow-card">Loading organisation dashboard…</p>
        )}
      </div>
    );
  }

  const { stats } = overview;
  const published = overview.publishedVersion;
  const draft = overview.openDraft;
  const pending = overview.pendingReview;

  return (
    <div className="mt-4 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Approved posts" value={stats.approvedPosts} hint={`${stats.groups} position groups`} icon={<Layers size={16} />} />
        <StatCard label="Occupied" value={stats.occupiedPosts} hint="Posts with a current holder" icon={<Users size={16} />} tone="success" />
        <StatCard label="Vacant" value={stats.vacantPosts} hint={`${stats.vacancyRate}% vacancy rate`} icon={<UserRound size={16} />} tone="warning" />
        <StatCard label="Leadership roles" value={`${stats.leadershipOccupied}/${stats.leadershipPosts}`} hint="Tracked outside the establishment count" icon={<ShieldCheck size={16} />} />
        <StatCard label="Units" value={stats.units} hint={`${overview.peopleCount} people`} icon={<Building2 size={16} />} />
      </div>

      <Notice error={error} notice={notice} />

      {overview.hasUnpublishedChanges && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-800">
          <span>The working structure has changes that are not in the published version.</span>
          <button type="button" onClick={() => onNavigate('structure')} className={smallNeutral}>
            Edit structure
          </button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
          <h3 className="font-display text-base font-bold text-ink-900">Posts by unit</h3>
          <div className="mt-3 space-y-3">
            {stats.byUnit.length === 0 ? (
              <p className="text-sm text-ink-500">No establishment posts yet.</p>
            ) : (
              stats.byUnit.map((row) => (
                <BreakdownRow
                  key={row.unitId}
                  label={`${row.nameEn || row.unitId} (${row.occupied} occupied, ${row.vacant} vacant)`}
                  value={row.approved}
                  total={stats.approvedPosts}
                />
              ))
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
          <h3 className="font-display text-base font-bold text-ink-900">Posts by grade</h3>
          <div className="mt-3 space-y-3">
            {stats.byGrade.length === 0 ? (
              <p className="text-sm text-ink-500">No graded posts yet.</p>
            ) : (
              stats.byGrade.map((row) => (
                <BreakdownRow key={row.grade} label={row.grade} value={row.count} total={stats.approvedPosts} />
              ))
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
          <h3 className="font-display text-base font-bold text-ink-900">Posts by employment type</h3>
          <div className="mt-3 space-y-3">
            {stats.byEmploymentType.length === 0 ? (
              <p className="text-sm text-ink-500">No employment types yet.</p>
            ) : (
              stats.byEmploymentType.map((row) => (
                <BreakdownRow
                  key={row.employmentType}
                  label={EMPLOYMENT_LABEL[row.employmentType as OrgEmploymentType] ?? row.employmentType}
                  value={row.count}
                  total={stats.approvedPosts}
                />
              ))
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink-900">Published version</h3>
            <ShieldCheck size={17} className="text-success-600" />
          </div>
          {published ? (
            <div className="mt-3 space-y-1.5 text-sm text-ink-600">
              <p className="font-semibold text-ink-900">
                Version {published.versionNumber} · {pick(published.titleEn, published.titleDv) || 'Organisation structure'}
              </p>
              <p>
                Published {formatDate(published.publishedAt)} by {published.approvedByName || published.submittedByName || '—'}
              </p>
              {published.stats && <p className="text-xs text-ink-500">{statsLine(published.stats)}</p>}
              <p className="text-xs text-ink-400">This is the version shown on the public organisation chart.</p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-ink-500">Nothing has been published yet. The public page shows an empty chart until the first version is approved.</p>
          )}
        </div>

        <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
          <h3 className="font-display text-base font-bold text-ink-900">Working draft</h3>
          {draft ? (
            <div className="mt-3 space-y-1.5 text-sm text-ink-600">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-ink-900">Version {draft.versionNumber}</span>
                <StatusBadge status={draft.status} />
              </div>
              <p>{draft.changeSummary || 'No change summary yet.'}</p>
              {draft.stats && <p className="text-xs text-ink-500">{statsLine(draft.stats)}</p>}
            </div>
          ) : (
            <p className="mt-3 text-sm text-ink-500">No open draft. Save a draft snapshot in Versions when the working structure is ready for review.</p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => onNavigate('structure')} className={smallPrimary}>
              <Pencil size={13} /> Edit structure
            </button>
            <button type="button" onClick={() => onNavigate('preview')} className={smallNeutral}>
              <Eye size={13} /> Preview
            </button>
            <button type="button" onClick={() => onNavigate('versions')} className={smallNeutral}>
              <Send size={13} /> Versions
            </button>
          </div>
        </div>
      </div>

      {pending && (
        <div className="rounded-2xl border border-primary-200 bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-base font-bold text-ink-900">Pending review</h3>
            <StatusBadge status={pending.status} />
          </div>
          <p className="mt-1.5 text-sm text-ink-600">
            Version {pending.versionNumber} · submitted by {pending.submittedByName || '—'} on {formatDate(pending.submittedAt)}
          </p>
          {pending.changeSummary && <p className="mt-2 text-sm text-ink-700">{pending.changeSummary}</p>}
          {pending.stats && <p className="mt-1 text-xs text-ink-500">{statsLine(pending.stats)}</p>}
          {canApprove ? (
            <div className="mt-3 space-y-2">
              <textarea
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Review comment (required when requesting changes)"
                className={inputClass}
              />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={approve} disabled={busy} className={primaryButton}>
                  <CheckCircle2 size={15} /> Approve &amp; publish
                </button>
                <button type="button" onClick={requestChanges} disabled={busy || !comment.trim()} className={secondaryButton}>
                  <XCircle size={15} /> Request changes
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-3 rounded-xl bg-ink-50 px-3 py-2 text-sm text-ink-500">
              Waiting for a reviewer with publishing permission. You can preview the submitted version in the Versions tab.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- Structure builder ----------

function AdminAvatar({ photoUrl, vacant }: { photoUrl?: string | null; vacant: boolean }) {
  if (vacant) {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-warning-300 bg-warning-50 text-warning-600">
        <UserRound size={17} />
      </span>
    );
  }
  if (photoUrl) {
    return <img src={photoUrl} alt="" className="h-10 w-10 shrink-0 rounded-full border-2 border-primary-100 object-cover" />;
  }
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-100 text-primary-700">
      <Users size={17} />
    </span>
  );
}

function SlotRow({
  slot,
  group,
  canManage,
  historyOpen,
  onToggleHistory,
  onEdit,
  onAssign,
  onEnd,
  onDelete,
}: {
  slot: OrgPositionRecord;
  group: OrgGroupRecord;
  canManage: boolean;
  historyOpen: boolean;
  onToggleHistory: () => void;
  onEdit: () => void;
  onAssign: () => void;
  onEnd: () => void;
  onDelete: () => void;
}) {
  const { pick, lang } = useLang();
  const holder = slot.currentAssignment;
  const postLabel = slot.code || `Post ${String(slot.postNumber).padStart(2, '0')}`;

  return (
    <li className={`rounded-2xl border p-3 ${slot.isActive ? (holder ? 'border-ink-100 bg-white' : 'border-dashed border-warning-300 bg-warning-50/40') : 'border-ink-200 bg-ink-50/60 opacity-80'}`}>
      <div className="flex flex-wrap items-start gap-3">
        <AdminAvatar photoUrl={holder?.personPhotoUrl} vacant={!holder} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-ink-100 px-1.5 py-0.5 text-[10px] font-semibold text-ink-600" dir="ltr">
              {postLabel}
            </span>
            <span className="text-xs font-semibold text-ink-700">
              {pick(group.titleEn, group.titleDv)}
            </span>
            {slot.grade && <span className="rounded bg-primary-50 px-1.5 py-0.5 text-[10px] font-medium text-primary-700">Grade {slot.grade}</span>}
            <span className="rounded bg-ink-50 px-1.5 py-0.5 text-[10px] font-medium text-ink-500">
              {EMPLOYMENT_LABEL[slot.employmentType] ?? slot.employmentType}
            </span>
            {!slot.isActive && <span className="rounded-full bg-ink-200 px-2 py-0.5 text-[10px] font-semibold text-ink-700">Inactive</span>}
            {slot.isActive && !holder && (
              <span className="rounded-full bg-warning-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-warning-800">
                Vacant
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-ink-700">
            {holder ? (
              <>
                <span className="font-medium" dir={lang === 'dv' ? 'rtl' : 'auto'}>
                  {pick(holder.personNameEn, holder.personNameDv)}
                </span>
                <span className="text-ink-500">
                  {' '}
                  · {ASSIGNMENT_LABEL[holder.assignmentType] ?? holder.assignmentType} · since {formatDate(holder.startDate, lang)}
                </span>
              </>
            ) : (
              <span className="text-warning-800">No current holder — the public chart shows this post as vacant.</span>
            )}
          </p>
          {(slot.effectiveFrom || slot.effectiveTo) && (
            <p className="mt-0.5 text-[11px] text-ink-400">
              Effective: {slot.effectiveFrom || '—'} → {slot.effectiveTo || 'ongoing'}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {canManage && (
            <>
              <button type="button" onClick={onEdit} className={smallPrimary}>
                <Pencil size={12} /> Edit post
              </button>
              {slot.isActive && (
                <button type="button" onClick={onAssign} className={smallNeutral}>
                  <UserPlus size={12} /> {holder ? 'Replace holder' : 'Assign'}
                </button>
              )}
              {holder && (
                <button type="button" onClick={onEnd} className={smallDanger}>
                  End assignment
                </button>
              )}
              {slot.assignments.length === 0 && (
                <button type="button" onClick={onDelete} className={smallDanger} title="Delete this post slot">
                  <Trash2 size={12} />
                </button>
              )}
            </>
          )}
          {slot.assignments.length > 0 && (
            <button type="button" onClick={onToggleHistory} className={smallNeutral}>
              <History size={12} /> {historyOpen ? 'Hide history' : 'History'}
            </button>
          )}
        </div>
      </div>
      {historyOpen && (
        <ul className="mt-3 space-y-1.5 rounded-xl bg-ink-50 px-3 py-2 text-xs text-ink-600">
          {slot.assignments.map((assignment) => (
            <li key={assignment.id} className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-ink-900">{pick(assignment.personNameEn, assignment.personNameDv)}</span>
              <span>· {ASSIGNMENT_LABEL[assignment.assignmentType] ?? assignment.assignmentType}</span>
              <span>
                · {formatDate(assignment.startDate, lang)} → {assignment.isCurrent ? 'current' : formatDate(assignment.endDate, lang)}
              </span>
              {assignment.isCurrent && (
                <span className="rounded-full bg-success-100 px-2 py-0.5 text-[10px] font-semibold text-success-800">Current</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function GroupCard({
  group,
  slots,
  canManage,
  reportsToTitle,
  childrenGroups,
  groupOverrides,
  onToggleGroup,
  renderGroupNode,
  onEdit,
  onAddSlot,
  onDelete,
  slotActions,
}: {
  group: OrgGroupRecord;
  slots: OrgPositionRecord[];
  canManage: boolean;
  reportsToTitle?: string;
  childrenGroups: OrgGroupRecord[];
  groupOverrides: Record<string, boolean>;
  onToggleGroup: (id: string) => void;
  renderGroupNode: (group: OrgGroupRecord, depth: number) => React.ReactNode;
  onEdit: () => void;
  onAddSlot: () => void;
  onDelete: () => void;
  slotActions: {
    historyFor: string | null;
    onToggleHistory: (id: string) => void;
    onEditSlot: (slot: OrgPositionRecord) => void;
    onAssign: (slot: OrgPositionRecord) => void;
    onEnd: (assignment: OrgAssignment) => void;
    onDeleteSlot: (slot: OrgPositionRecord) => void;
  };
}) {
  const { pick } = useLang();
  const open = groupOverrides[group.id] ?? group.isActive;

  return (
    <div className={`rounded-2xl border shadow-card ${group.isActive ? 'border-ink-100 bg-white' : 'border-ink-200 bg-ink-50/60 opacity-85'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 p-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleGroup(group.id)}
              className="inline-flex items-center gap-1.5 text-start font-display text-[16px] font-bold leading-snug text-ink-900 hover:text-primary-700"
              aria-expanded={open}
            >
              {open ? '▾' : '▸'} {pick(group.titleEn, group.titleDv)}
            </button>
            {group.code && <span className="rounded bg-ink-50 px-1.5 py-0.5 text-[10px] font-medium text-ink-500">{group.code}</span>}
            <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-600">
              {CATEGORY_LABEL[group.category] ?? group.category}
            </span>
            {group.isLeadership && (
              <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-primary-700">Leadership</span>
            )}
            {!group.countsInEstablishment && (
              <span className="rounded-full bg-accent-50 px-2 py-0.5 text-[10px] font-semibold text-accent-800">
                Leadership role — outside establishment count
              </span>
            )}
            {!group.isActive && <span className="rounded-full bg-ink-200 px-2 py-0.5 text-[10px] font-semibold text-ink-700">Inactive</span>}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
            <span className="font-semibold text-ink-700">
              {group.approvedQuantity} approved {group.approvedQuantity === 1 ? 'post' : 'posts'}
            </span>
            <span className="text-success-700">{group.occupiedQuantity} occupied</span>
            <span className={group.vacantQuantity > 0 ? 'font-semibold text-warning-800' : ''}>{group.vacantQuantity} vacant</span>
            {group.gradeRange && <span>Grade: {group.gradeRange}</span>}
            <span>{EMPLOYMENT_LABEL[group.employmentType] ?? group.employmentType}</span>
          </div>
          {reportsToTitle && <p className="mt-1 text-[11px] text-ink-400">Reports to: {reportsToTitle}</p>}
          {(group.effectiveFrom || group.effectiveTo) && (
            <p className="mt-0.5 text-[11px] text-ink-400">
              Effective: {group.effectiveFrom || '—'} → {group.effectiveTo || 'ongoing'}
            </p>
          )}
          {(group.descriptionEn || group.descriptionDv) && (
            <p className="mt-1.5 text-sm text-ink-500">{pick(group.descriptionEn, group.descriptionDv)}</p>
          )}
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={onEdit} className={smallPrimary}>
              <Pencil size={12} /> Edit group
            </button>
            <button type="button" onClick={onAddSlot} className={smallNeutral}>
              <Plus size={12} /> Add post
            </button>
            <button type="button" onClick={onDelete} className={smallDanger} title="Delete this group (only when empty)">
              <Trash2 size={12} />
            </button>
          </div>
        )}
      </div>

      {open && (
        <div className="border-t border-ink-100 bg-sand-50/50 p-4">
          {slots.length === 0 ? (
            <p className="text-sm text-ink-500">No post slots in this group yet.</p>
          ) : (
            <ul className="space-y-2">
              {slots.map((slot) => (
                <SlotRow
                  key={slot.id}
                  slot={slot}
                  group={group}
                  canManage={canManage}
                  historyOpen={slotActions.historyFor === slot.id}
                  onToggleHistory={() => slotActions.onToggleHistory(slot.id)}
                  onEdit={() => slotActions.onEditSlot(slot)}
                  onAssign={() => slotActions.onAssign(slot)}
                  onEnd={() => slot.currentAssignment && slotActions.onEnd(slot.currentAssignment)}
                  onDelete={() => slotActions.onDeleteSlot(slot)}
                />
              ))}
            </ul>
          )}
          {childrenGroups.length > 0 && (
            <div className="mt-3 space-y-3 border-s-2 border-primary-100 ps-4">
              {childrenGroups.map((child) => renderGroupNode(child, 1))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StructurePanel({ canManage }: { canManage: boolean }) {
  const { pick } = useLang();
  const [data, setData] = useState<OrgWorkingData | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const [groupOverrides, setGroupOverrides] = useState<Record<string, boolean>>({});
  const [unitForm, setUnitForm] = useState<{ mode: 'new' } | { mode: 'edit'; unit: OrgUnitRecord } | null>(null);
  const [groupForm, setGroupForm] = useState<
    { mode: 'new'; unitId?: string } | { mode: 'edit'; group: OrgGroupRecord } | null
  >(null);
  const [slotForm, setSlotForm] = useState<
    { mode: 'new'; group: OrgGroupRecord } | { mode: 'edit'; group: OrgGroupRecord; slot: OrgPositionRecord } | null
  >(null);
  const [assignFor, setAssignFor] = useState<OrgPositionRecord | null>(null);
  const [historyFor, setHistoryFor] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const next = await adminApi.organisation.working();
      setData(next);
      setError(null);
      if (canManage) {
        try {
          setPeople(await adminApi.people.list());
        } catch {
          // The People list is only needed to fill the assignment picker.
        }
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!assignFor || !data) return;
    const fresh = data.positions.find((position) => position.id === assignFor.id);
    if (fresh && fresh !== assignFor) setAssignFor(fresh);
  }, [data, assignFor]);

  const endAssignment = async (assignment: OrgAssignment) => {
    if (!window.confirm(`End the assignment of ${assignment.personNameEn}? The post will become vacant.`)) return;
    setError(null);
    setNotice(null);
    try {
      await adminApi.organisation.endAssignment(assignment.id);
      setNotice(`${assignment.personNameEn}'s assignment ended. The post is now vacant.`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const removeSlot = async (slot: OrgPositionRecord) => {
    if (!window.confirm('Delete this post slot? This cannot be undone.')) return;
    setError(null);
    setNotice(null);
    try {
      await adminApi.organisation.removeSlot(slot.id);
      setNotice('Post slot deleted.');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const removeGroup = async (group: OrgGroupRecord) => {
    if (!window.confirm('Delete this position group and its empty post slots? This cannot be undone.')) return;
    setError(null);
    setNotice(null);
    try {
      await adminApi.organisation.removeGroup(group.id);
      setNotice('Position group deleted.');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const removeUnit = async (unit: OrgUnitRecord) => {
    if (!window.confirm('Delete this unit? Units with position groups or sub-units cannot be deleted.')) return;
    setError(null);
    setNotice(null);
    try {
      await adminApi.organisation.removeUnit(unit.id);
      setNotice('Unit deleted.');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  if (loading) {
    return <p className="mt-4 rounded-2xl border border-ink-100 bg-white px-5 py-8 text-sm text-ink-500 shadow-card">Loading working structure…</p>;
  }
  if (!data) {
    return (
      <div className="mt-4">
        <Notice error={error ?? 'Could not load the organisation structure.'} />
      </div>
    );
  }

  const units = [...data.units].sort((a, b) => a.sortOrder - b.sortOrder || a.nameEn.localeCompare(b.nameEn));
  const activeUnits = units.filter((unit) => unit.isActive);
  const inactiveUnits = units.filter((unit) => !unit.isActive);
  const groups = [...data.groups].sort((a, b) => a.sortOrder - b.sortOrder || a.titleEn.localeCompare(b.titleEn));
  const groupById = new Map(groups.map((group) => [group.id, group]));
  const slotsByGroup = new Map<string, OrgPositionRecord[]>();
  for (const slot of data.positions) {
    const list = slotsByGroup.get(slot.groupId) ?? [];
    list.push(slot);
    slotsByGroup.set(slot.groupId, list);
  }
  for (const list of slotsByGroup.values()) {
    list.sort((a, b) => a.postNumber - b.postNumber || a.code?.localeCompare(b.code ?? '') || 0);
  }
  const groupsByUnit = new Map<string, OrgGroupRecord[]>();
  for (const group of groups) {
    const list = groupsByUnit.get(group.unitId) ?? [];
    list.push(group);
    groupsByUnit.set(group.unitId, list);
  }
  const childUnitsByParent = new Map<string, OrgUnitRecord[]>();
  for (const unit of units) {
    if (!unit.parentId) continue;
    const list = childUnitsByParent.get(unit.parentId) ?? [];
    list.push(unit);
    childUnitsByParent.set(unit.parentId, list);
  }

  const toggleGroup = (id: string) => {
    const group = groupById.get(id);
    const current = groupOverrides[id] ?? group?.isActive ?? false;
    setGroupOverrides((state) => ({ ...state, [id]: !current }));
  };

  const slotActions = {
    historyFor,
    onToggleHistory: (id: string) => setHistoryFor((current) => (current === id ? null : id)),
    onEditSlot: (slot: OrgPositionRecord) => {
      const group = groupById.get(slot.groupId);
      if (group) setSlotForm({ mode: 'edit', group, slot });
    },
    onAssign: (slot: OrgPositionRecord) => setAssignFor(slot),
    onEnd: (assignment: OrgAssignment) => void endAssignment(assignment),
    onDeleteSlot: (slot: OrgPositionRecord) => void removeSlot(slot),
  };

  const renderUnitGroups = (unit: OrgUnitRecord) => {
    const ownGroups = groupsByUnit.get(unit.id) ?? [];
    const ownIds = new Set(ownGroups.map((group) => group.id));
    const childrenByParent = new Map<string, OrgGroupRecord[]>();
    const roots: OrgGroupRecord[] = [];
    for (const group of ownGroups) {
      if (group.reportsToGroupId && ownIds.has(group.reportsToGroupId)) {
        const list = childrenByParent.get(group.reportsToGroupId) ?? [];
        list.push(group);
        childrenByParent.set(group.reportsToGroupId, list);
      } else {
        roots.push(group);
      }
    }
    const renderNode = (group: OrgGroupRecord, depth: number): React.ReactNode => {
      const children = childrenByParent.get(group.id) ?? [];
      const parent = group.reportsToGroupId ? groupById.get(group.reportsToGroupId) : undefined;
      return (
        <div key={group.id} className={depth > 0 ? 'border-s-2 border-primary-100 ps-4' : ''}>
          <GroupCard
            group={group}
            slots={slotsByGroup.get(group.id) ?? []}
            canManage={canManage}
            reportsToTitle={parent ? pick(parent.titleEn, parent.titleDv) : undefined}
            childrenGroups={children}
            groupOverrides={groupOverrides}
            onToggleGroup={toggleGroup}
            renderGroupNode={renderNode}
            onEdit={() => setGroupForm({ mode: 'edit', group })}
            onAddSlot={() => setSlotForm({ mode: 'new', group })}
            onDelete={() => void removeGroup(group)}
            slotActions={slotActions}
          />
        </div>
      );
    };
    return (
      <div className="mt-4 space-y-3">
        {roots.length === 0 ? (
          <p className="rounded-xl border border-dashed border-ink-200 bg-white/70 px-4 py-3 text-sm text-ink-500">
            No position groups in this unit yet.
          </p>
        ) : (
          roots.map((group) => renderNode(group, 0))
        )}
      </div>
    );
  };

  const renderUnit = (unit: OrgUnitRecord) => {
    const ownGroups = groupsByUnit.get(unit.id) ?? [];
    const childUnits = childUnitsByParent.get(unit.id) ?? [];
    const groupApproved = (group: OrgGroupRecord) => group.approvedQuantity;
    const ownEstablishment = ownGroups.filter((group) => group.countsInEstablishment).reduce((sum, group) => sum + groupApproved(group), 0);
    const ownLeadership = ownGroups.filter((group) => !group.countsInEstablishment).reduce((sum, group) => sum + groupApproved(group), 0);
    return (
      <section key={unit.id} className={`rounded-3xl border p-4 sm:p-5 ${unit.isActive ? 'border-ink-100 bg-sand-50/70' : 'border-ink-200 bg-ink-50/60'}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary-700 text-white">
              <Building2 size={18} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-lg font-bold leading-snug text-ink-900">{pick(unit.nameEn, unit.nameDv)}</h3>
                {unit.code && <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-ink-500">{unit.code}</span>}
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-ink-500">
                  {UNIT_KIND_LABEL[unit.kind] ?? unit.kind}
                </span>
                {!unit.isActive && <span className="rounded-full bg-ink-200 px-2 py-0.5 text-[10px] font-semibold text-ink-700">Inactive</span>}
              </div>
              {(unit.descriptionEn || unit.descriptionDv) && (
                <p className="mt-1 text-sm text-ink-500">{pick(unit.descriptionEn, unit.descriptionDv)}</p>
              )}
              <p className="mt-1 text-xs text-ink-500">
                {ownGroups.length} groups · {ownEstablishment} establishment posts
                {ownLeadership > 0 ? ` · ${ownLeadership} leadership role(s) outside count` : ''}
                {childUnits.length > 0 ? ` · ${childUnits.length} sub-unit(s)` : ''}
              </p>
            </div>
          </div>
          {canManage && (
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => setGroupForm({ mode: 'new', unitId: unit.id })} className={smallPrimary}>
                <Plus size={12} /> Position group
              </button>
              <button type="button" onClick={() => setUnitForm({ mode: 'edit', unit })} className={smallNeutral}>
                <Pencil size={12} /> Edit
              </button>
              <button type="button" onClick={() => void removeUnit(unit)} className={smallDanger}>
                <Trash2 size={12} />
              </button>
            </div>
          )}
        </div>
        {unit.isActive && renderUnitGroups(unit)}
        {!unit.isActive && (
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-ink-500">
            {ownGroups.length > 0 && (
              <span>
                Preserved groups: {ownGroups.length} · posts: {ownGroups.reduce((sum, group) => sum + group.approvedQuantity, 0)}
              </span>
            )}
            {ownGroups.slice(0, 6).map((group) => (
              <button key={group.id} type="button" onClick={() => setGroupForm({ mode: 'edit', group })} className={smallNeutral}>
                {pick(group.titleEn, group.titleDv)}
              </button>
            ))}
            {ownGroups.length > 6 && <span>+{ownGroups.length - 6} more (open the group via edit in the list below)</span>}
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="mt-4 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-ink-500">
          {data.stats.units} units · {data.stats.groups} groups · {statsLine(data.stats)}
        </span>
        {canManage && (
          <div className="ms-auto flex flex-wrap gap-2">
            <button type="button" onClick={() => setUnitForm({ mode: 'new' })} className={secondaryButton}>
              <Plus size={15} /> Add unit
            </button>
            <button
              type="button"
              onClick={() => setGroupForm({ mode: 'new' })}
              disabled={activeUnits.length === 0}
              title={activeUnits.length === 0 ? 'Add a unit first' : undefined}
              className={primaryButton}
            >
              <Plus size={15} /> Add position group
            </button>
          </div>
        )}
      </div>

      <Notice error={error} notice={notice} />
      {data.hasUnpublishedChanges && (
        <p className="rounded-xl border border-warning-200 bg-warning-50 px-4 py-2.5 text-sm text-warning-800">
          These working changes are not yet in the published version. Save a draft snapshot and submit it for approval in
          the Versions tab to publish them.
        </p>
      )}

      {unitForm && (
        <UnitForm
          initial={unitForm.mode === 'edit' ? unitForm.unit : null}
          units={data.units}
          onCancel={() => setUnitForm(null)}
          onSaved={() => {
            setUnitForm(null);
            setNotice('Unit saved.');
            void load();
          }}
        />
      )}

      {groupForm && (
        <GroupForm
          initial={groupForm.mode === 'edit' ? groupForm.group : null}
          defaultUnitId={groupForm.mode === 'new' ? groupForm.unitId : undefined}
          units={data.units}
          groups={data.groups}
          onCancel={() => setGroupForm(null)}
          onSaved={() => {
            setGroupForm(null);
            setNotice('Position group saved.');
            void load();
          }}
        />
      )}

      {slotForm && (
        <SlotForm
          initial={slotForm.mode === 'edit' ? slotForm.slot : null}
          group={slotForm.group}
          onCancel={() => setSlotForm(null)}
          onSaved={() => {
            setSlotForm(null);
            setNotice(slotForm.mode === 'edit' ? 'Post slot saved.' : 'Post slot added.');
            void load();
          }}
        />
      )}

      {assignFor && (
        <AssignmentForm
          slot={assignFor}
          people={people}
          onCancel={() => setAssignFor(null)}
          onSaved={() => {
            setAssignFor(null);
            setNotice('Assignment saved.');
            void load();
          }}
        />
      )}

      {activeUnits.length === 0 && (
        <div className="rounded-2xl border border-dashed border-ink-200 bg-white px-5 py-10 text-center text-sm text-ink-500 shadow-card">
          No active units yet. {canManage ? 'Use “Add unit” to create the root organisation.' : ''}
        </div>
      )}

      <div className="space-y-4">{activeUnits.map(renderUnit)}</div>

      {inactiveUnits.length > 0 && (
        <div className="rounded-2xl border border-ink-200 bg-white p-4 shadow-card sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-ink-900">Inactive / archived units ({inactiveUnits.length})</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-500">
                Preserved records are never deleted automatically. They remain available here with their assignment history;
                reactivate a group or unit to reuse it in the working structure.
              </p>
            </div>
            <button type="button" onClick={() => setShowInactive((value) => !value)} className={smallNeutral}>
              {showInactive ? 'Hide inactive units' : 'Show inactive units'}
            </button>
          </div>
          {showInactive && <div className="mt-4 space-y-4">{inactiveUnits.map(renderUnit)}</div>}
        </div>
      )}
    </div>
  );
}

// ---------- Forms ----------

function UnitForm({
  initial,
  units,
  onSaved,
  onCancel,
}: {
  initial: OrgUnitRecord | null;
  units: OrgUnitRecord[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { t, pick } = useLang();
  const [form, setForm] = useState<OrgUnitInput>({
    code: initial?.code ?? '',
    nameEn: initial?.nameEn ?? '',
    nameDv: initial?.nameDv ?? '',
    descriptionEn: initial?.descriptionEn ?? '',
    descriptionDv: initial?.descriptionDv ?? '',
    kind: initial?.kind ?? 'unit',
    parentId: initial?.parentId ?? null,
    sortOrder: initial?.sortOrder ?? 0,
    isActive: initial?.isActive ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const update = <K extends keyof OrgUnitInput>(key: K, value: OrgUnitInput[K]) => setForm((current) => ({ ...current, [key]: value }));

  const excluded = useMemo(() => {
    const set = new Set<string>();
    if (!initial) return set;
    const addChildren = (id: string) => {
      set.add(id);
      for (const unit of units) {
        if (unit.parentId === id && !set.has(unit.id)) addChildren(unit.id);
      }
    };
    addChildren(initial.id);
    return set;
  }, [initial, units]);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (initial) await adminApi.organisation.updateUnit(initial.id, form);
      else await adminApi.organisation.createUnit(form);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-primary-200 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-base font-bold text-ink-900">{initial ? 'Edit unit' : 'New unit'}</h3>
        <button type="button" onClick={onCancel} className="text-sm font-medium text-ink-500 hover:text-ink-900">
          {t('admin.cancel')}
        </button>
      </div>
      <BilingualField label="Unit name" en={form.nameEn} dv={form.nameDv} onEnChange={(v) => update('nameEn', v)} onDvChange={(v) => update('nameDv', v)} />
      <BilingualField
        label="Description"
        en={form.descriptionEn}
        dv={form.descriptionDv}
        onEnChange={(v) => update('descriptionEn', v)}
        onDvChange={(v) => update('descriptionDv', v)}
        multiline
        rows={2}
        required={false}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Code (optional)">
          <input dir="ltr" value={form.code} onChange={(e) => update('code', e.target.value)} className={inputClass} placeholder="COUNCIL-ROOT" />
        </Field>
        <SelectField
          label="Unit type"
          value={form.kind}
          onChange={(v) => update('kind', v as OrgUnitKind)}
          options={UNIT_KINDS.map((kind) => ({ value: kind, label: UNIT_KIND_LABEL[kind] }))}
        />
        <SelectField
          label="Sits under"
          value={form.parentId ?? ''}
          onChange={(v) => update('parentId', v || null)}
          options={[
            { value: '', label: '— Top level —' },
            ...units.filter((unit) => !excluded.has(unit.id)).map((unit) => ({ value: unit.id, label: pick(unit.nameEn, unit.nameDv) })),
          ]}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Sort order" hint="Lower numbers appear first among siblings.">
          <input type="number" min={0} value={form.sortOrder} onChange={(e) => update('sortOrder', Number(e.target.value) || 0)} className={inputClass} />
        </Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-ink-700">
          <input type="checkbox" checked={form.isActive} onChange={(e) => update('isActive', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
          Active (shown on the public chart)
        </label>
      </div>
      <Notice error={error} />
      <button type="submit" disabled={saving} className={primaryButton}>
        {saving ? t('admin.saving') : t('admin.save')}
      </button>
    </form>
  );
}

function GroupForm({
  initial,
  defaultUnitId,
  units,
  groups,
  onSaved,
  onCancel,
}: {
  initial: OrgGroupRecord | null;
  defaultUnitId?: string;
  units: OrgUnitRecord[];
  groups: OrgGroupRecord[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { t, pick } = useLang();
  const [form, setForm] = useState<OrgGroupInput>({
    unitId: initial?.unitId ?? defaultUnitId ?? units.find((unit) => unit.isActive)?.id ?? units[0]?.id ?? '',
    code: initial?.code ?? '',
    titleEn: initial?.titleEn ?? '',
    titleDv: initial?.titleDv ?? '',
    descriptionEn: initial?.descriptionEn ?? '',
    descriptionDv: initial?.descriptionDv ?? '',
    category: initial?.category ?? 'officer',
    isLeadership: initial?.isLeadership ?? false,
    countsInEstablishment: initial?.countsInEstablishment ?? true,
    gradeRange: initial?.gradeRange ?? '',
    employmentType: initial?.employmentType ?? 'permanent',
    reportsToGroupId: initial?.reportsToGroupId ?? null,
    effectiveFrom: initial?.effectiveFrom ?? '',
    effectiveTo: initial?.effectiveTo ?? '',
    sortOrder: initial?.sortOrder ?? 0,
    isActive: initial?.isActive ?? true,
    approvedQuantity: initial?.approvedQuantity ?? 1,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const update = <K extends keyof OrgGroupInput>(key: K, value: OrgGroupInput[K]) => setForm((current) => ({ ...current, [key]: value }));

  const excluded = useMemo(() => {
    const set = new Set<string>();
    if (!initial) return set;
    set.add(initial.id);
    const childrenMap = new Map<string, OrgGroupRecord[]>();
    for (const group of groups) {
      if (!group.reportsToGroupId) continue;
      const list = childrenMap.get(group.reportsToGroupId) ?? [];
      list.push(group);
      childrenMap.set(group.reportsToGroupId, list);
    }
    const walk = (id: string) => {
      for (const child of childrenMap.get(id) ?? []) {
        if (!set.has(child.id)) {
          set.add(child.id);
          walk(child.id);
        }
      }
    };
    walk(initial.id);
    return set;
  }, [initial, groups]);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: OrgGroupInput = {
        ...form,
        code: form.code.trim(),
        effectiveFrom: form.effectiveFrom.trim(),
        effectiveTo: form.effectiveTo.trim(),
      };
      if (initial) await adminApi.organisation.updateGroup(initial.id, payload);
      else await adminApi.organisation.createGroup(payload);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-primary-200 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-base font-bold text-ink-900">{initial ? 'Edit position group' : 'New position group'}</h3>
        <button type="button" onClick={onCancel} className="text-sm font-medium text-ink-500 hover:text-ink-900">
          {t('admin.cancel')}
        </button>
      </div>
      <BilingualField label="Position title" en={form.titleEn} dv={form.titleDv} onEnChange={(v) => update('titleEn', v)} onDvChange={(v) => update('titleDv', v)} />
      <BilingualField
        label="Description"
        en={form.descriptionEn}
        dv={form.descriptionDv}
        onEnChange={(v) => update('descriptionEn', v)}
        onDvChange={(v) => update('descriptionDv', v)}
        multiline
        rows={2}
        required={false}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField
          label="Unit"
          value={form.unitId}
          onChange={(v) => update('unitId', v)}
          options={units.map((unit) => ({
            value: unit.id,
            label: `${pick(unit.nameEn, unit.nameDv)}${unit.isActive ? '' : ' (inactive)'}`,
          }))}
        />
        <Field label="Group code (optional)" hint="Used to generate post references such as FIN-01.">
          <input dir="ltr" value={form.code} onChange={(e) => update('code', e.target.value)} className={inputClass} placeholder="GRP-FINANCE" />
        </Field>
        <SelectField
          label="Category"
          value={form.category}
          onChange={(v) => update('category', v as OrgPositionCategory)}
          options={CATEGORIES.map((category) => ({ value: category, label: CATEGORY_LABEL[category] }))}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Grade / salary scale" hint="For example MS2/MS1, GS3 to MS2 or CS9-2.">
          <input dir="ltr" value={form.gradeRange} onChange={(e) => update('gradeRange', e.target.value)} className={inputClass} placeholder="MS2/MS1" />
        </Field>
        <SelectField
          label="Employment type"
          value={form.employmentType}
          onChange={(v) => update('employmentType', v as OrgEmploymentType)}
          options={EMPLOYMENT_TYPES.map((type) => ({ value: type, label: EMPLOYMENT_LABEL[type] }))}
        />
        <Field label="Approved quantity" hint="Number of individual post slots. Reducing is blocked while posts are occupied.">
          <input
            type="number"
            min={1}
            max={500}
            value={form.approvedQuantity}
            onChange={(e) => update('approvedQuantity', Math.max(1, Number(e.target.value) || 1))}
            className={inputClass}
          />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Reports to"
          value={form.reportsToGroupId ?? ''}
          onChange={(v) => update('reportsToGroupId', v || null)}
          options={[
            { value: '', label: '— Top of the structure —' },
            ...groups
              .filter((group) => !excluded.has(group.id))
              .map((group) => ({
                value: group.id,
                label: `${group.unitNameEn} · ${pick(group.titleEn, group.titleDv)}${group.isActive ? '' : ' (inactive)'}`,
              })),
          ]}
        />
        <Field label="Sort order" hint="Order within the unit and sibling groups.">
          <input type="number" min={0} value={form.sortOrder} onChange={(e) => update('sortOrder', Number(e.target.value) || 0)} className={inputClass} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Effective from (optional)">
          <input type="date" value={form.effectiveFrom} onChange={(e) => update('effectiveFrom', e.target.value)} className={inputClass} />
        </Field>
        <Field label="Effective to (optional)">
          <input type="date" value={form.effectiveTo} onChange={(e) => update('effectiveTo', e.target.value)} className={inputClass} />
        </Field>
      </div>
      <div className="space-y-2 rounded-xl bg-ink-50 px-3 py-3 text-sm text-ink-700">
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={form.isLeadership} onChange={(e) => update('isLeadership', e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-ink-300 text-primary-700" />
          <span>
            <span className="font-medium">Leadership position</span>
            <span className="block text-xs text-ink-500">Featured as the unit head and shown as a leadership role on the public chart.</span>
          </span>
        </label>
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={form.countsInEstablishment} onChange={(e) => update('countsInEstablishment', e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-ink-300 text-primary-700" />
          <span>
            <span className="font-medium">Counts toward the approved establishment total</span>
            <span className="block text-xs text-ink-500">
              Turn off for leadership roles tracked outside the establishment count (for example the Secretary General or Section head),
              as in the supplied 45-post establishment.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={form.isActive} onChange={(e) => update('isActive', e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-ink-300 text-primary-700" />
          <span>
            <span className="font-medium">Active (included in the published chart)</span>
          </span>
        </label>
      </div>
      <Notice error={error} />
      <button type="submit" disabled={saving} className={primaryButton}>
        {saving ? t('admin.saving') : t('admin.save')}
      </button>
    </form>
  );
}

function SlotForm({
  initial,
  group,
  onSaved,
  onCancel,
}: {
  initial: OrgPositionRecord | null;
  group: OrgGroupRecord;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { t, pick } = useLang();
  const [form, setForm] = useState<OrgSlotInput>({
    code: initial?.code ?? '',
    grade: initial?.grade ?? '',
    employmentType: initial?.employmentType ?? group.employmentType,
    effectiveFrom: initial?.effectiveFrom ?? '',
    effectiveTo: initial?.effectiveTo ?? '',
    sortOrder: initial?.sortOrder ?? group.sortOrder,
    isActive: initial?.isActive ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const update = <K extends keyof OrgSlotInput>(key: K, value: OrgSlotInput[K]) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (initial) await adminApi.organisation.updateSlot(initial.id, form);
      else await adminApi.organisation.addSlot(group.id, form);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-primary-200 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-ink-900">{initial ? 'Edit post slot' : 'Add post slot'}</h3>
          <p className="mt-0.5 text-sm text-ink-500">
            {pick(group.titleEn, group.titleDv)}
            {initial ? ` · Post ${String(initial.postNumber).padStart(2, '0')}` : ''}
          </p>
        </div>
        <button type="button" onClick={onCancel} className="text-sm font-medium text-ink-500 hover:text-ink-900">
          {t('admin.cancel')}
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Post reference (optional)" hint="Leave blank to use the group code and post number.">
          <input dir="ltr" value={form.code} onChange={(e) => update('code', e.target.value)} className={inputClass} placeholder="GRP-01" />
        </Field>
        <Field label="Grade (optional)" hint="Overrides the group grade range for this individual post.">
          <input dir="ltr" value={form.grade} onChange={(e) => update('grade', e.target.value)} className={inputClass} placeholder={group.gradeRange || 'MS1'} />
        </Field>
        <SelectField
          label="Employment type"
          value={form.employmentType}
          onChange={(v) => update('employmentType', v as OrgEmploymentType)}
          options={EMPLOYMENT_TYPES.map((type) => ({ value: type, label: EMPLOYMENT_LABEL[type] }))}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Effective from (optional)">
          <input type="date" value={form.effectiveFrom} onChange={(e) => update('effectiveFrom', e.target.value)} className={inputClass} />
        </Field>
        <Field label="Effective to (optional)">
          <input type="date" value={form.effectiveTo} onChange={(e) => update('effectiveTo', e.target.value)} className={inputClass} />
        </Field>
        <Field label="Sort order">
          <input type="number" min={0} value={form.sortOrder} onChange={(e) => update('sortOrder', Number(e.target.value) || 0)} className={inputClass} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-ink-700">
        <input type="checkbox" checked={form.isActive} onChange={(e) => update('isActive', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
        Active post slot (counted in the approved quantity and shown publicly when published)
      </label>
      <Notice error={error} />
      <button type="submit" disabled={saving} className={primaryButton}>
        {saving ? t('admin.saving') : initial ? t('admin.save') : 'Add post'}
      </button>
    </form>
  );
}

function AssignmentForm({
  slot,
  people,
  onSaved,
  onCancel,
}: {
  slot: OrgPositionRecord;
  people: Person[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { t, pick } = useLang();
  const current = slot.currentAssignment;
  const [personId, setPersonId] = useState('');
  const [assignmentType, setAssignmentType] = useState<OrgAssignmentType>(
    slot.category === 'governance' ? 'elected' : 'permanent'
  );
  const [startDate, setStartDate] = useState(todayIso());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const options = people.filter((person) => person.isActive).sort((a, b) => a.nameEn.localeCompare(b.nameEn));

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!personId) {
      setError('Select a person.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await adminApi.organisation.assign(slot.id, { personId, assignmentType, startDate, notes, replace: Boolean(current) });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-primary-200 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-base font-bold text-ink-900">
          {current ? 'Replace holder' : 'Assign person'} · {pick(slot.groupTitleEn, slot.groupTitleDv)} · Post{' '}
          {String(slot.postNumber).padStart(2, '0')}
        </h3>
        <button type="button" onClick={onCancel} className="text-sm font-medium text-ink-500 hover:text-ink-900">
          {t('admin.cancel')}
        </button>
      </div>
      {current && (
        <p className="rounded-xl border border-warning-200 bg-warning-50 px-3 py-2 text-sm text-warning-800">
          Current holder: {pick(current.personNameEn, current.personNameDv)} (since {formatDate(current.startDate)}). Saving this form
          ends their assignment on the new start date and keeps it in the history. The new start date cannot be before{' '}
          {formatDate(current.startDate)}.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Person"
          value={personId}
          onChange={setPersonId}
          options={[
            { value: '', label: 'Select a person…' },
            ...options.map((person) => ({ value: person.id, label: `${person.nameEn}${person.nameDv ? ` · ${person.nameDv}` : ''}` })),
          ]}
        />
        <SelectField
          label="Assignment / membership type"
          value={assignmentType}
          onChange={(v) => setAssignmentType(v as OrgAssignmentType)}
          options={ASSIGNMENT_TYPES.map((type) => ({ value: type, label: ASSIGNMENT_LABEL[type] }))}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date">
          <input type="date" value={startDate} max={todayIso()} onChange={(e) => setStartDate(e.target.value)} className={inputClass} required />
        </Field>
        <Field label="Notes (internal)">
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} placeholder="Optional" />
        </Field>
      </div>
      <p className="text-xs text-ink-500">A post can have one current holder; replacing a holder preserves the previous assignment in history. Use the People tab to add people and photos.</p>
      <Notice error={error} />
      <button type="submit" disabled={saving} className={primaryButton}>
        {saving ? t('admin.saving') : current ? 'Replace current holder' : 'Assign person'}
      </button>
    </form>
  );
}

// ---------- Preview ----------

function PreviewPanel() {
  const [preview, setPreview] = useState<OrgPreviewSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    adminApi.organisation
      .preview()
      .then((result) => {
        if (active) setPreview(result);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) return <div className="mt-4"><Notice error={error} /></div>;
  if (!preview) {
    return <p className="mt-4 rounded-2xl border border-ink-100 bg-white px-5 py-8 text-sm text-ink-500 shadow-card">Loading preview…</p>;
  }
  return (
    <div className="mt-4 space-y-3">
      <p className="rounded-xl border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-800">
        Working preview — this shows the current working structure (including unpublished changes). The public site only
        shows the latest approved and published version.
      </p>
      <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card sm:p-6">
        <OrganisationChart data={preview} />
      </div>
    </div>
  );
}

// ---------- Versions & publishing ----------

function VersionsPanel({ canManage, canApprove }: { canManage: boolean; canApprove: boolean }) {
  const { pick } = useLang();
  const [versions, setVersions] = useState<OrgVersionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [changeSummary, setChangeSummary] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [titleDv, setTitleDv] = useState('');
  const [comments, setComments] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      setVersions(await adminApi.organisation.versions());
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (action: () => Promise<void>, message?: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      if (message) setNotice(message);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const saveDraft = () =>
    run(async () => {
      await adminApi.organisation.saveDraft({ changeSummary: changeSummary.trim(), titleEn: titleEn.trim(), titleDv: titleDv.trim() });
      setChangeSummary('');
      setTitleEn('');
      setTitleDv('');
    }, 'Draft snapshot saved from the current working structure.');

  const hasOpenDraft = versions.some((version) => version.status === 'draft' || version.status === 'changes_requested');

  if (loading) {
    return <p className="mt-4 rounded-2xl border border-ink-100 bg-white px-5 py-8 text-sm text-ink-500 shadow-card">Loading versions…</p>;
  }

  return (
    <div className="mt-4 space-y-4">
      <Notice error={error} notice={notice} />

      {canManage && (
        <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
          <h3 className="font-display text-base font-bold text-ink-900">Save draft snapshot</h3>
          <p className="mt-1 text-sm text-ink-500">
            Captures the current working structure (units, position groups, post slots and current holders) into the open draft.
            The public site does not change until a reviewer approves and publishes the version.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Title (English)">
              <input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className={inputClass} placeholder="Organisation structure" />
            </Field>
            <Field label="Title (Dhivehi)">
              <input dir="rtl" value={titleDv} onChange={(e) => setTitleDv(e.target.value)} className={inputClass} placeholder="ލަފާގެ އޮނިގަނޑު" />
            </Field>
          </div>
          <Field label="Change summary">
            <textarea
              rows={2}
              value={changeSummary}
              onChange={(e) => setChangeSummary(e.target.value)}
              className={inputClass}
              placeholder="What changed in this version? Shown to reviewers."
            />
          </Field>
          <div className="mt-3">
            <button type="button" onClick={() => void saveDraft()} disabled={busy} className={primaryButton}>
              <Send size={15} /> {hasOpenDraft ? 'Refresh open draft' : 'Save draft snapshot'}
            </button>
          </div>
        </div>
      )}

      {versions.length === 0 && (
        <p className="rounded-2xl border border-ink-100 bg-white px-5 py-8 text-sm text-ink-500 shadow-card">
          No versions yet. {canManage ? 'Save a draft snapshot to begin the review and publishing process.' : ''}
        </p>
      )}

      {versions.map((version) => {
        const comment = comments[version.id] ?? '';
        return (
          <article key={version.id} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-base font-bold text-ink-900">Version {version.versionNumber}</h3>
              <StatusBadge status={version.status} />
              <span className="text-sm text-ink-600">{pick(version.titleEn, version.titleDv) || 'Organisation structure'}</span>
              {version.status === 'published' && <ShieldCheck size={16} className="text-success-600" />}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-500">
              <span className="inline-flex items-center gap-1">
                <Clock3 size={12} /> Updated {formatDate(version.updatedAt)}
              </span>
              {version.createdByName && <span>Created by {version.createdByName}</span>}
              {version.submittedAt && (
                <span>
                  Submitted by {version.submittedByName || '—'} on {formatDate(version.submittedAt)}
                </span>
              )}
              {version.approvedAt && (
                <span>
                  Approved by {version.approvedByName || '—'} on {formatDate(version.approvedAt)}
                </span>
              )}
              {version.publishedAt && <span>Published {formatDate(version.publishedAt)}</span>}
            </div>
            {version.changeSummary && <p className="mt-2 text-sm text-ink-700">{version.changeSummary}</p>}
            {version.stats && <p className="mt-1 text-xs text-ink-500">{statsLine(version.stats)}</p>}
            {version.status === 'published' && (
              <p className="mt-2 text-xs text-success-700">Published snapshots are immutable and shown on the public organisation chart.</p>
            )}
            {version.status === 'archived' && (
              <p className="mt-2 text-xs text-ink-500">Archived published version — kept unchanged for the historical record.</p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {(version.status === 'draft' || version.status === 'changes_requested') && canManage && (
                <>
                  <button
                    type="button"
                    onClick={() => void run(() => adminApi.organisation.saveDraft({}).then(() => undefined), 'Draft snapshot refreshed from the working structure.')}
                    disabled={busy}
                    className={smallNeutral}
                  >
                    Refresh snapshot
                  </button>
                  <button
                    type="button"
                    onClick={() => void run(() => adminApi.organisation.submitVersion(version.id).then(() => undefined), 'Submitted for review.')}
                    disabled={busy}
                    className={smallPrimary}
                  >
                    <Send size={12} /> Submit for review
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Discard this draft? The working structure is not affected.')) {
                        void run(() => adminApi.organisation.discardVersion(version.id), 'Draft discarded.');
                      }
                    }}
                    disabled={busy}
                    className={smallDanger}
                  >
                    <Trash2 size={12} /> Discard draft
                  </button>
                </>
              )}
              {version.status === 'submitted' && canManage && (
                <button
                  type="button"
                  onClick={() => void run(() => adminApi.organisation.withdrawVersion(version.id).then(() => undefined), 'Version withdrawn back to draft.')}
                  disabled={busy}
                  className={smallNeutral}
                >
                  Withdraw
                </button>
              )}
            </div>

            {version.status === 'submitted' && canApprove && (
              <div className="mt-3 space-y-2 rounded-xl bg-sand-50 p-3">
                <textarea
                  rows={2}
                  value={comment}
                  onChange={(e) => setComments((current) => ({ ...current, [version.id]: e.target.value }))}
                  placeholder="Review comment (required when requesting changes)"
                  className={inputClass}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Approve and publish version ${version.versionNumber}? It will replace the currently published version on the public site.`)) {
                        void run(() => adminApi.organisation.approveVersion(version.id).then(() => undefined), `Version ${version.versionNumber} approved and published.`);
                      }
                    }}
                    disabled={busy}
                    className={primaryButton}
                  >
                    <CheckCircle2 size={15} /> Approve &amp; publish
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!comment.trim()) {
                        setError('Add a comment explaining what needs to change.');
                        return;
                      }
                      void run(
                        () => adminApi.organisation.requestChanges(version.id, comment.trim()).then(() => undefined),
                        `Changes requested for version ${version.versionNumber}.`
                      );
                    }}
                    disabled={busy || !comment.trim()}
                    className={secondaryButton}
                  >
                    <XCircle size={15} /> Request changes
                  </button>
                </div>
              </div>
            )}
            {version.status === 'submitted' && !canApprove && (
              <p className="mt-2 text-xs text-ink-500">Waiting for a reviewer with publishing permission to approve or request changes.</p>
            )}
            {version.status === 'changes_requested' && !canManage && (
              <p className="mt-2 text-xs text-warning-700">Changes were requested. An editor needs to refresh the snapshot and resubmit it.</p>
            )}
          </article>
        );
      })}
    </div>
  );
}
