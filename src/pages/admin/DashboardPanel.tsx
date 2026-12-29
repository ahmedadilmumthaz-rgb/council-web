import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  FileText,
  FolderKanban,
  HardHat,
  Images,
  Languages,
  Megaphone,
  Newspaper,
  RefreshCw,
  ScrollText,
  Settings,
  Upload,
  Users,
} from 'lucide-react';
import { adminApi, errorMessage } from '../../lib/api';
import { formatDate } from '../../lib/format';
import type { AdminUser, DashboardData } from '../../lib/types';
import type { AdminTab } from './adminNav';

const primaryCard = 'rounded-2xl border border-ink-100 bg-white p-5 shadow-card';

function actionLabel(action: string): string {
  const words = action.replace(/[._]/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function DashboardPanel({
  currentUser,
  onNavigate,
}: {
  currentUser: AdminUser | null;
  onNavigate: (tab: AdminTab) => void;
}) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const permissions = currentUser?.permissions ?? [];

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await adminApi.dashboard.get());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const name = currentUser?.displayName || currentUser?.username || 'Administrator';

  const mainCards = data
    ? [
        { label: 'Published publications', value: data.stats.publications, icon: BookOpen, tone: 'primary' as const },
        { label: 'Announcements', value: data.stats.announcements, icon: Megaphone, tone: 'accent' as const },
        { label: 'Active projects', value: data.stats.projects, icon: HardHat, tone: 'success' as const },
        { label: 'Pending reviews', value: data.stats.pendingReviews, icon: ClipboardCheck, tone: 'warning' as const },
      ]
    : [];

  const secondaryCards = data
    ? [
        { label: 'News', value: data.stats.news, icon: Newspaper, tab: 'news' as AdminTab, permission: 'news.manage' },
        { label: 'Documents', value: data.stats.documents, icon: FileText, tab: 'documents' as AdminTab, permission: 'documents.manage' },
        { label: 'Reports', value: data.stats.reports, icon: ScrollText, tab: 'reports' as AdminTab, permission: 'reports.manage' },
        { label: 'Events', value: data.stats.events, icon: CalendarDays, tab: 'events' as AdminTab, permission: 'events.manage' },
        { label: 'Services', value: data.stats.services, icon: FolderKanban, tab: 'services' as AdminTab, permission: 'services.manage' },
        { label: 'Galleries', value: data.stats.galleries, icon: Images, tab: 'galleries' as AdminTab, permission: 'galleries.manage' },
        { label: 'People', value: data.stats.people, icon: Users, tab: 'people' as AdminTab, permission: 'people.manage' },
        { label: 'Media files', value: data.stats.media, icon: Images, tab: 'media' as AdminTab, permission: 'media.manage' },
      ]
    : [];

  const quickActions = [
    { label: 'New publication', tab: 'publications' as AdminTab, permission: 'publications.manage', icon: BookOpen },
    { label: 'New announcement', tab: 'announcements' as AdminTab, permission: 'announcements.manage', icon: Megaphone },
    { label: 'Upload document', tab: 'documents' as AdminTab, permission: 'documents.manage', icon: Upload },
    { label: 'New news article', tab: 'news' as AdminTab, permission: 'news.manage', icon: Newspaper },
    { label: 'Add person', tab: 'people' as AdminTab, permission: 'people.manage', icon: Users },
    { label: 'Review queue', tab: 'review' as AdminTab, permission: 'content.publish', icon: ClipboardCheck },
    { label: 'Site settings', tab: 'branding' as AdminTab, permission: 'branding.manage', icon: Settings },
  ].filter((action) => permissions.includes(action.permission));

  const toneClass = (tone: 'primary' | 'accent' | 'success' | 'warning') => {
    if (tone === 'accent') return 'bg-accent-50 text-accent-700';
    if (tone === 'success') return 'bg-success-50 text-success-700';
    if (tone === 'warning') return 'bg-warning-50 text-warning-700';
    return 'bg-primary-50 text-primary-700';
  };

  return (
    <div className="space-y-4">
      <div className={`${primaryCard} sm:p-6`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">Content management</p>
            <h2 className="mt-1 font-display text-2xl font-bold text-ink-900">Welcome back, {name}</h2>
            <p className="mt-1 text-sm text-ink-500">Here is what is happening on the council website.</p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
              error ? 'bg-danger-50 text-danger-700' : 'bg-success-50 text-success-700'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${error ? 'bg-danger-500' : 'bg-success-500'}`} />
            {error ? 'Unable to load overview' : loading ? 'Checking system…' : 'System operational'}
          </span>
        </div>
      </div>

      {error && (
        <div className={`${primaryCard} flex flex-wrap items-center justify-between gap-3 text-sm text-danger-700`}>
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold ring-1 ring-danger-200">
            <RefreshCw size={13} /> Try again
          </button>
        </div>
      )}

      {!data ? (
        !error && <p className={`${primaryCard} text-sm text-ink-500`}>Loading dashboard…</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {mainCards.map((card) => (
              <div key={card.label} className={primaryCard}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">{card.label}</p>
                    <p className="mt-2 font-display text-3xl font-extrabold text-ink-900">{card.value}</p>
                  </div>
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${toneClass(card.tone)}`}>
                    <card.icon size={20} />
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {quickActions.length > 0 && (
              <div className={primaryCard}>
                <h3 className="font-display text-base font-bold text-ink-900">Quick actions</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {quickActions.map((action) => (
                    <button
                      key={action.tab + action.label}
                      type="button"
                      onClick={() => onNavigate(action.tab)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-4 py-2 text-sm font-semibold text-primary-700 transition-colors hover:bg-primary-100"
                    >
                      <action.icon size={15} />
                      {action.label}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-xs text-ink-400">Opens the relevant management page where you can add or edit.</p>
              </div>
            )}

            <div className={primaryCard}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-base font-bold text-ink-900">Translation status</h3>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                  <Languages size={17} />
                </span>
              </div>
              <div className="mt-4 space-y-3">
                {(['en', 'dv'] as const).map((lang) => {
                  const value = lang === 'en' ? data.coverage.enPercent : data.coverage.dvPercent;
                  const count = lang === 'en' ? data.coverage.en : data.coverage.dv;
                  return (
                    <div key={lang}>
                      <div className="flex items-center justify-between text-xs font-medium text-ink-600">
                        <span>{lang === 'en' ? 'English' : 'Dhivehi'}</span>
                        <span>
                          {value}% complete ({count}/{data.coverage.total})
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-ink-100">
                        <div
                          className={`h-full rounded-full ${lang === 'en' ? 'bg-primary-600' : 'bg-accent-500'}`}
                          style={{ width: `${value}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-ink-400">
                Calculated from current content fields across publications, announcements, pages, people, navigation and
                settings.
              </p>
            </div>
          </div>

          <div className={primaryCard}>
            <h3 className="font-display text-base font-bold text-ink-900">Overview by module</h3>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {secondaryCards.map((card) => {
                const allowed = permissions.includes(card.permission);
                return (
                  <button
                    key={card.label}
                    type="button"
                    disabled={!allowed}
                    onClick={() => onNavigate(card.tab)}
                    className="flex items-center gap-3 rounded-xl border border-ink-100 bg-sand-50/60 px-3 py-2.5 text-start transition-colors enabled:hover:border-primary-200 enabled:hover:bg-primary-50 disabled:cursor-default"
                  >
                    <card.icon size={16} className="shrink-0 text-primary-700" />
                    <span className="min-w-0">
                      <span className="block font-display text-lg font-bold leading-none text-ink-900">{card.value}</span>
                      <span className="mt-1 block truncate text-[11px] font-medium text-ink-500">{card.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={primaryCard}>
            <h3 className="font-display text-base font-bold text-ink-900">Recent activity</h3>
            {data.canViewAudit ? (
              data.recentActivity.length === 0 ? (
                <p className="mt-3 text-sm text-ink-500">No recent activity yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-ink-100">
                  {data.recentActivity.map((entry) => (
                    <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                      <span className="min-w-0">
                        <span className="font-medium text-ink-900">{actionLabel(entry.action)}</span>
                        <span className="text-ink-400"> · {entry.entityType}</span>
                        <span className="block text-xs text-ink-500">
                          {entry.username} · {formatDate(entry.createdAt)} · {new Date(entry.createdAt).toLocaleTimeString()}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )
            ) : (
              <p className="mt-3 text-sm text-ink-500">
                Recent admin activity is available to users with audit log permission.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
