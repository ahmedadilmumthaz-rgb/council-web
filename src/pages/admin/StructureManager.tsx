import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Eye,
  History,
  List,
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
  OrgOverview,
  OrgPositionCategory,
  OrgPositionInput,
  OrgPositionRecord,
  OrgPreviewSnapshot,
  OrgUnitInput,
  OrgUnitKind,
  OrgUnitRecord,
  OrgVersionSummary,
  OrgWorkingData,
  OrganisationVersionStatus,
  Person,
} from '../../lib/types';

const todayIso = () => new Date().toISOString().slice(0, 10);

const UNIT_KINDS: OrgUnitKind[] = ['secretariat', 'department', 'office', 'committee', 'other'];
const CATEGORIES: OrgPositionCategory[] = ['leadership', 'management', 'officer', 'support'];
const ASSIGNMENT_TYPES: OrgAssignmentType[] = ['permanent', 'acting', 'interim'];

const UNIT_KIND_LABEL: Record<OrgUnitKind, string> = {
  secretariat: 'Secretariat',
  department: 'Department',
  office: 'Office',
  committee: 'Committee',
  other: 'Other',
};

const CATEGORY_LABEL: Record<OrgPositionCategory, string> = {
  leadership: 'Leadership',
  management: 'Management',
  officer: 'Officer',
  support: 'Support',
};

