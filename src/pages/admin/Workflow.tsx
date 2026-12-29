import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { adminApi } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import { OrganisationChart } from '../../components/OrganisationChart';
import type { OrgReviewItem, WorkflowHistoryEntry, WorkflowQueueItem, WorkflowStatus, WorkflowType } from '../../lib/types';

export const PermissionsContext = createContext<string[]>([]);

/** Whether the signed-in user may publish without review, optionally for one body's records. */
export function useCanPublish(body?: 'council' | 'wdc') {
  const permissions = useContext(PermissionsContext);
  return permissions.includes('content.publish') && (!body || permissions.includes(`${body}.approve`));
}

const buttonClass = 'rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50 disabled:opacity-50';

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Status, submit and history controls for one list row. `children` are the edit
 * and delete buttons, hidden when this user is not allowed to change the item.
 */
export function WorkflowActions({ type, id, isPublished, body, children }: { type: WorkflowType; id: string; isPublished: boolean; body?: 'council' | 'wdc'; children: ReactNode }) {
  const { t } = useLang();
  const canPublish = useCanPublish(body);
  // An approver looking at the other body's record can only read its history.
  const otherBody = useCanPublish() && !canPublish;
  const [status, setStatus] = useState<WorkflowStatus | null>(isPublished ? 'published' : null);
  const [history, setHistory] = useState<WorkflowHistoryEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => adminApi.workflow.get(type, id), [type, id]);

  useEffect(() => {
    if (isPublished) return setStatus('published');
    load().then((result) => {
      setStatus(result.status);
      // Show the reviewer's note without making the author look for it.
      if (result.status === 'changes_requested') setHistory(result.history);
    }).catch((err) => setError(message(err)));
  }, [isPublished, load]);

  const submit = async () => {
    setError(null);
    try {
      setStatus((await adminApi.workflow.act(type, id, 'submit')).status);
      setHistory(null);
    } catch (err) {
      setError(message(err));
    }
  };

  const toggleHistory = async () => {
    if (history) return setHistory(null);
    try {
      setHistory((await load()).history);
    } catch (err) {
      setError(message(err));
    }
  };

  const locked = otherBody || (!canPublish && status !== 'draft' && status !== 'changes_requested');

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {status && (
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${status === 'published' ? 'bg-primary-50 text-primary-700' : 'bg-warning-50 text-warning-700'}`}>
            {t((`admin.workflow.status.${status}`) as never)}
          </span>
        )}
        {!otherBody && (status === 'draft' || status === 'changes_requested') && <button type="button" onClick={submit} className={buttonClass}>{t('admin.workflow.submit')}</button>}
        <button type="button" onClick={toggleHistory} className={buttonClass}>{t('admin.workflow.history')}</button>
        {!locked && children}
      </div>
      {error && <p className="w-full text-xs text-danger-700">{error}</p>}
      {history && (
        <ul className="w-full space-y-1 rounded-xl bg-ink-50 px-3 py-2 text-xs text-ink-600">
          {history.length === 0 && <li>{t('admin.workflow.noHistory')}</li>}
          {history.map((entry) => (
            <li key={entry.id}>
              <span className="font-semibold text-ink-900">{t((`admin.workflow.action.${entry.action}`) as never)}</span>
              {' · '}{entry.username}{' · '}{new Date(entry.createdAt).toLocaleString()}
              {entry.comment && <span className="block whitespace-pre-wrap">{entry.comment}</span>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const HIDDEN_FIELDS = ['isPublished', 'isPublic', 'sortOrder'];

const label = (key: string) => key.replace(/([A-Z])/g, ' $1');

/** Plain read-only listing of a record's fields, including nested lists such as agenda items. */
function Fields({ record }: { record: Record<string, unknown> }) {
  return (
    <>
      {Object.entries(record).map(([key, value]) => {
        if (/^id$|Id$/.test(key) || HIDDEN_FIELDS.includes(key)) return null;
        if (Array.isArray(value)) {
          if (value.length === 0 || key === 'items') return null;
          return (
            <div key={key}>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-400" dir="ltr">{label(key)}</p>
              <ul className="space-y-2">
                {(value as Record<string, unknown>[]).map((entry, index) => (
                  <li key={index} className="space-y-1 rounded-lg border border-ink-200 bg-white p-3"><Fields record={entry} /></li>
                ))}
              </ul>
            </div>
          );
        }
        if (value === '' || !['string', 'number', 'boolean'].includes(typeof value)) return null;
        return (
          <div key={key}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-400" dir="ltr">{label(key)}</p>
            <p className="whitespace-pre-wrap text-ink-900" dir={key.endsWith('Dv') ? 'rtl' : 'auto'}>{String(value)}</p>
          </div>
        );
      })}
    </>
  );
}

function ContentPreview({ content }: { content: Record<string, unknown> }) {
  const file = content.file as { url?: string; fileName?: string } | null | undefined;
  const items = (content.items ?? []) as { id: string; url: string; kind: string; captionEn: string; captionDv: string }[];

  return (
    <div className="mt-3 space-y-3 rounded-xl bg-ink-50 p-4 text-sm">
      <Fields record={content} />
      {file?.url && <a href={file.url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary-700 hover:underline">{file.fileName ?? file.url}</a>}
      {items.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {items.map((item) => (
            <figure key={item.id}>
              {item.kind === 'video' ? <video src={item.url} controls className="h-28 w-full rounded-lg" /> : <img src={item.url} alt="" className="h-28 w-full rounded-lg object-cover" />}
              <figcaption className="text-xs text-ink-600" dir="auto">{item.captionEn || item.captionDv}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}

export function ReviewManager() {
  const { t, pick } = useLang();
  const [items, setItems] = useState<WorkflowQueueItem[]>([]);
  const [orgItems, setOrgItems] = useState<OrgReviewItem[]>([]);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await adminApi.workflow.queue());
    } catch (err) {
      setError(message(err));
    }
    try {
      setOrgItems(await adminApi.organisation.reviewQueue());
    } catch {
      setOrgItems([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const act = async (item: WorkflowQueueItem, action: 'approve' | 'request-changes') => {
    setError(null);
    try {
      await adminApi.workflow.act(item.entityType, item.entityId, action, comments[item.entityId] ?? '');
    } catch (err) {
      setError(message(err));
    }
    await load();
  };

  const actOrg = async (item: OrgReviewItem, action: 'approve' | 'request-changes') => {
    setError(null);
    try {
      if (action === 'approve') await adminApi.organisation.approveVersion(item.id);
      else await adminApi.organisation.requestChanges(item.id, comments[item.id] ?? '');
    } catch (err) {
      setError(message(err));
    }
    await load();
  };

  return (
    <section className="mt-6 space-y-4">
      {error && <p className="rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      {!loading && (items.length > 0 || orgItems.length > 0) && (
        <h2 className="font-display text-base font-bold text-ink-900">Waiting for review</h2>
      )}
      {orgItems.map((item) => (
        <article key={item.id} className="rounded-2xl border border-primary-200 bg-white p-5 shadow-card">
          <p className="font-medium text-ink-900">
            Version {item.versionNumber} · {pick(item.titleEn, item.titleDv) || 'Organisation structure'}
          </p>
          <p className="mt-1 text-xs text-ink-500">
            {t('admin.tab.structure')} · {item.submittedBy} · {item.submittedAt ? new Date(item.submittedAt).toLocaleString() : ''}
          </p>
          {item.changeSummary && <p className="mt-2 text-sm text-ink-700">{item.changeSummary}</p>}
          {item.stats && (
            <p className="mt-1 text-xs text-ink-500">
              {item.stats.units} units · {item.stats.positions} positions · {item.stats.filled} filled · {item.stats.vacant} vacant
            </p>
          )}
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-medium text-primary-700">{t('admin.workflow.preview')}</summary>
            <div className="mt-3 rounded-xl border border-ink-100 bg-white p-4">
              <OrganisationChart data={item.snapshot} />
            </div>
          </details>
          <textarea
            value={comments[item.id] ?? ''}
            onChange={(e) => setComments((c) => ({ ...c, [item.id]: e.target.value }))}
            placeholder={t('admin.workflow.comment')}
            aria-label={t('admin.workflow.comment')}
            rows={2}
            className="mt-3 w-full rounded-xl border border-ink-200 px-3 py-2 text-sm"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => actOrg(item, 'approve')} className="rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-800">
              {t('admin.workflow.approve')}
            </button>
            <button type="button" onClick={() => actOrg(item, 'request-changes')} disabled={!comments[item.id]?.trim()} className={buttonClass}>
              {t('admin.workflow.requestChanges')}
            </button>
          </div>
        </article>
      ))}
      {(loading || (items.length === 0 && orgItems.length === 0)) && (
        <div className="rounded-2xl border border-ink-100 bg-white px-5 py-10 text-sm text-ink-500">{t(loading ? 'loading.default' : 'admin.workflow.queueEmpty')}</div>
      )}
      {items.map((item) => (
        <article key={item.entityId} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
          <p className="font-medium text-ink-900">{pick(item.titleEn, item.titleDv)}</p>
          <p className="mt-1 text-xs text-ink-500">
            {t((`admin.tab.${item.entityType}`) as never)} · {item.submittedBy} · {new Date(item.submittedAt).toLocaleString()}
          </p>
          <details>
            <summary className="mt-3 cursor-pointer text-sm font-medium text-primary-700">{t('admin.workflow.preview')}</summary>
            <ContentPreview content={item.content} />
          </details>
          <textarea
            value={comments[item.entityId] ?? ''}
            onChange={(e) => setComments((c) => ({ ...c, [item.entityId]: e.target.value }))}
            placeholder={t('admin.workflow.comment')}
            aria-label={t('admin.workflow.comment')}
            rows={2}
            className="mt-3 w-full rounded-xl border border-ink-200 px-3 py-2 text-sm"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => act(item, 'approve')} className="rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-800">{t('admin.workflow.approve')}</button>
            <button type="button" onClick={() => act(item, 'request-changes')} disabled={!comments[item.entityId]?.trim()} className={buttonClass}>{t('admin.workflow.requestChanges')}</button>
          </div>
        </article>
      ))}
    </section>
  );
}