const ASSIGNMENT_LABEL: Record<OrgAssignmentType, string> = {
  permanent: 'Permanent',
  acting: 'Acting',
  interim: 'Interim',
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
          Manage units, positions, people and assignments. Changes stay in the working structure until a version is
          approved and published; the public organisation chart only shows the latest published version. Vacant
          positions are shown clearly on the public chart.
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

function StatCard({ label, value, icon, tone = 'primary' }: { label: string; value: number; icon: React.ReactNode; tone?: 'primary' | 'warning' | 'success' }) {
  const iconTone =
    tone === 'warning' ? 'bg-warning-50 text-warning-700' : tone === 'success' ? 'bg-success-50 text-success-700' : 'bg-primary-50 text-primary-700';
  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">{label}</p>
        <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${iconTone}`}>{icon}</span>
      </div>
      <p className="mt-2 font-display text-2xl font-extrabold text-ink-900">{value}</p>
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

  const published = overview.publishedVersion;
  const draft = overview.openDraft;
  const pending = overview.pendingReview;

  return (
    <div className="mt-4 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Units" value={overview.stats.units} icon={<Building2 size={16} />} />
        <StatCard label="Positions" value={overview.stats.positions} icon={<Network size={16} />} />
        <StatCard label="Filled positions" value={overview.stats.filled} icon={<Users size={16} />} tone="success" />
        <StatCard label="Vacant positions" value={overview.stats.vacant} icon={<UserRound size={16} />} tone="warning" />
        <StatCard label="People" value={overview.peopleCount} icon={<Users size={16} />} />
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
              {published.stats && (
                <p className="text-xs text-ink-500">
                  {published.stats.units} units · {published.stats.positions} positions · {published.stats.filled} filled ·{' '}
                  {published.stats.vacant} vacant
                </p>
              )}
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
              {draft.stats && (
                <p className="text-xs text-ink-500">
                  {draft.stats.units} units · {draft.stats.positions} positions · {draft.stats.filled} filled · {draft.stats.vacant} vacant
                </p>
              )}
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
          {pending.stats && (
            <p className="mt-1 text-xs text-ink-500">
              {pending.stats.units} units · {pending.stats.positions} positions · {pending.stats.filled} filled · {pending.stats.vacant} vacant
            </p>
          )}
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
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-warning-300 bg-warning-50 text-warning-600">
        <UserRound size={18} />
      </span>
    );
  }
  if (photoUrl) {
    return <img src={photoUrl} alt="" className="h-11 w-11 shrink-0 rounded-full border-2 border-primary-100 object-cover" />;
  }
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-100 text-primary-700">
      <Users size={18} />
    </span>
  );
}

function AdminPositionCard({
  position,
  canManage,
  canDelete,
  historyOpen,
  reportsToTitle,
  onToggleHistory,
  onEdit,
  onAssign,
  onEnd,
  onDelete,
}: {
  position: OrgPositionRecord;
  canManage: boolean;
  canDelete: boolean;
  historyOpen: boolean;
  reportsToTitle?: string;
  onToggleHistory: () => void;
  onEdit: () => void;
  onAssign: () => void;
  onEnd: () => void;
  onDelete: () => void;
}) {
  const { pick, lang } = useLang();
  const holder = position.currentAssignment;
  const title = pick(position.titleEn, position.titleDv);

  return (
    <div
      className={`rounded-2xl border bg-white px-4 py-3 shadow-card ${
        position.isActive ? 'border-ink-100' : 'border-ink-200 opacity-75'
      } ${holder ? '' : 'border-dashed border-warning-300 bg-warning-50/40'}`}
    >
      <div className="flex flex-wrap items-start gap-3">
        <AdminAvatar photoUrl={holder?.personPhotoUrl} vacant={!holder} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-[15px] font-semibold leading-snug text-ink-900">{title}</p>
            {position.code && <span className="rounded bg-ink-50 px-1.5 py-0.5 text-[10px] font-medium text-ink-500">{position.code}</span>}
            {position.isLeadership && (
              <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-primary-700">Leadership</span>
            )}
            {!position.isActive && (
              <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold text-ink-600">Inactive</span>
            )}
            {!holder && (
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
              <span className="text-warning-800">No current holder — the public chart shows this as vacant.</span>
            )}
          </p>
          {reportsToTitle && <p className="mt-0.5 text-[11px] text-ink-400">Reports to: {reportsToTitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {canManage && (
            <>
              <button type="button" onClick={onEdit} className={smallPrimary}>
                <Pencil size={12} /> Edit
              </button>
              {position.isActive && (
                <button type="button" onClick={onAssign} className={smallNeutral}>
                  <UserPlus size={12} /> {holder ? 'Replace holder' : 'Assign'}
                </button>
              )}
              {holder && (
                <button type="button" onClick={onEnd} className={smallDanger}>
                  End assignment
                </button>
              )}
              {canDelete && (
                <button type="button" onClick={onDelete} className={smallDanger} title="Delete this empty position">
                  <Trash2 size={12} />
                </button>
              )}
            </>
          )}
          {position.assignments.length > 0 && (
            <button type="button" onClick={onToggleHistory} className={smallNeutral}>
              <History size={12} /> {historyOpen ? 'Hide history' : 'History'}
            </button>
          )}
        </div>
      </div>
      {historyOpen && (
        <ul className="mt-3 space-y-1.5 rounded-xl bg-ink-50 px-3 py-2 text-xs text-ink-600">
          {position.assignments.map((assignment) => (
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
  const [view, setView] = useState<'tree' | 'list'>('tree');
  const [unitForm, setUnitForm] = useState<{ mode: 'new' } | { mode: 'edit'; unit: OrgUnitRecord } | null>(null);
  const [positionForm, setPositionForm] = useState<
    { mode: 'new'; unitId?: string } | { mode: 'edit'; position: OrgPositionRecord } | null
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

  // Keep the assignment panel pointed at the refreshed position after reloads.
  useEffect(() => {
    if (!assignFor || !data) return;
    const fresh = data.positions.find((position) => position.id === assignFor.id);
    if (fresh && fresh !== assignFor) setAssignFor(fresh);
  }, [data, assignFor]);

  const endAssignment = async (assignment: OrgAssignment) => {
    if (!window.confirm(`End the assignment of ${assignment.personNameEn}? The position will become vacant.`)) return;
    setError(null);
    setNotice(null);
    try {
      await adminApi.organisation.endAssignment(assignment.id);
      setNotice(`${assignment.personNameEn}'s assignment ended. The position is now vacant.`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const removePosition = async (position: OrgPositionRecord) => {
    if (!window.confirm('Delete this position? This cannot be undone.')) return;
    setError(null);
    setNotice(null);
    try {
      await adminApi.organisation.removePosition(position.id);
      setNotice('Position deleted.');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const removeUnit = async (unit: OrgUnitRecord) => {
    if (!window.confirm('Delete this unit? Units with positions or sub-units cannot be deleted.')) return;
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
  const positions = [...data.positions].sort((a, b) => a.sortOrder - b.sortOrder || a.titleEn.localeCompare(b.titleEn));
  const positionsById = new Map(positions.map((position) => [position.id, position]));
  const childCount = new Map<string, number>();
  for (const position of positions) {
    if (position.reportsToPositionId) {
      childCount.set(position.reportsToPositionId, (childCount.get(position.reportsToPositionId) ?? 0) + 1);
    }
  }

  const reportsToTitle = (position: OrgPositionRecord): string | undefined => {
    if (!position.reportsToPositionId) return undefined;
    const parent = positionsById.get(position.reportsToPositionId);
    return parent ? pick(parent.titleEn, parent.titleDv) : undefined;
  };

  const renderPosition = (position: OrgPositionRecord) => (
    <AdminPositionCard
      key={position.id}
      position={position}
      canManage={canManage}
      canDelete={position.assignments.length === 0 && (childCount.get(position.id) ?? 0) === 0}
      historyOpen={historyFor === position.id}
      reportsToTitle={reportsToTitle(position)}
      onToggleHistory={() => setHistoryFor((current) => (current === position.id ? null : position.id))}
      onEdit={() => setPositionForm({ mode: 'edit', position })}
      onAssign={() => setAssignFor(position)}
      onEnd={() => position.currentAssignment && void endAssignment(position.currentAssignment)}
      onDelete={() => void removePosition(position)}
    />
  );

  const renderTreeBranch = (position: OrgPositionRecord, childrenByParent: Map<string, OrgPositionRecord[]>, nested: boolean) => {
    const children = childrenByParent.get(position.id) ?? [];
    return (
      <li key={position.id} className={nested ? 'org-branch' : ''}>
        {renderPosition(position)}
        {children.length > 0 && (
          <ul className="ms-5 mt-3 space-y-3 border-s-2 border-primary-200 ps-5">
            {children.map((child) => renderTreeBranch(child, childrenByParent, true))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div className="mt-4 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-full bg-ink-100 p-1" role="group" aria-label="Working structure view">
          <button
            type="button"
            onClick={() => setView('tree')}
            aria-pressed={view === 'tree'}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium ${
              view === 'tree' ? 'bg-white text-primary-800 shadow-card' : 'text-ink-600 hover:text-ink-900'
            }`}
          >
            <Network size={14} /> Tree view
          </button>
          <button
            type="button"
            onClick={() => setView('list')}
            aria-pressed={view === 'list'}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium ${
              view === 'list' ? 'bg-white text-primary-800 shadow-card' : 'text-ink-600 hover:text-ink-900'
            }`}
          >
            <List size={14} /> List view
          </button>
        </div>
        <span className="text-xs text-ink-500">
          {data.stats.units} units · {data.stats.positions} positions · {data.stats.filled} filled · {data.stats.vacant} vacant
        </span>
        {canManage && (
          <div className="ms-auto flex flex-wrap gap-2">
            <button type="button" onClick={() => setUnitForm({ mode: 'new' })} className={secondaryButton}>
              <Plus size={15} /> Add unit
            </button>
            <button
              type="button"
              onClick={() => setPositionForm({ mode: 'new' })}
              disabled={units.length === 0}
              title={units.length === 0 ? 'Add a unit first' : undefined}
              className={primaryButton}
            >
              <Plus size={15} /> Add position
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

      {positionForm && (
        <PositionForm
          initial={positionForm.mode === 'edit' ? positionForm.position : null}
          defaultUnitId={positionForm.mode === 'new' ? positionForm.unitId : undefined}
          units={data.units}
          positions={data.positions}
          onCancel={() => setPositionForm(null)}
          onSaved={() => {
            setPositionForm(null);
            setNotice('Position saved.');
            void load();
          }}
        />
      )}

      {assignFor && (
        <AssignmentForm
          position={assignFor}
          people={people}
          onCancel={() => setAssignFor(null)}
          onSaved={() => {
            setAssignFor(null);
            setNotice('Assignment saved.');
            void load();
          }}
        />
      )}

      {units.length === 0 && (
        <div className="rounded-2xl border border-dashed border-ink-200 bg-white px-5 py-10 text-center text-sm text-ink-500 shadow-card">
          No units yet. {canManage ? 'Use “Add unit” to create the first unit of the organisation.' : ''}
        </div>
      )}

      {units.length > 0 &&
        view === 'tree' &&
        units.map((unit) => {
          const own = positions.filter((position) => position.unitId === unit.id);
          const ownIds = new Set(own.map((position) => position.id));
          const childrenByParent = new Map<string, OrgPositionRecord[]>();
          const roots: OrgPositionRecord[] = [];
          for (const position of own) {
            if (position.reportsToPositionId && ownIds.has(position.reportsToPositionId)) {
              const list = childrenByParent.get(position.reportsToPositionId) ?? [];
              list.push(position);
              childrenByParent.set(position.reportsToPositionId, list);
            } else {
              roots.push(position);
            }
          }
          return (
            <section key={unit.id} className="rounded-3xl border border-ink-100 bg-sand-50/70 p-4 sm:p-5">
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
                      {!unit.isActive && (
                        <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold text-ink-600">Inactive</span>
                      )}
                    </div>
                    {(unit.descriptionEn || unit.descriptionDv) && (
                      <p className="mt-1 text-sm text-ink-500">{pick(unit.descriptionEn, unit.descriptionDv)}</p>
                    )}
                  </div>
                </div>
                {canManage && (
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => setPositionForm({ mode: 'new', unitId: unit.id })} className={smallPrimary}>
                      <Plus size={12} /> Position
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

              {own.length === 0 ? (
                <p className="mt-4 rounded-2xl border border-dashed border-ink-200 bg-white/70 px-4 py-3 text-sm text-ink-500">
                  No positions in this unit yet.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {roots.map((position) => renderTreeBranch(position, childrenByParent, false))}
                </ul>
              )}
            </section>
          );
        })}

      {units.length > 0 && view === 'list' && (
        <div className="space-y-4">
          {units.map((unit) => {
            const own = positions.filter((position) => position.unitId === unit.id);
            if (own.length === 0) return null;
            return (
              <section key={unit.id} className="rounded-3xl border border-ink-100 bg-white p-4 shadow-card sm:p-5">
                <h3 className="font-display text-base font-bold text-ink-900">{pick(unit.nameEn, unit.nameDv)}</h3>
                <ul className="mt-3 space-y-2">{own.map((position) => <li key={position.id}>{renderPosition(position)}</li>)}</ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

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
    kind: initial?.kind ?? 'department',
    parentId: initial?.parentId ?? null,
    sortOrder: initial?.sortOrder ?? 0,
    isActive: initial?.isActive ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const update = <K extends keyof OrgUnitInput>(key: K, value: OrgUnitInput[K]) => setForm((current) => ({ ...current, [key]: value }));

  // Exclude the unit itself and any of its descendants from the parent picker.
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
          <input dir="ltr" value={form.code} onChange={(e) => update('code', e.target.value)} className={inputClass} placeholder="COUNCIL" />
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
        <Field label="Sort order">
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

function PositionForm({
  initial,
  defaultUnitId,
  units,
  positions,
  onSaved,
  onCancel,
}: {
  initial: OrgPositionRecord | null;
  defaultUnitId?: string;
  units: OrgUnitRecord[];
  positions: OrgPositionRecord[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { t, pick } = useLang();
  const [form, setForm] = useState<OrgPositionInput>({
    unitId: initial?.unitId ?? defaultUnitId ?? units[0]?.id ?? '',
    code: initial?.code ?? '',
    titleEn: initial?.titleEn ?? '',
    titleDv: initial?.titleDv ?? '',
    descriptionEn: initial?.descriptionEn ?? '',
    descriptionDv: initial?.descriptionDv ?? '',
    category: initial?.category ?? 'officer',
    isLeadership: initial?.isLeadership ?? false,
    reportsToPositionId: initial?.reportsToPositionId ?? null,
    sortOrder: initial?.sortOrder ?? 0,
    isActive: initial?.isActive ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const update = <K extends keyof OrgPositionInput>(key: K, value: OrgPositionInput[K]) => setForm((current) => ({ ...current, [key]: value }));

  // Exclude the position itself and everything that reports up to it.
  const excluded = useMemo(() => {
    const set = new Set<string>();
    if (!initial) return set;
    set.add(initial.id);
    const childrenMap = new Map<string, OrgPositionRecord[]>();
    for (const position of positions) {
      if (!position.reportsToPositionId) continue;
      const list = childrenMap.get(position.reportsToPositionId) ?? [];
      list.push(position);
      childrenMap.set(position.reportsToPositionId, list);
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
  }, [initial, positions]);

  const unitById = useMemo(() => new Map(units.map((unit) => [unit.id, unit])), [units]);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (initial) await adminApi.organisation.updatePosition(initial.id, form);
      else await adminApi.organisation.createPosition(form);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-primary-200 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-base font-bold text-ink-900">{initial ? 'Edit position' : 'New position'}</h3>
        <button type="button" onClick={onCancel} className="text-sm font-medium text-ink-500 hover:text-ink-900">
          {t('admin.cancel')}
        </button>
      </div>
      <BilingualField label="Position title" en={form.titleEn} dv={form.titleDv} onEnChange={(v) => update('titleEn', v)} onDvChange={(v) => update('titleDv', v)} />
      <BilingualField
        label="Role description"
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
          options={units.map((unit) => ({ value: unit.id, label: pick(unit.nameEn, unit.nameDv) }))}
        />
        <SelectField
          label="Category"
          value={form.category}
          onChange={(v) => update('category', v as OrgPositionCategory)}
          options={CATEGORIES.map((category) => ({ value: category, label: CATEGORY_LABEL[category] }))}
        />
        <Field label="Code (optional)">
          <input dir="ltr" value={form.code} onChange={(e) => update('code', e.target.value)} className={inputClass} placeholder="PRES-01" />
        </Field>
      </div>
      <SelectField
        label="Reports to"
        value={form.reportsToPositionId ?? ''}
        onChange={(v) => update('reportsToPositionId', v || null)}
        options={[
          { value: '', label: '— Top of the structure —' },
          ...positions
            .filter((position) => !excluded.has(position.id))
            .map((position) => ({
              value: position.id,
              label: `${pick(unitById.get(position.unitId)?.nameEn ?? '', unitById.get(position.unitId)?.nameDv ?? '')} · ${pick(position.titleEn, position.titleDv)}`,
            })),
        ]}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Sort order">
          <input type="number" min={0} value={form.sortOrder} onChange={(e) => update('sortOrder', Number(e.target.value) || 0)} className={inputClass} />
        </Field>
        <div className="flex flex-col justify-end gap-2 pb-1 text-sm text-ink-700">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.isLeadership} onChange={(e) => update('isLeadership', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
            Leadership position (featured at the top of the public chart)
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.isActive} onChange={(e) => update('isActive', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
            Active (shown on the public chart)
          </label>
        </div>
      </div>
      <Notice error={error} />
      <button type="submit" disabled={saving} className={primaryButton}>
        {saving ? t('admin.saving') : t('admin.save')}
      </button>
    </form>
  );
}

function AssignmentForm({
  position,
  people,
  onSaved,
  onCancel,
}: {
  position: OrgPositionRecord;
  people: Person[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { t, pick } = useLang();
  const current = position.currentAssignment;
  const [personId, setPersonId] = useState('');
  const [assignmentType, setAssignmentType] = useState<OrgAssignmentType>('permanent');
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
      await adminApi.organisation.assign(position.id, { personId, assignmentType, startDate, notes, replace: Boolean(current) });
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
          {current ? 'Replace holder' : 'Assign person'} · {pick(position.titleEn, position.titleDv)}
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
          label="Assignment type"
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
      <p className="text-xs text-ink-500">A person cannot be assigned to this position while they already hold it. Use the People tab to add people and photos.</p>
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
            Captures the current working structure (units, positions and current holders) into the open draft. The public
            site does not change until a reviewer approves and publishes the version.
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
                  {version.status === 'submitted' ? 'Submitted' : 'Submitted'} by {version.submittedByName || '—'} on {formatDate(version.submittedAt)}
                </span>
              )}
              {version.approvedAt && (
                <span>
                  {version.status === 'published' ? 'Approved' : 'Approved'} by {version.approvedByName || '—'} on {formatDate(version.approvedAt)}
                </span>
              )}
              {version.publishedAt && <span>Published {formatDate(version.publishedAt)}</span>}
            </div>
            {version.changeSummary && <p className="mt-2 text-sm text-ink-700">{version.changeSummary}</p>}
            {version.stats && (
              <p className="mt-1 text-xs text-ink-500">
                {version.stats.units} units · {version.stats.positions} positions · {version.stats.filled} filled ·{' '}
                {version.stats.vacant} vacant
              </p>
            )}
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

