import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, LayoutDashboard, LogOut, Menu, Pencil, Plus, Trash2, Film, FileImage, X } from 'lucide-react';
import { adminApi, ApiRequestError, errorMessage } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { useLang } from '../../lib/i18n';
import { navigate } from '../../lib/router';
import type { AdminRole, AdminUser, Announcement, AttendanceStatus, AuditLog, Committee, CommitteeInput, CommitteeMember, CommitteeRole, Document, DocumentCategory, DocumentInput, DocumentVisibility, Event, EventCategory, EventInput, Gallery, GalleryInput, GalleryItemInput, GovernanceBody, MediaAsset, MediaAssetInput, NavItem, NewsArticle, NewsArticleInput, NewsCategory, Person, PersonOption, Project, Publication, Report, ReportInput, ReportType, Resolution, ResolutionInput, ResolutionStatus, ResolutionUpdate, Service, ServiceInput, Sitting, SittingAgendaItem, SittingAttendance, SittingBody, SittingInput, SittingStatus, SittingType, SiteBranding, SitePages, SiteSettings, SocialLink, SocialPlatform, Term, TermInput, UserInput } from '../../lib/types';
import { PermissionsContext, ReviewManager, useCanPublish, WorkflowActions } from './Workflow';
import { HeroManager } from './HeroManager';
import { StructureManager } from './StructureManager';
import { SittingFiles } from './RecordFiles';
import { PeopleManager } from './PeopleManager';
import { LoadingState } from '../LoadingState';
import { BrandingPanel } from './BrandingPanel';
import { TranslationPanel } from './TranslationPanel';
import { BackupPanel } from './BackupPanel';
import { IslandStatsManager } from './IslandStatsManager';
import { DashboardPanel } from './DashboardPanel';
import { ADMIN_NAV_GROUPS, canSeeAdminItem, type AdminTab } from './adminNav';
import { isPublicNotice } from '../../lib/contentTypes';
import { BrandFontsPanel } from './BrandFontsPanel';
import { FormsManager } from './FormsManager';
import { MenuBuilder } from './MenuBuilder';
import { PagePanel } from './PagePanel';
import { PublicationForm } from './PublicationForm';
import { ProjectForm } from './ProjectForm';
import { AnnouncementForm } from './AnnouncementForm';
import { BilingualField, Field, SelectField, TranslatableInput, inputClass } from '../../components/admin/Fields';

type Session = 'checking' | 'out' | 'in';

export function AdminPage({
  onSettingsChanged,
  onPagesChanged,
  branding,
  navItems,
}: {
  onSettingsChanged: (settings: SiteSettings) => void;
  onPagesChanged: (pages: SitePages) => void;
  branding: SiteBranding;
  navItems: NavItem[];
}) {
  const { t } = useLang();
  const [session, setSession] = useState<Session>('checking');
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(null);

  useEffect(() => {
    let active = true;
    adminApi
      .session()
      .then((result) => {
        if (active) {
          setSession(result.authenticated ? 'in' : 'out');
          setCurrentUser(result.authenticated ? result.user : null);
        }
      })
      .catch(() => {
        if (active) setSession('out');
      });
    return () => {
      active = false;
    };
  }, []);

  const logout = async () => {
    try {
      await adminApi.logout();
    } finally {
      setCurrentUser(null);
      setSession('out');
    }
  };

  if (session === 'checking') {
    return <LoadingState label={t('admin.checking')} />;
  }

  return (
    <div className="mx-auto max-w-7xl animate-fade-up px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <button
            onClick={() => navigate('home')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 transition-colors hover:text-primary-700"
          >
            <ArrowLeft size={14} className="rtl:rotate-180" />
            {t('admin.back')}
          </button>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink-900">
            {t('admin.title')}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-500">{t('admin.subtitle')}</p>
        </div>
        {session === 'in' && (
          <div className="flex items-center gap-3">
            {currentUser && (
              <div className="text-end">
                <p className="text-sm font-semibold text-ink-900">
                  {currentUser.displayName || currentUser.username}
                </p>
                <p className="text-xs text-ink-500">{currentUser.roleName}</p>
              </div>
            )}
            <button
              onClick={logout}
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-ink-700 shadow-card ring-1 ring-ink-100 transition-all hover:shadow-card-hover"
            >
              <LogOut size={15} />
              {t('admin.logout')}
            </button>
          </div>
        )}
      </div>

      {session === 'out' ? (
        <LoginPanel onSuccess={(user) => { setCurrentUser(user); setSession('in'); }} />
      ) : (
        <AdminWorkspace
          onSettingsChanged={onSettingsChanged}
          onPagesChanged={onPagesChanged}
          branding={branding}
          navItems={navItems}
          currentUser={currentUser}
        />
      )}
    </div>
  );
}

function LoginPanel({ onSuccess }: { onSuccess: (user: AdminUser) => void }) {
  const { t } = useLang();
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotSent, setForgotSent] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await adminApi.login(username, password);
      onSuccess(result.user);
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        setError(t('admin.login.invalid'));
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const submitForgot = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setForgotBusy(true);
    setForgotError(null);
    try {
      await adminApi.forgotPassword(email.trim());
      setForgotSent(true);
    } catch (err) {
      setForgotError(errorMessage(err));
    } finally {
      setForgotBusy(false);
    }
  };

  const backToLogin = () => {
    setMode('login');
    setForgotError(null);
    setForgotSent(false);
  };

  if (mode === 'forgot') {
    return (
      <div className="max-w-md rounded-3xl border border-ink-100 bg-white p-6 shadow-card sm:p-8">
        <h2 className="font-display text-xl font-bold text-ink-900">{t('admin.forgot.title')}</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-500">{t('admin.forgot.body')}</p>
        {forgotSent ? (
          <>
            <p className="mt-5 rounded-xl border border-success-200 bg-success-50 px-3 py-2.5 text-sm text-success-700">
              {t('admin.forgot.sent')}
            </p>
            <button
              type="button"
              onClick={backToLogin}
              className="mt-5 w-full rounded-full bg-primary-700 px-5 py-3 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"
            >
              {t('admin.forgot.back')}
            </button>
          </>
        ) : (
          <form onSubmit={submitForgot} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                {t('admin.forgot.email')}
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                dir="ltr"
                required
                className="w-full rounded-xl border border-ink-200 bg-white px-3 py-2.5 text-sm text-ink-900 shadow-sm transition-colors focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-100"
              />
            </label>
            {forgotError && <p className="text-sm text-danger-600">{forgotError}</p>}
            <button
              type="submit"
              disabled={forgotBusy || !email.trim()}
              className="w-full rounded-full bg-primary-700 px-5 py-3 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {forgotBusy ? t('admin.forgot.sending') : t('admin.forgot.submit')}
            </button>
            <button
              type="button"
              onClick={backToLogin}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-700 hover:underline"
            >
              <ArrowLeft size={14} className="rtl:rotate-180" />
              {t('admin.forgot.back')}
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-md rounded-3xl border border-ink-100 bg-white p-6 shadow-card sm:p-8">
      <h2 className="font-display text-xl font-bold text-ink-900">{t('admin.login.title')}</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-500">{t('admin.login.body')}</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-ink-500">
            {t('admin.login.username')}
          </span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            dir="ltr"
            required
            className="w-full rounded-xl border border-ink-200 bg-white px-3 py-2.5 text-sm text-ink-900 shadow-sm transition-colors focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-100"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-ink-500">
            {t('admin.password')}
          </span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
            className="w-full rounded-xl border border-ink-200 bg-white px-3 py-2.5 text-sm text-ink-900 shadow-sm transition-colors focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-100"
          />
        </label>
        {error && <p className="text-sm text-danger-600">{error}</p>}
        <button
          type="submit"
          disabled={busy || !username || !password}
          className="w-full rounded-full bg-primary-700 px-5 py-3 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? t('admin.signingIn') : t('admin.signIn')}
        </button>
        <div className="text-center">
          <button
            type="button"
            onClick={() => {
              setMode('forgot');
              setForgotError(null);
              setForgotSent(false);
            }}
            className="text-sm font-medium text-primary-700 hover:underline"
          >
            {t('admin.login.forgot')}
          </button>
        </div>
      </form>
    </div>
  );
}


function AdminWorkspace({
  onSettingsChanged,
  onPagesChanged,
  branding,
  navItems,
  currentUser,
}: {
  onSettingsChanged: (settings: SiteSettings) => void;
  onPagesChanged: (pages: SitePages) => void;
  branding: SiteBranding;
  navItems: NavItem[];
  currentUser: AdminUser | null;
}) {
  const { t } = useLang();
  const permissions = currentUser?.permissions ?? [];
  const isSuperAdmin = currentUser?.roleKey === 'SUPER_ADMIN';
  const [tab, setTab] = useState<AdminTab>('dashboard');
  // Bumped when the already-active item is clicked again, remounting that panel
  // so it returns to its main list page (e.g. closes an edit form).
  const [tabReset, setTabReset] = useState(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const visibleGroups = ADMIN_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => canSeeAdminItem(item, permissions, isSuperAdmin)),
  })).filter((group) => group.items.length > 0);
  const visibleTabs = visibleGroups.flatMap((group) => group.items);
  const active: AdminTab = tab === 'dashboard' || visibleTabs.some((item) => item.value === tab) ? tab : 'dashboard';

  const chooseTab = (value: AdminTab) => {
    if (value === active) setTabReset((count) => count + 1);
    setTab(value);
    setMobileNavOpen(false);
  };

  const navigation = (
    <>
      <button
        type="button"
        onClick={() => chooseTab('dashboard')}
        className={`flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-start text-sm font-semibold transition-colors ${
          active === 'dashboard'
            ? 'bg-primary-700 text-white shadow-card'
            : 'text-ink-700 hover:bg-primary-50 hover:text-primary-800'
        }`}
      >
        <LayoutDashboard size={16} />
        {t('admin.tab.dashboard')}
      </button>
      {visibleGroups.map((group) => (
        <div key={group.id} className="mt-4">
          <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-ink-400">{group.label}</p>
          <div className="mt-1.5 space-y-0.5">
            {group.items.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => chooseTab(item.value)}
                className={`block w-full rounded-xl px-3 py-2 text-start text-sm font-medium transition-colors ${
                  active === item.value
                    ? 'bg-primary-50 font-semibold text-primary-800'
                    : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900'
                }`}
              >
                {t((`admin.tab.${item.value}`) as never)}
              </button>
            ))}
          </div>
        </div>
      ))}
    </>
  );

  return (
    <PermissionsContext.Provider value={permissions}>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <aside className="hidden w-60 shrink-0 lg:block">
          <nav
            className="sticky top-5 max-h-[calc(100vh-2.5rem)] overflow-y-auto rounded-2xl border border-ink-100 bg-white p-3 shadow-card"
            aria-label="CMS sections"
          >
            {navigation}
          </nav>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-ink-100 bg-white p-3 shadow-card lg:hidden">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-ink-50 px-3 py-2 text-sm font-semibold text-ink-800"
            >
              <Menu size={16} /> Menu
            </button>
            <span className="truncate font-display text-sm font-bold text-ink-900">
              {t((`admin.tab.${active}`) as never)}
            </span>
          </div>

          <div key={`${active}-${tabReset}`}>
            {active === 'dashboard' && <DashboardPanel currentUser={currentUser} onNavigate={chooseTab} />}
            {active === 'publications' && <PublicationsManager />}
            {active === 'announcements' && <AnnouncementsManager />}
            {active === 'notices' && <AnnouncementsManager kind="notices" />}
            {active === 'projects' && <ProjectsManager />}
            {active === 'forms' && <FormsManager />}
            {active === 'home' && <PagePanel page="home" onSaved={onPagesChanged} />}
            {active === 'about' && <PagePanel page="about" onSaved={onPagesChanged} />}
            {active === 'branding' && <BrandingPanel branding={branding} onSettingsChanged={onSettingsChanged} />}
            {active === 'hero' && <HeroManager />}
            {active === 'nav' && <MenuBuilder items={navItems} onSettingsChanged={onSettingsChanged} />}
            {active === 'fonts' && <BrandFontsPanel onSettingsChanged={onSettingsChanged} />}
            {active === 'people' && <PeopleManager />}
            {active === 'structure' && <StructureManager />}
            {active === 'terms' && <TermsManager />}
            {active === 'committees' && <CommitteesManager />}
            {active === 'sittings' && <SittingsManager />}
            {active === 'resolutions' && <ResolutionsManager />}
            {active === 'news' && <NewsManager />}
            {active === 'social' && <SocialLinksManager onSettingsChanged={onSettingsChanged} />}
            {active === 'documents' && <DocumentsManager />}
            {active === 'media' && <MediaManager />}
            {active === 'reports' && <ReportsManager />}
            {active === 'events' && <EventsManager />}
            {active === 'services' && <ServicesManager />}
            {active === 'galleries' && <GalleriesManager />}
            {active === 'review' && <ReviewManager />}
            {active === 'users' && <UsersManager />}
            {active === 'audit' && <AuditViewer />}
            {active === 'translation' && isSuperAdmin && <TranslationPanel />}
            {active === 'backup' && isSuperAdmin && <BackupPanel />}
            {active === 'statistics' && <IslandStatsManager />}
          </div>
        </div>
      </div>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMobileNavOpen(false)}
            className="absolute inset-0 bg-ink-950/40"
          />
          <nav
            className="absolute inset-y-0 start-0 flex w-72 max-w-[85vw] flex-col overflow-y-auto bg-white p-4 shadow-card"
            aria-label="CMS sections"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-base font-bold text-ink-900">Content management</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-50"
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>
            {navigation}
          </nav>
        </div>
      )}
    </PermissionsContext.Provider>
  );
}


function UsersManager() {
  const { t } = useLang();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminUser | 'new' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [u, r] = await Promise.all([adminApi.users.list(), adminApi.roles.list()]);
      setUsers(u);
      setRoles(r);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.users.deleteConfirm'))) return;
    try { await adminApi.users.remove(id); await load(); } catch (err) { setError(errorMessage(err)); }
  };

  if (editing) {
    return <UserForm initial={editing === 'new' ? null : editing} roles={roles} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); void load(); }} />;
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">{loading ? t('loading.default') : t('admin.users.count', { count: users.length })}</p>
        <button onClick={() => setEditing('new')} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800">
          <Plus size={15} />{t('admin.users.add')}
        </button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {loading ? <div className="px-5 py-10 text-sm text-ink-500">{t('loading.default')}</div> : users.length === 0 ? <div className="px-5 py-10 text-sm text-ink-500">{t('admin.users.none')}</div> : (
          <ul className="divide-y divide-ink-100">
            {users.map((user) => (
              <li key={user.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-ink-900">{user.displayName || user.username}</p>
                    <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-600">{user.roleName ?? user.roleKey}</span>
                    {!user.isActive && <span className="rounded-full bg-danger-50 px-2 py-0.5 text-[10px] font-semibold text-danger-700">{t('admin.users.inactive')}</span>}
                  </div>
                  <p className="mt-1 text-xs text-ink-500" dir="ltr">{user.username}{user.email ? ` · ${user.email}` : ''}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setEditing(user)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"><Pencil size={13} />{t('admin.edit')}</button>
                  <button onClick={() => remove(user.id)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"><Trash2 size={13} />{t('admin.delete')}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function UserForm({
  initial,
  roles,
  onSaved,
  onCancel,
}: {
  initial: AdminUser | null;
  roles: AdminRole[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { t } = useLang();
  const [form, setForm] = useState({
    username: initial?.username ?? '',
    displayName: initial?.displayName ?? '',
    email: initial?.email ?? '',
    roleKey: initial?.roleKey ?? roles[0]?.key ?? '',
    isActive: initial?.isActive ?? true,
    password: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const payload: UserInput = {
      username: form.username.trim(),
      displayName: form.displayName.trim(),
      email: form.email.trim(),
      roleKey: form.roleKey,
      isActive: form.isActive,
      ...(form.password ? { password: form.password } : {}),
    };
    try {
      if (initial) await adminApi.users.update(initial.id, payload);
      else await adminApi.users.create(payload);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <h3 className="font-display text-lg font-bold text-ink-900">{initial ? t('admin.users.edit') : t('admin.users.new')}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('admin.users.field.username')}>
          <input dir="ltr" required value={form.username} onChange={(e) => update('username', e.target.value)} className={inputClass} />
        </Field>
        <Field label={t('admin.users.field.displayName')}>
          <input value={form.displayName} onChange={(e) => update('displayName', e.target.value)} className={inputClass} />
        </Field>
      </div>
      <Field label={t('admin.users.field.email')} hint={t('admin.users.field.emailHint')}>
        <input type="email" dir="ltr" value={form.email} onChange={(e) => update('email', e.target.value)} className={inputClass} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label={t('admin.users.field.role')}
          value={form.roleKey}
          onChange={(value) => update('roleKey', value)}
          options={roles.map((role) => ({ value: role.key, label: role.name }))}
        />
        <Field label={t('admin.users.field.password')} hint={initial ? t('admin.users.field.passwordHint') : undefined}>
          <input type="password" dir="ltr" autoComplete="new-password" value={form.password} onChange={(e) => update('password', e.target.value)} className={inputClass} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-ink-700">
        <input type="checkbox" checked={form.isActive} onChange={(e) => update('isActive', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
        {t('admin.users.field.isActive')}
      </label>
      {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{saving ? t('admin.saving') : t('admin.save')}</button>
        <button type="button" onClick={onCancel} className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50">{t('admin.cancel')}</button>
      </div>
    </form>
  );
}

function AuditViewer() {
  const { t } = useLang();
  const [items, setItems] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    adminApi.audit
      .list()
      .then((rows) => { if (active) setItems(rows); })
      .catch((err) => { if (active) setError(errorMessage(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refresh]);

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-base font-bold text-ink-900">{t('admin.audit.title')}</h2>
        <button onClick={() => setRefresh((n) => n + 1)} className="rounded-full bg-white px-4 py-2 text-sm font-medium text-ink-700 shadow-card ring-1 ring-ink-100 transition-all hover:shadow-card-hover">
          {t('admin.audit.refresh')}
        </button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {loading ? <div className="px-5 py-10 text-sm text-ink-500">{t('loading.default')}</div> : items.length === 0 ? <div className="px-5 py-10 text-sm text-ink-500">{t('admin.audit.empty')}</div> : (
          <ul className="divide-y divide-ink-100">
            {items.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-sm">
                <span className="font-medium text-ink-900">{entry.action}</span>
                <span className="text-xs text-ink-400">{entry.entityType}{entry.entityId ? ` · ${entry.entityId.slice(0, 8)}` : ''}</span>
                <span className="ms-auto text-xs text-ink-400">
                  {entry.username ?? '—'} · {new Date(entry.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const TERM_BODY_ORDER: GovernanceBody[] = ['council', 'wdc', 'staff'];
const ROLE_OPTIONS = ['chairperson', 'vice_chairperson', 'secretary', 'member'] as const;

function termBodyLabel(body: GovernanceBody): string {
  return body === 'wdc' ? 'WDC' : body === 'staff' ? 'Staff' : 'Council';
}

function TermsManager() {
  const { t } = useLang();
  const [items, setItems] = useState<Term[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Term | 'new' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setItems(await adminApi.terms.list()); } catch (err) { setError(errorMessage(err)); } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.terms.deleteConfirm'))) return;
    try { await adminApi.terms.remove(id); await load(); } catch (err) { setError(errorMessage(err)); }
  };

  if (editing) {
    return <TermForm initial={editing === 'new' ? null : editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); void load(); }} />;
  }

  // Terms with the same start and end date form one shared period (e.g. the
  // 2026-2031 period can contain Council Term 5 and WDC Term 3 side by side).
  const groups: { key: string; startDate: string; endDate: string | null; terms: Term[] }[] = [];
  const byPeriod = new Map<string, { key: string; startDate: string; endDate: string | null; terms: Term[] }>();
  for (const term of items) {
    const key = `${term.startDate}|${term.endDate ?? ''}`;
    let group = byPeriod.get(key);
    if (!group) {
      group = { key, startDate: term.startDate, endDate: term.endDate, terms: [] };
      byPeriod.set(key, group);
      groups.push(group);
    }
    group.terms.push(term);
  }
  groups.sort((a, b) => b.startDate.localeCompare(a.startDate) || (b.endDate ?? '').localeCompare(a.endDate ?? ''));
  for (const group of groups) {
    group.terms.sort((a, b) => TERM_BODY_ORDER.indexOf(a.body) - TERM_BODY_ORDER.indexOf(b.body));
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">{loading ? t('loading.default') : t('admin.terms.count', { count: items.length })}</p>
        <button onClick={() => setEditing('new')} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"><Plus size={15} />{t('admin.terms.add')}</button>
      </div>
      <p className="mt-2 max-w-3xl text-xs leading-relaxed text-ink-500">
        Council, WDC and Staff terms can share one period (the same start and end date) while each body keeps its own
        term number — for example Council Term 5 and WDC Term 3 can run at the same time.
      </p>
      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 space-y-4">
        {loading ? (
          <div className="rounded-2xl border border-ink-100 bg-white px-5 py-10 text-sm text-ink-500 shadow-card">{t('loading.default')}</div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-ink-100 bg-white px-5 py-10 text-sm text-ink-500 shadow-card">{t('admin.terms.none')}</div>
        ) : (
          groups.map((group) => (
            <section key={group.key} className="overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
              <header className="flex flex-wrap items-start justify-between gap-2 border-b border-ink-100 bg-sand-50/70 px-5 py-3.5">
                <div>
                  <h3 className="font-display text-sm font-bold text-ink-900">
                    {formatDate(group.startDate)} — {group.endDate ? formatDate(group.endDate) : 'No end date'}
                  </h3>
                  <p className="mt-0.5 text-xs text-ink-500">Shared term period · each body keeps its own term number</p>
                </div>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-500 ring-1 ring-ink-100">
                  {group.terms.length} {group.terms.length === 1 ? 'term' : 'bodies'}
                </span>
              </header>
              <ul className="divide-y divide-ink-100">
                {group.terms.map((term) => (
                  <li key={term.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-ink-900">{term.name}</p>
                        <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-600">{t((`gov.body.${term.body}`) as never)}</span>
                        {term.number !== null && (
                          <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-primary-700">Term {term.number}</span>
                        )}
                        {term.isCurrent && <span className="rounded-full bg-success-50 px-2 py-0.5 text-[10px] font-semibold text-success-700">{t('admin.terms.current')}</span>}
                      </div>
                      <p className="mt-1 text-xs text-ink-500">{formatDate(term.startDate)} – {term.endDate ? formatDate(term.endDate) : 'No end date'}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setEditing(term)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"><Pencil size={13} />{t('admin.edit')}</button>
                      <button onClick={() => remove(term.id)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"><Trash2 size={13} />{t('admin.delete')}</button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </section>
  );
}

function TermForm({ initial, onSaved, onCancel }: { initial: Term | null; onSaved: () => void; onCancel: () => void }) {
  const { t } = useLang();
  const [startDate, setStartDate] = useState(initial?.startDate ?? todayIso());
  const [endDate, setEndDate] = useState(initial?.endDate ?? '');
  const [number, setNumber] = useState(initial?.number != null ? String(initial.number) : '');
  const [isCurrent, setIsCurrent] = useState(initial?.isCurrent ?? false);
  const [entries, setEntries] = useState<Record<GovernanceBody, { enabled: boolean; number: string; isCurrent: boolean }>>(() => ({
    council: { enabled: initial ? initial.body === 'council' : true, number: '', isCurrent: initial ? initial.isCurrent : true },
    wdc: { enabled: initial ? initial.body === 'wdc' : false, number: '', isCurrent: initial ? initial.isCurrent : true },
    staff: { enabled: initial ? initial.body === 'staff' : false, number: '', isCurrent: initial ? initial.isCurrent : false },
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateEntry = (body: GovernanceBody, patch: Partial<{ enabled: boolean; number: string; isCurrent: boolean }>) =>
    setEntries((current) => ({ ...current, [body]: { ...current[body], ...patch } }));

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (initial) {
        const value = Number(number.trim());
        if (!number.trim() || !Number.isInteger(value) || value < 1 || value > 999) {
          throw new Error(`Enter a valid term number (1–999) for ${termBodyLabel(initial.body)}.`);
        }
        const payload: TermInput = {
          name: initial.name,
          body: initial.body,
          number: value,
          startDate,
          endDate: endDate || null,
          isCurrent,
        };
        await adminApi.terms.update(initial.id, payload);
      } else {
        const selected = (Object.keys(entries) as GovernanceBody[]).filter((body) => entries[body].enabled);
        if (selected.length === 0) throw new Error('Select at least one body term for this period.');
        const parsed: { body: GovernanceBody; number: number; isCurrent: boolean }[] = [];
        for (const body of selected) {
          const raw = entries[body].number.trim();
          const value = Number(raw);
          if (!raw || !Number.isInteger(value) || value < 1 || value > 999) {
            throw new Error(`Enter a valid term number (1–999) for ${termBodyLabel(body)}.`);
          }
          parsed.push({ body, number: value, isCurrent: entries[body].isCurrent });
        }
        await adminApi.terms.createPeriod({ startDate, endDate: endDate || null, terms: parsed });
      }
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-6 space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <h3 className="font-display text-lg font-bold text-ink-900">{initial ? t('admin.terms.edit') : 'New term period'}</h3>
      <p className="max-w-3xl text-xs leading-relaxed text-ink-500">
        {initial
          ? 'Each body has its own term number. Terms that share the same start and end date form one common period; changing the dates here updates the other bodies in the same period too.'
          : 'Enter the shared period once, then give each body its own term number. Example: Council Term 5 and WDC Term 3 can both start on 17 May 2026 for five years.'}
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('admin.terms.field.startDate')}>
          <input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} />
        </Field>
        <Field label={t('admin.terms.field.endDate')} hint="Leave empty for an open-ended period.">
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputClass} />
        </Field>
      </div>

      {initial ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('admin.terms.field.body')}>
              <input value={termBodyLabel(initial.body)} disabled className={inputClass} />
            </Field>
            <Field label="Term number" hint="Counted separately for this body.">
              <input type="number" min={1} max={999} required value={number} onChange={(e) => setNumber(e.target.value)} className={inputClass} placeholder={initial.body === 'wdc' ? 'e.g. 3' : initial.body === 'staff' ? 'e.g. 1' : 'e.g. 5'} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" checked={isCurrent} onChange={(e) => setIsCurrent(e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
            {t('admin.terms.field.current')}
          </label>
        </>
      ) : (
        <div className="space-y-3">
          {TERM_BODY_ORDER.map((body) => (
            <div key={body} className="flex flex-wrap items-center gap-3 rounded-xl border border-ink-100 bg-sand-50/60 px-4 py-3">
              <label className="flex min-w-44 items-center gap-2 text-sm font-medium text-ink-800">
                <input type="checkbox" checked={entries[body].enabled} onChange={(e) => updateEntry(body, { enabled: e.target.checked })} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
                {body === 'council' ? 'Council' : body === 'wdc' ? "Women's Development Committee (WDC)" : 'Staff'}
              </label>
              <label className="flex items-center gap-2 text-xs text-ink-600">
                Term number
                <input
                  type="number"
                  min={1}
                  max={999}
                  disabled={!entries[body].enabled}
                  value={entries[body].number}
                  onChange={(e) => updateEntry(body, { number: e.target.value })}
                  className={`${inputClass} w-24`}
                  placeholder={body === 'wdc' ? 'e.g. 3' : body === 'staff' ? 'e.g. 1' : 'e.g. 5'}
                />
              </label>
              <label className="flex items-center gap-2 text-xs text-ink-600">
                <input type="checkbox" disabled={!entries[body].enabled} checked={entries[body].isCurrent} onChange={(e) => updateEntry(body, { isCurrent: e.target.checked })} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
                {t('admin.terms.current')}
              </label>
            </div>
          ))}
          <p className="text-xs text-ink-500">Marking a term as current replaces the current flag on that body&apos;s previous term; other bodies are unaffected.</p>
        </div>
      )}

      {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{saving ? t('admin.saving') : initial ? t('admin.save') : 'Save term period'}</button>
        <button type="button" onClick={onCancel} className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50">{t('admin.cancel')}</button>
      </div>
    </form>
  );
}


function CommitteesManager() {
  const { t, pick } = useLang();
  const [items, setItems] = useState<Committee[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Committee | 'new' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [committees, personList] = await Promise.all([adminApi.committees.list(), adminApi.people.list()]);
      setItems(committees);
      setPeople(personList);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.committees.deleteConfirm'))) return;
    try { await adminApi.committees.remove(id); await load(); } catch (err) { setError(errorMessage(err)); }
  };

  if (editing) {
    return (
      <div className="mt-6 space-y-6">
        <CommitteeForm
          initial={editing === 'new' ? null : editing}
          onCancel={() => setEditing(null)}
          onSaved={(saved) => { if (editing === 'new') { setEditing(null); void load(); } else setEditing(saved); }}
        />
        {editing !== 'new' && (
          <MembersEditor
            committeeId={editing.id}
            members={editing.members}
            people={people}
            onChanged={(members) => setEditing({ ...editing, members })}
          />
        )}
      </div>
    );
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">{loading ? t('loading.default') : t('admin.committees.count', { count: items.length })}</p>
        <button onClick={() => setEditing('new')} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"><Plus size={15} />{t('admin.committees.add')}</button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {loading ? <div className="px-5 py-10 text-sm text-ink-500">{t('loading.default')}</div> : items.length === 0 ? <div className="px-5 py-10 text-sm text-ink-500">{t('admin.committees.none')}</div> : (
          <ul className="divide-y divide-ink-100">
            {items.map((committee) => (
              <li key={committee.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-ink-900">{pick(committee.nameEn, committee.nameDv)}</p>
                    {!committee.isActive && <span className="rounded-full bg-danger-50 px-2 py-0.5 text-[10px] font-semibold text-danger-700">{t('admin.committees.inactive')}</span>}
                    {committee.members.length > 0 && <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-primary-700">{committee.members.length} {t('admin.committees.membersCount')}</span>}
                  </div>
                  {(committee.descriptionEn || committee.descriptionDv) && <p className="mt-1 text-xs text-ink-500 line-clamp-2">{pick(committee.descriptionEn, committee.descriptionDv)}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setEditing(committee)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"><Pencil size={13} />{t('admin.edit')}</button>
                  <button onClick={() => remove(committee.id)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"><Trash2 size={13} />{t('admin.delete')}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function CommitteeForm({ initial, onSaved, onCancel }: { initial: Committee | null; onSaved: (committee: Committee) => void; onCancel: () => void }) {
  const { t } = useLang();
  const [form, setForm] = useState({
    nameEn: initial?.nameEn ?? '',
    nameDv: initial?.nameDv ?? '',
    descriptionEn: initial?.descriptionEn ?? '',
    descriptionDv: initial?.descriptionDv ?? '',
    establishedDate: initial?.establishedDate ?? '',
    isActive: initial?.isActive ?? true,
    sortOrder: initial?.sortOrder ?? 0,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((c) => ({ ...c, [key]: value }));

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: CommitteeInput = {
      nameEn: form.nameEn.trim(),
      nameDv: form.nameDv.trim(),
      descriptionEn: form.descriptionEn,
      descriptionDv: form.descriptionDv,
      establishedDate: form.establishedDate || null,
      isActive: form.isActive,
      sortOrder: form.sortOrder,
    };
    try {
      const saved = initial ? await adminApi.committees.update(initial.id, payload) : await adminApi.committees.create(payload);
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-ink-900">{initial ? t('admin.committees.edit') : t('admin.committees.new')}</h3>
        <button type="button" onClick={onCancel} className="text-sm font-medium text-ink-500 hover:text-ink-900">{t('admin.cancel')}</button>
      </div>
      <BilingualField label={t('admin.committees.field.name')} en={form.nameEn} dv={form.nameDv} onEnChange={(v) => update('nameEn', v)} onDvChange={(v) => update('nameDv', v)} />
      <BilingualField label={t('admin.committees.field.description')} en={form.descriptionEn} dv={form.descriptionDv} onEnChange={(v) => update('descriptionEn', v)} onDvChange={(v) => update('descriptionDv', v)} multiline rows={3} required={false} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('admin.committees.field.establishedDate')}><input type="date" value={form.establishedDate} onChange={(e) => update('establishedDate', e.target.value)} className={inputClass} /></Field>
        <Field label={t('admin.committees.field.sortOrder')}><input type="number" min={0} value={form.sortOrder} onChange={(e) => update('sortOrder', Number(e.target.value) || 0)} className={inputClass} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-ink-700">
        <input type="checkbox" checked={form.isActive} onChange={(e) => update('isActive', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
        {t('admin.committees.field.active')}
      </label>
      {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <button type="submit" disabled={saving} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{saving ? t('admin.saving') : t('admin.save')}</button>
    </form>
  );
}

function MembersEditor({ committeeId, members, people, onChanged }: { committeeId: string; members: CommitteeMember[]; people: Person[]; onChanged: (members: CommitteeMember[]) => void }) {
  const { t, pick } = useLang();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'existing' | 'external'>('existing');
  const emptyForm = {
    personId: '',
    role: 'member' as CommitteeRole,
    startDate: todayIso(),
    endDate: '',
    externalNameEn: '',
    externalNameDv: '',
    externalTitleEn: '',
    externalTitleDv: '',
    externalOrganisationEn: '',
    externalOrganisationDv: '',
  };
  const [form, setForm] = useState(emptyForm);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((c) => ({ ...c, [key]: value }));

  const add = async () => {
    if (mode === 'existing' && !form.personId) {
      setError(t('admin.committees.members.personRequired'));
      return;
    }
    if (mode === 'external' && (!form.externalNameEn.trim() || !form.externalNameDv.trim())) {
      setError(t('admin.committees.members.externalNameRequired'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const base = {
        committeeId,
        role: form.role,
        startDate: form.startDate,
        endDate: form.endDate || null,
        sortOrder: members.length,
      };
      if (mode === 'external') {
        const created = await adminApi.committeeMembers.create({
          ...base,
          personId: null,
          externalNameEn: form.externalNameEn.trim(),
          externalNameDv: form.externalNameDv.trim(),
          externalTitleEn: form.externalTitleEn.trim(),
          externalTitleDv: form.externalTitleDv.trim(),
          externalOrganisationEn: form.externalOrganisationEn.trim(),
          externalOrganisationDv: form.externalOrganisationDv.trim(),
        });
        onChanged([
          ...members,
          {
            id: created.id,
            personId: null,
            personNameEn: form.externalNameEn.trim(),
            personNameDv: form.externalNameDv.trim(),
            personTitleEn: form.externalTitleEn.trim(),
            personTitleDv: form.externalTitleDv.trim(),
            organisationEn: form.externalOrganisationEn.trim(),
            organisationDv: form.externalOrganisationDv.trim(),
            isExternal: true,
            role: form.role,
            startDate: form.startDate,
            endDate: form.endDate || null,
            sortOrder: members.length,
          },
        ]);
      } else {
        const created = await adminApi.committeeMembers.create({ ...base, personId: form.personId });
        const person = people.find((p) => p.id === form.personId);
        onChanged([
          ...members,
          {
            id: created.id,
            personId: form.personId,
            personNameEn: person?.nameEn ?? '',
            personNameDv: person?.nameDv ?? '',
            personTitleEn: person?.titleEn ?? '',
            personTitleDv: person?.titleDv ?? '',
            organisationEn: '',
            organisationDv: '',
            isExternal: false,
            role: form.role,
            startDate: form.startDate,
            endDate: form.endDate || null,
            sortOrder: members.length,
          },
        ]);
      }
      setForm({ ...emptyForm, role: form.role, startDate: todayIso() });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.committees.members.removeConfirm'))) return;
    setBusy(true);
    setError(null);
    try {
      await adminApi.committeeMembers.remove(id);
      onChanged(members.filter((m) => m.id !== id));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <h3 className="font-display text-base font-bold text-ink-900">{t('admin.committees.members')}</h3>
      <div className="mt-3 inline-flex flex-wrap gap-1 rounded-2xl bg-ink-100 p-1">
        <button
          type="button"
          onClick={() => {
            setMode('existing');
            setError(null);
          }}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${mode === 'existing' ? 'bg-white text-primary-800 shadow-card' : 'text-ink-600 hover:text-ink-900'}`}
        >
          {t('admin.committees.members.mode.existing')}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('external');
            setError(null);
          }}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${mode === 'external' ? 'bg-white text-primary-800 shadow-card' : 'text-ink-600 hover:text-ink-900'}`}
        >
          {t('admin.committees.members.mode.external')}
        </button>
      </div>

      {mode === 'external' ? (
        <div className="mt-4 space-y-3 rounded-xl border border-ink-100 bg-sand-50/70 p-4">
          <p className="text-xs leading-relaxed text-ink-500">{t('admin.committees.members.externalNotice')}</p>
          <BilingualField
            label={t('admin.committees.members.field.externalName')}
            en={form.externalNameEn}
            dv={form.externalNameDv}
            onEnChange={(v) => update('externalNameEn', v)}
            onDvChange={(v) => update('externalNameDv', v)}
          />
          <BilingualField
            label={t('admin.committees.members.field.externalTitle')}
            en={form.externalTitleEn}
            dv={form.externalTitleDv}
            onEnChange={(v) => update('externalTitleEn', v)}
            onDvChange={(v) => update('externalTitleDv', v)}
            required={false}
          />
          <BilingualField
            label={t('admin.committees.members.field.externalOrganisation')}
            en={form.externalOrganisationEn}
            dv={form.externalOrganisationDv}
            onEnChange={(v) => update('externalOrganisationEn', v)}
            onDvChange={(v) => update('externalOrganisationDv', v)}
            required={false}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <SelectField label={t('admin.committees.members.field.role')} value={form.role} onChange={(v) => update('role', v as CommitteeRole)} options={ROLE_OPTIONS.map((r) => ({ value: r, label: t((`gov.role.${r}`) as never) }))} />
            <Field label={t('admin.committees.members.field.startDate')}><input type="date" value={form.startDate} onChange={(e) => update('startDate', e.target.value)} className={inputClass} /></Field>
            <Field label={t('admin.committees.members.field.endDate')}><input type="date" value={form.endDate} onChange={(e) => update('endDate', e.target.value)} className={inputClass} /></Field>
          </div>
        </div>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <SelectField label={t('admin.committees.members.field.person')} value={form.personId} onChange={(v) => update('personId', v)} options={[{ value: '', label: '—' }, ...people.map((p) => ({ value: p.id, label: pick(p.nameEn, p.nameDv) }))]} />
          <SelectField label={t('admin.committees.members.field.role')} value={form.role} onChange={(v) => update('role', v as CommitteeRole)} options={ROLE_OPTIONS.map((r) => ({ value: r, label: t((`gov.role.${r}`) as never) }))} />
          <Field label={t('admin.committees.members.field.startDate')}><input type="date" value={form.startDate} onChange={(e) => update('startDate', e.target.value)} className={inputClass} /></Field>
        </div>
      )}
      <button type="button" onClick={add} disabled={busy} className="mt-3 rounded-full bg-primary-700 px-5 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{t('admin.committees.members.add')}</button>
      {error && <p className="mt-2 rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 space-y-2">
        {members.length === 0 ? <p className="text-sm text-ink-400">{t('admin.committees.members.none')}</p> : members.map((m) => {
          const title = pick(m.personTitleEn, m.personTitleDv);
          const org = pick(m.organisationEn, m.organisationDv);
          const detail = [title, org].filter(Boolean).join(' · ');
          return (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-100 bg-sand-50 px-3 py-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-ink-900">{pick(m.personNameEn, m.personNameDv)}</p>
                  {m.isExternal && <span className="rounded-full bg-accent-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-700">{t('admin.committees.members.externalBadge')}</span>}
                </div>
                <p className="text-xs text-ink-500">
                  {t((`gov.role.${m.role}`) as never)}
                  {detail ? ` · ${detail}` : ''}
                </p>
              </div>
              <button type="button" onClick={() => remove(m.id)} disabled={busy} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50 disabled:opacity-60">{t('admin.committees.members.remove')}</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SittingsManager() {
  const { t, pick } = useLang();
  const [items, setItems] = useState<Sitting[]>([]);
  const [people, setPeople] = useState<PersonOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Sitting | 'new' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sittings, peopleList] = await Promise.all([adminApi.sittings.list(), adminApi.sittingPeople()]);
      setItems(sittings);
      setPeople(peopleList);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.sittings.deleteConfirm'))) return;
    try { await adminApi.sittings.remove(id); await load(); } catch (err) { setError(errorMessage(err)); }
  };

  if (editing) {
    return (
      <div className="mt-6 space-y-6">
        <SittingForm
          initial={editing === 'new' ? null : editing}
          people={people}
          onCancel={() => setEditing(null)}
          onSaved={(saved) => { if (editing === 'new') { setEditing(null); void load(); } else setEditing(saved); }}
        />
        {editing !== 'new' && (
          <>
            <AgendaEditor sittingId={editing.id} items={editing.agendaItems} people={people} onChanged={(agendaItems) => setEditing({ ...editing, agendaItems })} />
            <SittingFiles sitting={editing} onChanged={setEditing} />
            <AttendanceEditor sittingId={editing.id} attendance={editing.attendance} people={people} onChanged={(attendance) => setEditing({ ...editing, attendance })} />
          </>
        )}
      </div>
    );
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">{loading ? t('loading.default') : t('admin.sittings.count', { count: items.length })}</p>
        <button onClick={() => setEditing('new')} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"><Plus size={15} />{t('admin.sittings.add')}</button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {loading ? <div className="px-5 py-10 text-sm text-ink-500">{t('loading.default')}</div> : items.length === 0 ? <div className="px-5 py-10 text-sm text-ink-500">{t('admin.sittings.none')}</div> : (
          <ul className="divide-y divide-ink-100">
            {items.map((sitting) => (
              <li key={sitting.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-ink-900">{pick(sitting.titleEn, sitting.titleDv)}</p>
                    <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-600">{t((`gov.sittingStatus.${sitting.status}`) as never)}</span>
                  </div>
                  <p className="mt-1 text-xs text-ink-500">{sitting.reference} · {formatDate(sitting.date)} · {t((`gov.body.${sitting.body}`) as never)}</p>
                </div>
                <WorkflowActions type="sittings" id={sitting.id} isPublished={sitting.isPublic} body={sitting.body}>
                  <button onClick={() => setEditing(sitting)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"><Pencil size={13} />{t('admin.edit')}</button>
                  <button onClick={() => remove(sitting.id)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"><Trash2 size={13} />{t('admin.delete')}</button>
                </WorkflowActions>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function SittingForm({ initial, people, onSaved, onCancel }: { initial: Sitting | null; people: PersonOption[]; onSaved: (sitting: Sitting) => void; onCancel: () => void }) {
  const { t, pick } = useLang();
  const [form, setForm] = useState({
    reference: initial?.reference ?? '',
    body: (initial?.body ?? 'council') as SittingBody,
    type: (initial?.type ?? 'regular') as SittingType,
    status: (initial?.status ?? 'draft') as SittingStatus,
    isPublic: initial?.isPublic ?? false,
    date: initial?.date ?? todayIso(),
    startTime: initial?.startTime ?? '',
    endTime: initial?.endTime ?? '',
    venue: initial?.venue ?? '',
    presidingPersonId: initial?.presidingPersonId ?? '',
    titleEn: initial?.titleEn ?? '',
    titleDv: initial?.titleDv ?? '',
    descriptionEn: initial?.descriptionEn ?? '',
    descriptionDv: initial?.descriptionDv ?? '',
    minutesEn: initial?.minutesEn ?? '',
    minutesDv: initial?.minutesDv ?? '',
  });
  const canPublish = useCanPublish(form.body);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((c) => ({ ...c, [key]: value }));

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: SittingInput = {
      reference: form.reference.trim(),
      body: form.body,
      type: form.type,
      status: form.status,
      isPublic: form.isPublic,
      date: form.date,
      startTime: form.startTime,
      endTime: form.endTime,
      venue: form.venue.trim(),
      presidingPersonId: form.presidingPersonId || null,
      titleEn: form.titleEn.trim(),
      titleDv: form.titleDv.trim(),
      descriptionEn: form.descriptionEn,
      descriptionDv: form.descriptionDv,
      minutesEn: form.minutesEn,
      minutesDv: form.minutesDv,
    };
    try {
      const saved = initial ? await adminApi.sittings.update(initial.id, payload) : await adminApi.sittings.create(payload);
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-ink-900">{initial ? t('admin.sittings.edit') : t('admin.sittings.new')}</h3>
        <button type="button" onClick={onCancel} className="text-sm font-medium text-ink-500 hover:text-ink-900">{t('admin.cancel')}</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t('admin.sittings.field.reference')}><input required dir="ltr" value={form.reference} onChange={(e) => update('reference', e.target.value)} className={inputClass} /></Field>
        <SelectField label={t('admin.sittings.field.body')} value={form.body} onChange={(v) => update('body', v as SittingBody)} options={[{ value: 'council', label: t('gov.body.council') }, { value: 'wdc', label: t('gov.body.wdc') }]} />
        <SelectField label={t('admin.sittings.field.type')} value={form.type} onChange={(v) => update('type', v as SittingType)} options={(['regular', 'special', 'emergency'] as const).map((v) => ({ value: v, label: t((`gov.sittingType.${v}`) as never) }))} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField label={t('admin.sittings.field.status')} value={form.status} onChange={(v) => update('status', v as SittingStatus)} options={(['draft', 'scheduled', 'in_progress', 'completed', 'postponed', 'adjourned', 'cancelled', 'archived'] as const).map((v) => ({ value: v, label: t((`gov.sittingStatus.${v}`) as never) }))} />
        <Field label={t('admin.sittings.field.date')}><input type="date" required value={form.date} onChange={(e) => update('date', e.target.value)} className={inputClass} /></Field>
        <SelectField label={t('admin.sittings.field.presiding')} value={form.presidingPersonId} onChange={(v) => update('presidingPersonId', v)} options={[{ value: '', label: '—' }, ...people.map((p) => ({ value: p.id, label: pick(p.nameEn, p.nameDv) }))]} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t('admin.sittings.field.startTime')}><input type="time" value={form.startTime} onChange={(e) => update('startTime', e.target.value)} className={inputClass} /></Field>
        <Field label={t('admin.sittings.field.endTime')}><input type="time" value={form.endTime} onChange={(e) => update('endTime', e.target.value)} className={inputClass} /></Field>
        <Field label={t('admin.sittings.field.venue')}><input value={form.venue} onChange={(e) => update('venue', e.target.value)} className={inputClass} /></Field>
      </div>
      <BilingualField label={t('admin.sittings.field.title')} en={form.titleEn} dv={form.titleDv} onEnChange={(v) => update('titleEn', v)} onDvChange={(v) => update('titleDv', v)} />
      <BilingualField label={t('admin.sittings.field.description')} en={form.descriptionEn} dv={form.descriptionDv} onEnChange={(v) => update('descriptionEn', v)} onDvChange={(v) => update('descriptionDv', v)} multiline rows={3} required={false} />
      <BilingualField label={t('admin.sittings.field.minutes')} en={form.minutesEn} dv={form.minutesDv} onEnChange={(v) => update('minutesEn', v)} onDvChange={(v) => update('minutesDv', v)} multiline rows={6} required={false} />
      {canPublish && (
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input type="checkbox" checked={form.isPublic} onChange={(e) => update('isPublic', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
          {t('admin.sittings.field.isPublic')}
        </label>
      )}
      {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <button type="submit" disabled={saving} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{saving ? t('admin.saving') : t('admin.save')}</button>
    </form>
  );
}

function AgendaEditor({ sittingId, items, people, onChanged }: { sittingId: string; items: SittingAgendaItem[]; people: PersonOption[]; onChanged: (items: SittingAgendaItem[]) => void }) {
  const { t, pick } = useLang();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ reference: '', titleEn: '', titleDv: '', descriptionEn: '', descriptionDv: '', responsiblePersonId: '', outcomeEn: '', outcomeDv: '', notes: '', isPublic: true });

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((c) => ({ ...c, [key]: value }));

  const add = async () => {
    if (!form.titleEn.trim() && !form.titleDv.trim()) {
      setError(t('admin.sittings.agenda.titleRequired'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await adminApi.agendaItems.create({
        sittingId,
        sortOrder: items.length,
        reference: form.reference.trim(),
        titleEn: form.titleEn.trim(),
        titleDv: form.titleDv.trim(),
        descriptionEn: form.descriptionEn,
        descriptionDv: form.descriptionDv,
        responsiblePersonId: form.responsiblePersonId || null,
        outcomeEn: form.outcomeEn,
        outcomeDv: form.outcomeDv,
        notes: form.notes,
        isPublic: form.isPublic,
      });
      onChanged([...items, created]);
      setForm({ reference: '', titleEn: '', titleDv: '', descriptionEn: '', descriptionDv: '', responsiblePersonId: '', outcomeEn: '', outcomeDv: '', notes: '', isPublic: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.sittings.agenda.removeConfirm'))) return;
    setBusy(true);
    setError(null);
    try {
      await adminApi.agendaItems.remove(id);
      onChanged(items.filter((a) => a.id !== id));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <h3 className="font-display text-base font-bold text-ink-900">{t('admin.sittings.agenda')}</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label={t('admin.sittings.agenda.field.title')}><TranslatableInput language="en" value={form.titleEn} onChange={(v) => update('titleEn', v)} onTranslated={(v) => update('titleDv', v)} /></Field>
        <Field label={t('admin.sittings.agenda.field.title')}><TranslatableInput language="dv" value={form.titleDv} onChange={(v) => update('titleDv', v)} onTranslated={(v) => update('titleEn', v)} /></Field>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Field label={t('admin.sittings.agenda.field.reference')}><input dir="ltr" value={form.reference} onChange={(e) => update('reference', e.target.value)} className={inputClass} /></Field>
        <SelectField label={t('admin.sittings.agenda.field.responsible')} value={form.responsiblePersonId} onChange={(v) => update('responsiblePersonId', v)} options={[{ value: '', label: '—' }, ...people.map((p) => ({ value: p.id, label: pick(p.nameEn, p.nameDv) }))]} />
        <Field label={t('admin.sittings.agenda.field.outcome')}><input value={form.outcomeEn} onChange={(e) => update('outcomeEn', e.target.value)} className={inputClass} /></Field>
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm text-ink-700">
        <input type="checkbox" checked={form.isPublic} onChange={(e) => update('isPublic', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
        {t('admin.sittings.agenda.field.isPublic')}
      </label>
      <button type="button" onClick={add} disabled={busy} className="mt-3 rounded-full bg-primary-700 px-5 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{t('admin.sittings.agenda.add')}</button>
      {error && <p className="mt-2 rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 space-y-2">
        {items.length === 0 ? <p className="text-sm text-ink-400">{t('admin.sittings.agenda.none')}</p> : items.map((item, index) => (
          <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-100 bg-sand-50 px-3 py-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink-900">{index + 1}. {pick(item.titleEn, item.titleDv)}</p>
              {(item.reference || item.outcomeEn || item.outcomeDv) && <p className="text-xs text-ink-500">{item.reference}{item.outcomeEn || item.outcomeDv ? ` · ${pick(item.outcomeEn, item.outcomeDv)}` : ''}</p>}
            </div>
            <button type="button" onClick={() => remove(item.id)} disabled={busy} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50 disabled:opacity-60">{t('admin.sittings.agenda.remove')}</button>
          </div>
        ))}
      </div>
    </div>
  );
}

function AttendanceEditor({ sittingId, attendance, people, onChanged }: { sittingId: string; attendance: SittingAttendance[]; people: PersonOption[]; onChanged: (attendance: SittingAttendance[]) => void }) {
  const { t, pick } = useLang();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ personId: '', status: 'present' as AttendanceStatus, remarks: '' });

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((c) => ({ ...c, [key]: value }));

  const add = async () => {
    if (!form.personId) {
      setError(t('admin.committees.members.personRequired'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await adminApi.attendance.create({ sittingId, personId: form.personId, status: form.status, remarks: form.remarks.trim() });
      onChanged([...attendance, created]);
      setForm({ personId: '', status: 'present', remarks: '' });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (id: string, status: AttendanceStatus) => {
    setBusy(true);
    setError(null);
    try {
      const updated = await adminApi.attendance.update(id, status);
      onChanged(attendance.map((a) => (a.id === id ? updated : a)));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.people.appointments.removeConfirm'))) return;
    setBusy(true);
    setError(null);
    try {
      await adminApi.attendance.remove(id);
      onChanged(attendance.filter((a) => a.id !== id));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const availablePeople = people.filter((p) => !attendance.some((a) => a.personId === p.id));

  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <h3 className="font-display text-base font-bold text-ink-900">{t('admin.sittings.attendance')}</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <SelectField label={t('admin.sittings.attendance.field.person')} value={form.personId} onChange={(v) => update('personId', v)} options={[{ value: '', label: '—' }, ...availablePeople.map((p) => ({ value: p.id, label: pick(p.nameEn, p.nameDv) }))]} />
        <SelectField label={t('admin.sittings.attendance.field.status')} value={form.status} onChange={(v) => update('status', v as AttendanceStatus)} options={(['present', 'absent', 'on_leave', 'excused'] as const).map((s) => ({ value: s, label: t((`gov.attendance.${s}`) as never) }))} />
        <Field label={t('admin.sittings.attendance.field.remarks')}><input value={form.remarks} onChange={(e) => update('remarks', e.target.value)} className={inputClass} /></Field>
      </div>
      <button type="button" onClick={add} disabled={busy} className="mt-3 rounded-full bg-primary-700 px-5 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{t('admin.sittings.attendance.add')}</button>
      {error && <p className="mt-2 rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 space-y-2">
        {attendance.length === 0 ? <p className="text-sm text-ink-400">{t('admin.sittings.attendance.none')}</p> : attendance.map((a) => (
          <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-100 bg-sand-50 px-3 py-2">
            <span className="text-sm font-medium text-ink-900">{pick(a.personNameEn, a.personNameDv)}</span>
            <div className="flex items-center gap-2">
              <select value={a.status} onChange={(e) => setStatus(a.id, e.target.value as AttendanceStatus)} className="rounded-lg border border-ink-200 bg-white px-2 py-1 text-xs text-ink-700">
                {(['present', 'absent', 'on_leave', 'excused'] as const).map((s) => <option key={s} value={s}>{t((`gov.attendance.${s}`) as never)}</option>)}
              </select>
              <button type="button" onClick={() => remove(a.id)} disabled={busy} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50 disabled:opacity-60">{t('admin.sittings.attendance.remove')}</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ResolutionsManager() {
  const { t, pick } = useLang();
  const [items, setItems] = useState<Resolution[]>([]);
  const [sittings, setSittings] = useState<Sitting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Resolution | 'new' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [resolutions, sittingList] = await Promise.all([adminApi.resolutions.list(), adminApi.sittings.list()]);
      setItems(resolutions);
      setSittings(sittingList);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.resolutions.deleteConfirm'))) return;
    try { await adminApi.resolutions.remove(id); await load(); } catch (err) { setError(errorMessage(err)); }
  };

  if (editing) {
    return (
      <div className="mt-6 space-y-6">
        <ResolutionForm
          initial={editing === 'new' ? null : editing}
          sittings={sittings}
          onCancel={() => setEditing(null)}
          onSaved={(saved) => { if (editing === 'new') { setEditing(null); void load(); } else setEditing(saved); }}
        />
        {editing !== 'new' && <UpdatesEditor resolutionId={editing.id} updates={editing.updates} onChanged={(updates) => setEditing({ ...editing, updates })} />}
      </div>
    );
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">{loading ? t('loading.default') : t('admin.resolutions.count', { count: items.length })}</p>
        <button onClick={() => setEditing('new')} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"><Plus size={15} />{t('admin.resolutions.add')}</button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {loading ? <div className="px-5 py-10 text-sm text-ink-500">{t('loading.default')}</div> : items.length === 0 ? <div className="px-5 py-10 text-sm text-ink-500">{t('admin.resolutions.none')}</div> : (
          <ul className="divide-y divide-ink-100">
            {items.map((resolution) => (
              <li key={resolution.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-ink-900">{pick(resolution.titleEn, resolution.titleDv)}</p>
                    <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-600">{t((`gov.resolutionStatus.${resolution.status}`) as never)}</span>
                  </div>
                  <p className="mt-1 text-xs text-ink-500">{resolution.reference} · {formatDate(resolution.decisionDate)}</p>
                </div>
                <WorkflowActions type="resolutions" id={resolution.id} isPublished={resolution.isPublic} body={sittings.find((s) => s.id === resolution.sittingId)?.body ?? 'council'}>
                  <button onClick={() => setEditing(resolution)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"><Pencil size={13} />{t('admin.edit')}</button>
                  <button onClick={() => remove(resolution.id)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"><Trash2 size={13} />{t('admin.delete')}</button>
                </WorkflowActions>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function ResolutionForm({ initial, sittings, onSaved, onCancel }: { initial: Resolution | null; sittings: Sitting[]; onSaved: (resolution: Resolution) => void; onCancel: () => void }) {
  const { t, pick } = useLang();
  const [form, setForm] = useState({
    reference: initial?.reference ?? '',
    titleEn: initial?.titleEn ?? '',
    titleDv: initial?.titleDv ?? '',
    descriptionEn: initial?.descriptionEn ?? '',
    descriptionDv: initial?.descriptionDv ?? '',
    sittingId: initial?.sittingId ?? '',
    decisionDate: initial?.decisionDate ?? todayIso(),
    status: (initial?.status ?? 'draft') as ResolutionStatus,
    responsibleEn: initial?.responsibleEn ?? '',
    responsibleDv: initial?.responsibleDv ?? '',
    isPublic: initial?.isPublic ?? false,
  });
  const canPublish = useCanPublish(sittings.find((s) => s.id === form.sittingId)?.body ?? 'council');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((c) => ({ ...c, [key]: value }));

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: ResolutionInput = {
      reference: form.reference.trim(),
      titleEn: form.titleEn.trim(),
      titleDv: form.titleDv.trim(),
      descriptionEn: form.descriptionEn,
      descriptionDv: form.descriptionDv,
      sittingId: form.sittingId || null,
      agendaItemId: null,
      decisionDate: form.decisionDate,
      status: form.status,
      responsibleEn: form.responsibleEn.trim(),
      responsibleDv: form.responsibleDv.trim(),
      isPublic: form.isPublic,
    };
    try {
      const saved = initial ? await adminApi.resolutions.update(initial.id, payload) : await adminApi.resolutions.create(payload);
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-ink-900">{initial ? t('admin.resolutions.edit') : t('admin.resolutions.new')}</h3>
        <button type="button" onClick={onCancel} className="text-sm font-medium text-ink-500 hover:text-ink-900">{t('admin.cancel')}</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t('admin.resolutions.field.reference')}><input required dir="ltr" value={form.reference} onChange={(e) => update('reference', e.target.value)} className={inputClass} /></Field>
        <Field label={t('admin.resolutions.field.decisionDate')}><input type="date" required value={form.decisionDate} onChange={(e) => update('decisionDate', e.target.value)} className={inputClass} /></Field>
        <SelectField label={t('admin.resolutions.field.status')} value={form.status} onChange={(v) => update('status', v as ResolutionStatus)} options={(['draft', 'approved', 'implemented', 'deferred', 'cancelled'] as const).map((s) => ({ value: s, label: t((`gov.resolutionStatus.${s}`) as never) }))} />
      </div>
      <BilingualField label={t('admin.resolutions.field.title')} en={form.titleEn} dv={form.titleDv} onEnChange={(v) => update('titleEn', v)} onDvChange={(v) => update('titleDv', v)} />
      <BilingualField label={t('admin.resolutions.field.description')} en={form.descriptionEn} dv={form.descriptionDv} onEnChange={(v) => update('descriptionEn', v)} onDvChange={(v) => update('descriptionDv', v)} multiline rows={4} required={false} />
      <SelectField label={t('admin.resolutions.field.sitting')} value={form.sittingId} onChange={(v) => update('sittingId', v)} options={[{ value: '', label: '—' }, ...sittings.map((s) => ({ value: s.id, label: `${s.reference} · ${pick(s.titleEn, s.titleDv)}` }))]} />
      <BilingualField label={t('admin.resolutions.field.responsible')} en={form.responsibleEn} dv={form.responsibleDv} onEnChange={(v) => update('responsibleEn', v)} onDvChange={(v) => update('responsibleDv', v)} required={false} />
      {canPublish && (
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input type="checkbox" checked={form.isPublic} onChange={(e) => update('isPublic', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
          {t('admin.resolutions.field.isPublic')}
        </label>
      )}
      {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <button type="submit" disabled={saving} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{saving ? t('admin.saving') : t('admin.save')}</button>
    </form>
  );
}

function UpdatesEditor({ resolutionId, updates, onChanged }: { resolutionId: string; updates: ResolutionUpdate[]; onChanged: (updates: ResolutionUpdate[]) => void }) {
  const { t, pick } = useLang();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ noteEn: '', noteDv: '', date: todayIso() });

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((c) => ({ ...c, [key]: value }));

  const add = async () => {
    if (!form.noteEn.trim() && !form.noteDv.trim()) {
      setError(t('admin.resolutions.updates.noteRequired'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await adminApi.resolutionUpdates.create({ resolutionId, noteEn: form.noteEn.trim(), noteDv: form.noteDv.trim(), date: form.date });
      onChanged([created, ...updates]);
      setForm({ noteEn: '', noteDv: '', date: todayIso() });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.resolutions.updates.remove'))) return;
    setBusy(true);
    setError(null);
    try {
      await adminApi.resolutionUpdates.remove(id);
      onChanged(updates.filter((u) => u.id !== id));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <h3 className="font-display text-base font-bold text-ink-900">{t('admin.resolutions.updates')}</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Field label={t('admin.resolutions.updates.field.note')}><TranslatableInput language="en" value={form.noteEn} onChange={(v) => update('noteEn', v)} onTranslated={(v) => update('noteDv', v)} /></Field>
        <Field label={t('admin.resolutions.updates.field.note')}><TranslatableInput language="dv" value={form.noteDv} onChange={(v) => update('noteDv', v)} onTranslated={(v) => update('noteEn', v)} /></Field>
        <Field label={t('admin.resolutions.updates.field.date')}><input type="date" value={form.date} onChange={(e) => update('date', e.target.value)} className={inputClass} /></Field>
      </div>
      <button type="button" onClick={add} disabled={busy} className="mt-3 rounded-full bg-primary-700 px-5 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{t('admin.resolutions.updates.add')}</button>
      {error && <p className="mt-2 rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 space-y-2">
        {updates.length === 0 ? <p className="text-sm text-ink-400">{t('admin.resolutions.updates.none')}</p> : updates.map((u) => (
          <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-100 bg-sand-50 px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-ink-900">{pick(u.noteEn, u.noteDv)}</p>
              <p className="text-xs text-ink-400">{formatDate(u.date)}</p>
            </div>
            <button type="button" onClick={() => remove(u.id)} disabled={busy} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50 disabled:opacity-60">{t('admin.resolutions.updates.remove')}</button>
          </div>
        ))}
      </div>
    </div>
  );
}

function NewsManager() {
  const { t, pick } = useLang();
  const [items, setItems] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<NewsArticle | 'new' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setItems(await adminApi.news.list()); } catch (err) { setError(errorMessage(err)); } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.news.deleteConfirm'))) return;
    try { await adminApi.news.remove(id); await load(); } catch (err) { setError(errorMessage(err)); }
  };

  if (editing) {
    return <NewsForm initial={editing === 'new' ? null : editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); void load(); }} />;
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">{loading ? t('loading.default') : t('admin.news.count', { count: items.length })}</p>
        <button onClick={() => setEditing('new')} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"><Plus size={15} />{t('admin.news.add')}</button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {loading ? <div className="px-5 py-10 text-sm text-ink-500">{t('loading.default')}</div> : items.length === 0 ? <div className="px-5 py-10 text-sm text-ink-500">{t('admin.news.none')}</div> : (
          <ul className="divide-y divide-ink-100">
            {items.map((article) => (
              <li key={article.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-ink-900">{pick(article.titleEn, article.titleDv)}</p>
                    {article.featured && <span className="rounded-full bg-accent-50 px-2 py-0.5 text-[10px] font-semibold text-accent-700">{t('news.featured')}</span>}
                  </div>
                  <p className="mt-1 text-xs text-ink-500">{t((`news.category.${article.category}`) as never)} · {formatDate(article.publishedDate)}</p>
                </div>
                <WorkflowActions type="news" id={article.id} isPublished={article.isPublished}>
                  <button onClick={() => setEditing(article)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"><Pencil size={13} />{t('admin.edit')}</button>
                  <button onClick={() => remove(article.id)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"><Trash2 size={13} />{t('admin.delete')}</button>
                </WorkflowActions>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function NewsForm({ initial, onSaved, onCancel }: { initial: NewsArticle | null; onSaved: () => void; onCancel: () => void }) {
  const canPublish = useCanPublish();
  const { t } = useLang();
  const [form, setForm] = useState({
    titleEn: initial?.titleEn ?? '',
    titleDv: initial?.titleDv ?? '',
    summaryEn: initial?.summaryEn ?? '',
    summaryDv: initial?.summaryDv ?? '',
    bodyEn: initial?.bodyEn ?? '',
    bodyDv: initial?.bodyDv ?? '',
    category: (initial?.category ?? 'general') as NewsCategory,
    publishedDate: initial?.publishedDate ?? todayIso(),
    isPublished: initial?.isPublished ?? false,
    featured: initial?.featured ?? false,
    author: initial?.author ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((c) => ({ ...c, [key]: value }));

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: NewsArticleInput = {
      titleEn: form.titleEn.trim(),
      titleDv: form.titleDv.trim(),
      summaryEn: form.summaryEn.trim(),
      summaryDv: form.summaryDv.trim(),
      bodyEn: form.bodyEn,
      bodyDv: form.bodyDv,
      category: form.category,
      publishedDate: form.publishedDate,
      isPublished: form.isPublished,
      featured: form.featured,
      author: form.author.trim(),
    };
    try {
      if (initial) await adminApi.news.update(initial.id, payload);
      else await adminApi.news.create(payload);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-6 space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-ink-900">{initial ? t('admin.news.edit') : t('admin.news.new')}</h3>
        <button type="button" onClick={onCancel} className="text-sm font-medium text-ink-500 hover:text-ink-900">{t('admin.cancel')}</button>
      </div>
      <BilingualField label={t('admin.news.field.title')} en={form.titleEn} dv={form.titleDv} onEnChange={(v) => update('titleEn', v)} onDvChange={(v) => update('titleDv', v)} />
      <BilingualField label={t('admin.news.field.summary')} en={form.summaryEn} dv={form.summaryDv} onEnChange={(v) => update('summaryEn', v)} onDvChange={(v) => update('summaryDv', v)} multiline rows={3} required={false} />
      <BilingualField label={t('admin.news.field.body')} en={form.bodyEn} dv={form.bodyDv} onEnChange={(v) => update('bodyEn', v)} onDvChange={(v) => update('bodyDv', v)} multiline rows={8} required={false} />
      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField label={t('admin.news.field.category')} value={form.category} onChange={(v) => update('category', v as NewsCategory)} options={(['general', 'council', 'development', 'community', 'event', 'visit'] as const).map((c) => ({ value: c, label: t((`news.category.${c}`) as never) }))} />
        <Field label={t('admin.news.field.publishedDate')}><input type="date" required value={form.publishedDate} onChange={(e) => update('publishedDate', e.target.value)} className={inputClass} /></Field>
        <Field label={t('admin.news.field.author')}><input value={form.author} onChange={(e) => update('author', e.target.value)} className={inputClass} /></Field>
      </div>
      <div className="flex flex-wrap gap-6">
        {canPublish && (
          <label className="flex items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" checked={form.isPublished} onChange={(e) => update('isPublished', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
            {t('admin.news.field.isPublished')}
          </label>
        )}
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input type="checkbox" checked={form.featured} onChange={(e) => update('featured', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
          {t('admin.news.field.featured')}
        </label>
      </div>
      {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{saving ? t('admin.saving') : t('admin.save')}</button>
        <button type="button" onClick={onCancel} className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50">{t('admin.cancel')}</button>
      </div>
    </form>
  );
}

function SocialLinksManager({ onSettingsChanged }: { onSettingsChanged: (settings: SiteSettings) => void }) {
  const { t } = useLang();
  const [items, setItems] = useState<SocialLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ platform: 'facebook' as SocialPlatform, url: '', isEnabled: true, sortOrder: 0 });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setItems(await adminApi.socialLinks.list()); } catch (err) { setError(errorMessage(err)); } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((c) => ({ ...c, [key]: value }));

  const add = async () => {
    if (!form.url.trim()) { setError(t('admin.social.urlRequired')); return; }
    setError(null);
    try {
      const settings = await adminApi.socialLinks.create({ platform: form.platform, url: form.url.trim(), isEnabled: form.isEnabled, sortOrder: form.sortOrder });
      setItems(settings.socialLinks);
      onSettingsChanged(settings);
      setForm({ platform: 'facebook', url: '', isEnabled: true, sortOrder: 0 });
    } catch (err) { setError(errorMessage(err)); }
  };

  const toggle = async (link: SocialLink) => {
    try {
      const settings = await adminApi.socialLinks.update(link.id, { platform: link.platform, url: link.url, isEnabled: !link.isEnabled, sortOrder: link.sortOrder });
      setItems(settings.socialLinks);
      onSettingsChanged(settings);
    } catch (err) { setError(errorMessage(err)); }
  };

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.social.removeConfirm'))) return;
    try {
      const settings = await adminApi.socialLinks.remove(id);
      setItems(settings.socialLinks);
      onSettingsChanged(settings);
    } catch (err) { setError(errorMessage(err)); }
  };

  return (
    <section className="mt-6">
      <h2 className="font-display text-base font-bold text-ink-900">{t('admin.social.title')}</h2>
      <p className="mt-1 text-sm text-ink-500">{t('admin.social.subtitle')}</p>
      <div className="mt-4 grid gap-3 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:grid-cols-4">
        <SelectField label={t('admin.social.field.platform')} value={form.platform} onChange={(v) => update('platform', v as SocialPlatform)} options={(['facebook', 'youtube', 'instagram', 'x', 'tiktok', 'linkedin', 'viber', 'whatsapp'] as const).map((p) => ({ value: p, label: t((`gov.socialPlatform.${p}`) as never) }))} />
        <Field label={t('admin.social.field.url')}><input dir="ltr" value={form.url} onChange={(e) => update('url', e.target.value)} placeholder="https://" className={inputClass} /></Field>
        <Field label={t('admin.social.field.order')}><input type="number" min={0} value={form.sortOrder} onChange={(e) => update('sortOrder', Number(e.target.value) || 0)} className={inputClass} /></Field>
        <div className="flex items-end">
          <button type="button" onClick={add} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800">{t('admin.social.add')}</button>
        </div>
      </div>
      {error && <p className="mt-3 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 space-y-2">
        {loading ? <p className="text-sm text-ink-500">{t('loading.default')}</p> : items.length === 0 ? <p className="text-sm text-ink-400">{t('admin.social.none')}</p> : items.map((link) => (
          <div key={link.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-100 bg-white px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-ink-900">{t((`gov.socialPlatform.${link.platform}`) as never)}</p>
              <p className="truncate text-xs text-ink-500" dir="ltr">{link.url}</p>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => toggle(link)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${link.isEnabled ? 'bg-success-50 text-success-700 ring-1 ring-success-200' : 'bg-ink-100 text-ink-500'}`}>{link.isEnabled ? t('admin.social.field.enabled') : t('admin.social.disabled')}</button>
              <button type="button" onClick={() => remove(link.id)} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50">{t('admin.social.remove')}</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function DocumentsManager() {
  const { t, pick } = useLang();
  const [items, setItems] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Document | 'new' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setItems(await adminApi.documents.list()); } catch (err) { setError(errorMessage(err)); } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.documents.deleteConfirm'))) return;
    try { await adminApi.documents.remove(id); await load(); } catch (err) { setError(errorMessage(err)); }
  };

  if (editing) {
    return <DocumentForm initial={editing === 'new' ? null : editing} onCancel={() => setEditing(null)} onSaved={(saved) => { if (editing === 'new') { setEditing(null); void load(); } else setEditing(saved); }} />;
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">{loading ? t('loading.default') : t('admin.documents.count', { count: items.length })}</p>
        <button onClick={() => setEditing('new')} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"><Plus size={15} />{t('admin.documents.add')}</button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {loading ? <div className="px-5 py-10 text-sm text-ink-500">{t('loading.default')}</div> : items.length === 0 ? <div className="px-5 py-10 text-sm text-ink-500">{t('admin.documents.none')}</div> : (
          <ul className="divide-y divide-ink-100">
            {items.map((doc) => (
              <li key={doc.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-ink-900">{pick(doc.titleEn, doc.titleDv)}</p>
                    <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-600">{t((`gov.docCategory.${doc.category}`) as never)}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${doc.visibility === 'public' ? 'bg-success-50 text-success-700' : 'bg-warning-50 text-warning-700'}`}>{t((`gov.visibility.${doc.visibility}`) as never)}</span>
                    {doc.file && <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-primary-700">{formatBytes(doc.file.size)}</span>}
                  </div>
                  <p className="mt-1 text-xs text-ink-500">{doc.reference} · {formatDate(doc.documentDate)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setEditing(doc)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"><Pencil size={13} />{t('admin.edit')}</button>
                  <button onClick={() => remove(doc.id)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"><Trash2 size={13} />{t('admin.delete')}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function DocumentForm({ initial, onSaved, onCancel }: { initial: Document | null; onSaved: (doc: Document) => void; onCancel: () => void }) {
  const { t } = useLang();
  const [form, setForm] = useState({
    titleEn: initial?.titleEn ?? '',
    titleDv: initial?.titleDv ?? '',
    reference: initial?.reference ?? '',
    category: (initial?.category ?? 'other') as DocumentCategory,
    documentDate: initial?.documentDate ?? todayIso(),
    descriptionEn: initial?.descriptionEn ?? '',
    descriptionDv: initial?.descriptionDv ?? '',
    visibility: (initial?.visibility ?? 'internal') as DocumentVisibility,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileBusy, setFileBusy] = useState(false);
  const [fileNotice, setFileNotice] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((c) => ({ ...c, [key]: value }));

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: DocumentInput = {
      titleEn: form.titleEn.trim(),
      titleDv: form.titleDv.trim(),
      reference: form.reference.trim(),
      category: form.category,
      documentDate: form.documentDate,
      descriptionEn: form.descriptionEn,
      descriptionDv: form.descriptionDv,
      visibility: form.visibility,
    };
    try {
      const saved = initial ? await adminApi.documents.update(initial.id, payload) : await adminApi.documents.create(payload);
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const upload = async () => {
    if (!initial || !file) return;
    setFileBusy(true);
    setFileError(null);
    setFileNotice(null);
    try {
      const saved = await adminApi.documents.uploadFile(initial.id, file);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFileNotice(t('admin.documents.file.uploaded'));
      onSaved(saved);
    } catch (err) {
      setFileError(errorMessage(err));
    } finally {
      setFileBusy(false);
    }
  };

  const removeFile = async () => {
    if (!initial) return;
    if (!window.confirm(t('admin.documents.file.remove'))) return;
    setFileBusy(true);
    setFileError(null);
    setFileNotice(null);
    try {
      const saved = await adminApi.documents.removeFile(initial.id);
      setFileNotice(t('admin.documents.file.removed'));
      onSaved(saved);
    } catch (err) {
      setFileError(errorMessage(err));
    } finally {
      setFileBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-6 space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-ink-900">{initial ? t('admin.documents.edit') : t('admin.documents.new')}</h3>
        <button type="button" onClick={onCancel} className="text-sm font-medium text-ink-500 hover:text-ink-900">{t('admin.cancel')}</button>
      </div>
      <BilingualField label={t('admin.documents.field.title')} en={form.titleEn} dv={form.titleDv} onEnChange={(v) => update('titleEn', v)} onDvChange={(v) => update('titleDv', v)} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t('admin.documents.field.reference')}><input required dir="ltr" value={form.reference} onChange={(e) => update('reference', e.target.value)} className={inputClass} /></Field>
        <SelectField label={t('admin.documents.field.category')} value={form.category} onChange={(v) => update('category', v as DocumentCategory)} options={(['guideline', 'regulation', 'policy', 'council_publication', 'wdc_publication', 'form', 'circular', 'official_notice', 'manual', 'other'] as const).map((c) => ({ value: c, label: t((`gov.docCategory.${c}`) as never) }))} />
        <Field label={t('admin.documents.field.documentDate')}><input type="date" required value={form.documentDate} onChange={(e) => update('documentDate', e.target.value)} className={inputClass} /></Field>
      </div>
      <BilingualField label={t('admin.documents.field.description')} en={form.descriptionEn} dv={form.descriptionDv} onEnChange={(v) => update('descriptionEn', v)} onDvChange={(v) => update('descriptionDv', v)} multiline rows={3} required={false} />
      <SelectField label={t('admin.documents.field.visibility')} value={form.visibility} onChange={(v) => update('visibility', v as DocumentVisibility)} options={(['public', 'restricted', 'internal'] as const).map((v) => ({ value: v, label: t((`gov.visibility.${v}`) as never) }))} />
      {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <button type="submit" disabled={saving} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{saving ? t('admin.saving') : t('admin.save')}</button>

      <div className="mt-4 rounded-2xl border border-ink-100 bg-sand-50 p-4">
        <h4 className="font-display text-sm font-bold text-ink-900">{t('admin.documents.file.title')}</h4>
        <p className="mt-1 text-xs leading-relaxed text-ink-500">{initial ? t('admin.documents.file.subtitle') : t('admin.documents.file.saveFirst')}</p>
        {initial && (
          <>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => fileInputRef.current?.click()} className="rounded-full bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-100">{t('admin.documents.file.choose')}</button>
              <span className="min-w-0 flex-1 truncate text-xs text-ink-600" dir="ltr">{file ? `${file.name} (${formatBytes(file.size)})` : initial.file ? initial.file.name : t('admin.documents.file.none')}</span>
              <button type="button" onClick={upload} disabled={!file || fileBusy} className="rounded-full bg-primary-700 px-4 py-1.5 text-xs font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{fileBusy ? t('loading.default') : t('admin.documents.file.upload')}</button>
              <input ref={fileInputRef} type="file" className="sr-only" onChange={(e) => { setFileNotice(null); setFileError(null); setFile(e.target.files?.[0] ?? null); }} />
            </div>
            {initial.file && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <a href={initial.file.url} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-primary-700 hover:underline" dir="ltr">{t('documents.download')}: {initial.file.name}</a>
                <button type="button" onClick={removeFile} disabled={fileBusy} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50 disabled:opacity-60">{t('admin.documents.file.remove')}</button>
              </div>
            )}
            {fileError && <p className="mt-2 rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-xs text-danger-700">{fileError}</p>}
            {fileNotice && !fileError && <p className="mt-2 rounded-xl border border-success-200 bg-success-50 px-3 py-2 text-xs text-success-700">{fileNotice}</p>}
          </>
        )}
      </div>
    </form>
  );
}

function MediaManager() {
  const { t } = useLang();
  const [items, setItems] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<MediaAsset | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setItems(await adminApi.media.list()); } catch (err) { setError(errorMessage(err)); } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const upload = async (file: File) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await adminApi.media.upload(file);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.media.deleteConfirm'))) return;
    setError(null);
    setNotice(null);
    try {
      await adminApi.media.remove(id);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setNotice(t('admin.media.copied'));
    } catch {
      setError(t('admin.media.copied'));
    }
  };

  return (
    <section className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-ink-900">{t('admin.media.title')}</h2>
          <p className="mt-1 text-sm text-ink-500">{t('admin.media.subtitle')}</p>
        </div>
        <button onClick={() => fileInputRef.current?.click()} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">
          <Plus size={15} /> {busy ? t('loading.default') : t('admin.media.upload')}
        </button>
        <input ref={fileInputRef} type="file" accept="image/*,video/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
      </div>

      {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      {notice && !error && <p className="rounded-xl border border-success-200 bg-success-50 px-3 py-2 text-sm text-success-700">{notice}</p>}

      {editing && <MediaEditForm asset={editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); void load(); }} />}

      {loading ? (
        <div className="rounded-2xl border border-ink-100 bg-white px-5 py-10 text-sm text-ink-500">{t('loading.default')}</div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-ink-100 bg-white px-5 py-10 text-sm text-ink-500">{t('admin.media.none')}</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((asset) => (
            <div key={asset.id} className="overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
              <div className="h-32 bg-ink-50">
                {asset.kind === 'image' ? (
                  <img src={asset.url} alt={asset.altText || asset.title} className="h-full w-full object-cover" />
                ) : asset.kind === 'video' ? (
                  <div className="flex h-full w-full items-center justify-center text-ink-300"><Film size={32} /></div>
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-ink-300"><FileImage size={32} /></div>
                )}
              </div>
              <div className="p-4">
                <div className="flex items-center gap-2">
                  <p className="min-w-0 flex-1 truncate font-medium text-ink-900">{asset.title}</p>
                  <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-500">{t((`gov.mediaKind.${asset.kind}`) as never)}</span>
                </div>
                <p className="mt-1 text-xs text-ink-400" dir="ltr">{formatBytes(asset.size)}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button onClick={() => setEditing(asset)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"><Pencil size={13} />{t('admin.media.edit')}</button>
                  <button onClick={() => copyUrl(asset.url)} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50">{t('admin.media.copyUrl')}</button>
                  <button onClick={() => remove(asset.id)} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50">{t('admin.media.delete')}</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function MediaEditForm({ asset, onSaved, onCancel }: { asset: MediaAsset; onSaved: () => void; onCancel: () => void }) {
  const { t } = useLang();
  const [form, setForm] = useState<MediaAssetInput>({ title: asset.title, altText: asset.altText, caption: asset.caption, credit: asset.credit });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof MediaAssetInput>(key: K, value: MediaAssetInput[K]) => setForm((c) => ({ ...c, [key]: value }));

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await adminApi.media.update(asset.id, form);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
      <h3 className="font-display text-base font-bold text-ink-900">{t('admin.media.edit')}</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label={t('admin.media.field.title')}><input value={form.title} onChange={(e) => set('title', e.target.value)} className={inputClass} /></Field>
        <Field label={t('admin.media.field.credit')}><input value={form.credit} onChange={(e) => set('credit', e.target.value)} className={inputClass} /></Field>
        <Field label={t('admin.media.field.altText')}><input value={form.altText} onChange={(e) => set('altText', e.target.value)} className={inputClass} /></Field>
        <Field label={t('admin.media.field.caption')}><input value={form.caption} onChange={(e) => set('caption', e.target.value)} className={inputClass} /></Field>
      </div>
      {error && <p className="mt-3 rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 flex gap-2">
        <button onClick={save} disabled={saving} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{saving ? t('admin.saving') : t('admin.save')}</button>
        <button onClick={onCancel} className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50">{t('admin.cancel')}</button>
      </div>
    </div>
  );
}

function ReportsManager() {
  const { t, pick } = useLang();
  const [items, setItems] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Report | 'new' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setItems(await adminApi.reports.list()); } catch (err) { setError(errorMessage(err)); } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.reports.deleteConfirm'))) return;
    try { await adminApi.reports.remove(id); await load(); } catch (err) { setError(errorMessage(err)); }
  };

  if (editing) {
    return <ReportForm initial={editing === 'new' ? null : editing} onCancel={() => setEditing(null)} onSaved={(saved) => { if (editing === 'new') { setEditing(null); void load(); } else setEditing(saved); }} />;
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">{loading ? t('loading.default') : t('admin.reports.count', { count: items.length })}</p>
        <button onClick={() => setEditing('new')} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"><Plus size={15} />{t('admin.reports.add')}</button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {loading ? <div className="px-5 py-10 text-sm text-ink-500">{t('loading.default')}</div> : items.length === 0 ? <div className="px-5 py-10 text-sm text-ink-500">{t('admin.reports.none')}</div> : (
          <ul className="divide-y divide-ink-100">
            {items.map((report) => (
              <li key={report.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-ink-900">{pick(report.titleEn, report.titleDv)}</p>
                    <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-600">{t((`gov.reportType.${report.type}`) as never)}</span>
                  </div>
                  <p className="mt-1 text-xs text-ink-500">{formatDate(report.periodStart)}{report.periodEnd ? ` – ${formatDate(report.periodEnd)}` : ''} · {formatDate(report.publishedDate)}</p>
                </div>
                <WorkflowActions type="reports" id={report.id} isPublished={report.isPublished}>
                  <button onClick={() => setEditing(report)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"><Pencil size={13} />{t('admin.edit')}</button>
                  <button onClick={() => remove(report.id)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"><Trash2 size={13} />{t('admin.delete')}</button>
                </WorkflowActions>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function ReportForm({ initial, onSaved, onCancel }: { initial: Report | null; onSaved: (report: Report) => void; onCancel: () => void }) {
  const canPublish = useCanPublish();
  const { t } = useLang();
  const [form, setForm] = useState({
    titleEn: initial?.titleEn ?? '',
    titleDv: initial?.titleDv ?? '',
    type: (initial?.type ?? 'other') as ReportType,
    periodStart: initial?.periodStart ?? todayIso(),
    periodEnd: initial?.periodEnd ?? '',
    summaryEn: initial?.summaryEn ?? '',
    summaryDv: initial?.summaryDv ?? '',
    isPublished: initial?.isPublished ?? false,
    publishedDate: initial?.publishedDate ?? todayIso(),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileBusy, setFileBusy] = useState(false);
  const [fileNotice, setFileNotice] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((c) => ({ ...c, [key]: value }));

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: ReportInput = {
      titleEn: form.titleEn.trim(),
      titleDv: form.titleDv.trim(),
      type: form.type,
      periodStart: form.periodStart,
      periodEnd: form.periodEnd || null,
      summaryEn: form.summaryEn,
      summaryDv: form.summaryDv,
      isPublished: form.isPublished,
      publishedDate: form.publishedDate,
    };
    try {
      const saved = initial ? await adminApi.reports.update(initial.id, payload) : await adminApi.reports.create(payload);
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const upload = async () => {
    if (!initial || !file) return;
    setFileBusy(true);
    setFileError(null);
    setFileNotice(null);
    try {
      const saved = await adminApi.reports.uploadFile(initial.id, file);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFileNotice(t('admin.documents.file.uploaded'));
      onSaved(saved);
    } catch (err) {
      setFileError(errorMessage(err));
    } finally {
      setFileBusy(false);
    }
  };

  const removeFile = async () => {
    if (!initial) return;
    if (!window.confirm(t('admin.documents.file.remove'))) return;
    setFileBusy(true);
    setFileError(null);
    setFileNotice(null);
    try {
      const saved = await adminApi.reports.removeFile(initial.id);
      setFileNotice(t('admin.documents.file.removed'));
      onSaved(saved);
    } catch (err) {
      setFileError(errorMessage(err));
    } finally {
      setFileBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-6 space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-ink-900">{initial ? t('admin.reports.edit') : t('admin.reports.new')}</h3>
        <button type="button" onClick={onCancel} className="text-sm font-medium text-ink-500 hover:text-ink-900">{t('admin.cancel')}</button>
      </div>
      <BilingualField label={t('admin.reports.field.title')} en={form.titleEn} dv={form.titleDv} onEnChange={(v) => update('titleEn', v)} onDvChange={(v) => update('titleDv', v)} />
      <div className="grid gap-4 sm:grid-cols-4">
        <SelectField label={t('admin.reports.field.type')} value={form.type} onChange={(v) => update('type', v as ReportType)} options={(['six_monthly', 'annual', 'development_plan', 'wdc', 'lga', 'project_progress', 'other'] as const).map((x) => ({ value: x, label: t((`gov.reportType.${x}`) as never) }))} />
        <Field label={t('admin.reports.field.periodStart')}><input type="date" required value={form.periodStart} onChange={(e) => update('periodStart', e.target.value)} className={inputClass} /></Field>
        <Field label={t('admin.reports.field.periodEnd')}><input type="date" value={form.periodEnd} onChange={(e) => update('periodEnd', e.target.value)} className={inputClass} /></Field>
        <Field label={t('admin.reports.field.publishedDate')}><input type="date" required value={form.publishedDate} onChange={(e) => update('publishedDate', e.target.value)} className={inputClass} /></Field>
      </div>
      <BilingualField label={t('admin.reports.field.summary')} en={form.summaryEn} dv={form.summaryDv} onEnChange={(v) => update('summaryEn', v)} onDvChange={(v) => update('summaryDv', v)} multiline rows={4} required={false} />
      {canPublish && (
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input type="checkbox" checked={form.isPublished} onChange={(e) => update('isPublished', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
          {t('admin.reports.field.isPublished')}
        </label>
      )}
      {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <button type="submit" disabled={saving} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{saving ? t('admin.saving') : t('admin.save')}</button>

      <div className="mt-4 rounded-2xl border border-ink-100 bg-sand-50 p-4">
        <h4 className="font-display text-sm font-bold text-ink-900">{t('admin.documents.file.title')}</h4>
        <p className="mt-1 text-xs leading-relaxed text-ink-500">{initial ? t('admin.documents.file.subtitle') : t('admin.documents.file.saveFirst')}</p>
        {initial && (
          <>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => fileInputRef.current?.click()} className="rounded-full bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-100">{t('admin.documents.file.choose')}</button>
              <span className="min-w-0 flex-1 truncate text-xs text-ink-600" dir="ltr">{file ? `${file.name} (${formatBytes(file.size)})` : initial.file ? initial.file.name : t('admin.documents.file.none')}</span>
              <button type="button" onClick={upload} disabled={!file || fileBusy} className="rounded-full bg-primary-700 px-4 py-1.5 text-xs font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{fileBusy ? t('loading.default') : t('admin.documents.file.upload')}</button>
              <input ref={fileInputRef} type="file" className="sr-only" onChange={(e) => { setFileNotice(null); setFileError(null); setFile(e.target.files?.[0] ?? null); }} />
            </div>
            {initial.file && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <a href={initial.file.url} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-primary-700 hover:underline" dir="ltr">{t('reports.download')}: {initial.file.name}</a>
                <button type="button" onClick={removeFile} disabled={fileBusy} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50 disabled:opacity-60">{t('admin.documents.file.remove')}</button>
              </div>
            )}
            {fileError && <p className="mt-2 rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-xs text-danger-700">{fileError}</p>}
            {fileNotice && !fileError && <p className="mt-2 rounded-xl border border-success-200 bg-success-50 px-3 py-2 text-xs text-success-700">{fileNotice}</p>}
          </>
        )}
      </div>
    </form>
  );
}

function EventsManager() {
  const { t, pick } = useLang();
  const [items, setItems] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Event | 'new' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setItems(await adminApi.events.list()); } catch (err) { setError(errorMessage(err)); } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.events.deleteConfirm'))) return;
    try { await adminApi.events.remove(id); await load(); } catch (err) { setError(errorMessage(err)); }
  };

  if (editing) {
    return <EventForm initial={editing === 'new' ? null : editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); void load(); }} />;
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">{loading ? t('loading.default') : t('admin.events.count', { count: items.length })}</p>
        <button onClick={() => setEditing('new')} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"><Plus size={15} />{t('admin.events.add')}</button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {loading ? <div className="px-5 py-10 text-sm text-ink-500">{t('loading.default')}</div> : items.length === 0 ? <div className="px-5 py-10 text-sm text-ink-500">{t('admin.events.none')}</div> : (
          <ul className="divide-y divide-ink-100">
            {items.map((event) => (
              <li key={event.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-ink-900">{pick(event.titleEn, event.titleDv)}</p>
                  </div>
                  <p className="mt-1 text-xs text-ink-500">{t((`events.category.${event.category}`) as never)} · {formatDate(event.eventDate)}{event.location ? ` · ${event.location}` : ''}</p>
                </div>
                <WorkflowActions type="events" id={event.id} isPublished={event.isPublished}>
                  <button onClick={() => setEditing(event)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"><Pencil size={13} />{t('admin.edit')}</button>
                  <button onClick={() => remove(event.id)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"><Trash2 size={13} />{t('admin.delete')}</button>
                </WorkflowActions>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function EventForm({ initial, onSaved, onCancel }: { initial: Event | null; onSaved: () => void; onCancel: () => void }) {
  const canPublish = useCanPublish();
  const { t } = useLang();
  const [form, setForm] = useState({
    titleEn: initial?.titleEn ?? '',
    titleDv: initial?.titleDv ?? '',
    descriptionEn: initial?.descriptionEn ?? '',
    descriptionDv: initial?.descriptionDv ?? '',
    category: (initial?.category ?? 'other') as EventCategory,
    eventDate: initial?.eventDate ?? todayIso(),
    startTime: initial?.startTime ?? '',
    endTime: initial?.endTime ?? '',
    location: initial?.location ?? '',
    isPublished: initial?.isPublished ?? false,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((c) => ({ ...c, [key]: value }));

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: EventInput = {
      titleEn: form.titleEn.trim(),
      titleDv: form.titleDv.trim(),
      descriptionEn: form.descriptionEn,
      descriptionDv: form.descriptionDv,
      category: form.category,
      eventDate: form.eventDate,
      startTime: form.startTime,
      endTime: form.endTime,
      location: form.location.trim(),
      isPublished: form.isPublished,
    };
    try {
      if (initial) await adminApi.events.update(initial.id, payload);
      else await adminApi.events.create(payload);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-6 space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-ink-900">{initial ? t('admin.events.edit') : t('admin.events.new')}</h3>
        <button type="button" onClick={onCancel} className="text-sm font-medium text-ink-500 hover:text-ink-900">{t('admin.cancel')}</button>
      </div>
      <BilingualField label={t('admin.events.field.title')} en={form.titleEn} dv={form.titleDv} onEnChange={(v) => update('titleEn', v)} onDvChange={(v) => update('titleDv', v)} />
      <BilingualField label={t('admin.events.field.description')} en={form.descriptionEn} dv={form.descriptionDv} onEnChange={(v) => update('descriptionEn', v)} onDvChange={(v) => update('descriptionDv', v)} multiline rows={5} required={false} />
      <div className="grid gap-4 sm:grid-cols-4">
        <SelectField label={t('admin.events.field.category')} value={form.category} onChange={(v) => update('category', v as EventCategory)} options={(['community', 'cultural', 'sports', 'official', 'workshop', 'other'] as const).map((c) => ({ value: c, label: t((`events.category.${c}`) as never) }))} />
        <Field label={t('admin.events.field.eventDate')}><input type="date" required value={form.eventDate} onChange={(e) => update('eventDate', e.target.value)} className={inputClass} /></Field>
        <Field label={t('admin.events.field.startTime')}><input type="time" value={form.startTime} onChange={(e) => update('startTime', e.target.value)} className={inputClass} /></Field>
        <Field label={t('admin.events.field.endTime')}><input type="time" value={form.endTime} onChange={(e) => update('endTime', e.target.value)} className={inputClass} /></Field>
      </div>
      <Field label={t('admin.events.field.location')}><input value={form.location} onChange={(e) => update('location', e.target.value)} className={inputClass} /></Field>
      {canPublish && (
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input type="checkbox" checked={form.isPublished} onChange={(e) => update('isPublished', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
          {t('admin.events.field.isPublished')}
        </label>
      )}
      {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{saving ? t('admin.saving') : t('admin.save')}</button>
        <button type="button" onClick={onCancel} className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50">{t('admin.cancel')}</button>
      </div>
    </form>
  );
}

function GalleriesManager() {
  const { t, pick, lang } = useLang();
  const [items, setItems] = useState<Gallery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Gallery | 'new' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setItems(await adminApi.galleries.list()); } catch (err) { setError(errorMessage(err)); } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.galleries.deleteConfirm'))) return;
    try { await adminApi.galleries.remove(id); await load(); } catch (err) { setError(errorMessage(err)); }
  };

  if (editing) {
    return <GalleryForm initial={editing === 'new' ? null : editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); void load(); }} />;
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">{loading ? t('loading.default') : t('admin.galleries.count', { count: items.length })}</p>
        <button onClick={() => setEditing('new')} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"><Plus size={15} />{t('admin.galleries.add')}</button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {loading ? <div className="px-5 py-10 text-sm text-ink-500">{t('loading.default')}</div> : items.length === 0 ? <div className="px-5 py-10 text-sm text-ink-500">{t('admin.galleries.none')}</div> : (
          <ul className="divide-y divide-ink-100">
            {items.map((gallery) => (
              <li key={gallery.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-ink-900">{pick(gallery.titleEn, gallery.titleDv)}</p>
                  </div>
                  <p className="mt-1 text-xs text-ink-500">{formatDate(gallery.date, lang)} · {t('galleries.itemCount', { count: gallery.items.length })}</p>
                </div>
                <WorkflowActions type="galleries" id={gallery.id} isPublished={gallery.isPublished}>
                  <button onClick={() => setEditing(gallery)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"><Pencil size={13} />{t('admin.edit')}</button>
                  <button onClick={() => remove(gallery.id)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"><Trash2 size={13} />{t('admin.delete')}</button>
                </WorkflowActions>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

type GalleryDraftItem = GalleryItemInput & { url: string; kind: MediaAsset['kind'] };

function GalleryForm({ initial, onSaved, onCancel }: { initial: Gallery | null; onSaved: () => void; onCancel: () => void }) {
  const canPublish = useCanPublish();
  const { t, pick } = useLang();
  const [form, setForm] = useState<Omit<GalleryInput, 'items'>>({
    titleEn: initial?.titleEn ?? '',
    titleDv: initial?.titleDv ?? '',
    descriptionEn: initial?.descriptionEn ?? '',
    descriptionDv: initial?.descriptionDv ?? '',
    eventId: initial?.eventId ?? null,
    date: initial?.date ?? new Date().toISOString().slice(0, 10),
    isPublished: initial?.isPublished ?? false,
    sortOrder: initial?.sortOrder ?? 0,
  });
  const [entries, setEntries] = useState<GalleryDraftItem[]>(
    initial?.items.map(({ mediaAssetId, captionEn, captionDv, altText, url, kind }) => ({ mediaAssetId, captionEn, captionDv, altText, url, kind })) ?? [],
  );
  const [events, setEvents] = useState<Event[]>([]);
  const [library, setLibrary] = useState<MediaAsset[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    adminApi.events.list().then(setEvents).catch((err) => setError(errorMessage(err)));
  }, []);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((c) => ({ ...c, [key]: value }));

  // Picking an event fills in whatever the editor has not typed yet.
  const chooseEvent = (id: string) => {
    const event = events.find((e) => e.id === id);
    setForm((c) => ({
      ...c,
      eventId: id || null,
      titleEn: c.titleEn || event?.titleEn || '',
      titleDv: c.titleDv || event?.titleDv || '',
      date: !initial && event ? event.eventDate : c.date,
    }));
  };

  const addAsset = (asset: MediaAsset) =>
    setEntries((c) => [...c, { mediaAssetId: asset.id, captionEn: '', captionDv: '', altText: asset.altText, url: asset.url, kind: asset.kind }]);

  const upload = async (files: File[]) => {
    setUploading(true);
    setError(null);
    try {
      for (const file of files) addAsset(await adminApi.media.upload(file));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const toggleLibrary = async () => {
    if (library) return setLibrary(null);
    try {
      setLibrary((await adminApi.media.list()).filter((a) => a.kind !== 'other'));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const updateEntry = (index: number, patch: Partial<GalleryDraftItem>) =>
    setEntries((c) => c.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)));

  const move = (index: number, offset: -1 | 1) =>
    setEntries((c) => {
      const next = [...c];
      [next[index], next[index + offset]] = [next[index + offset], next[index]];
      return next;
    });

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: GalleryInput = {
      ...form,
      titleEn: form.titleEn.trim(),
      titleDv: form.titleDv.trim(),
      items: entries.map(({ mediaAssetId, captionEn, captionDv, altText }) => ({ mediaAssetId, captionEn, captionDv, altText })),
    };
    try {
      if (initial) await adminApi.galleries.update(initial.id, payload);
      else await adminApi.galleries.create(payload);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const smallButton = 'rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50 disabled:opacity-40';

  return (
    <form onSubmit={submit} className="mt-6 space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-ink-900">{initial ? t('admin.galleries.edit') : t('admin.galleries.new')}</h3>
        <button type="button" onClick={onCancel} className="text-sm font-medium text-ink-500 hover:text-ink-900">{t('admin.cancel')}</button>
      </div>
      <Field label={t('admin.galleries.field.event')}>
        <select value={form.eventId ?? ''} onChange={(e) => chooseEvent(e.target.value)} className={inputClass}>
          <option value="">{t('admin.galleries.field.noEvent')}</option>
          {events.map((event) => <option key={event.id} value={event.id}>{pick(event.titleEn, event.titleDv)} ({event.eventDate})</option>)}
        </select>
      </Field>
      <BilingualField label={t('admin.galleries.field.title')} en={form.titleEn} dv={form.titleDv} onEnChange={(v) => set('titleEn', v)} onDvChange={(v) => set('titleDv', v)} />
      <BilingualField label={t('admin.galleries.field.description')} en={form.descriptionEn} dv={form.descriptionDv} onEnChange={(v) => set('descriptionEn', v)} onDvChange={(v) => set('descriptionDv', v)} multiline rows={2} required={false} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('admin.galleries.field.date')}><input type="date" required value={form.date} onChange={(e) => set('date', e.target.value)} className={inputClass} /></Field>
        <Field label={t('admin.galleries.field.sortOrder')}><input type="number" min={0} value={form.sortOrder} onChange={(e) => set('sortOrder', Number(e.target.value) || 0)} className={inputClass} /></Field>
      </div>

      <div className="space-y-3 border-t border-ink-100 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-medium text-ink-900">{t('admin.galleries.items')} ({entries.length})</h4>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading} className={smallButton}>{uploading ? t('loading.default') : t('admin.galleries.upload')}</button>
            <button type="button" onClick={toggleLibrary} className={smallButton}>{t('admin.galleries.fromLibrary')}</button>
            <input ref={fileInputRef} type="file" multiple accept="image/*,video/*" className="sr-only" onChange={(e) => void upload(Array.from(e.target.files ?? []))} />
          </div>
        </div>

        {library && (
          <div className="grid max-h-64 grid-cols-3 gap-2 overflow-y-auto rounded-xl border border-ink-100 p-2 sm:grid-cols-6">
            {library.filter((asset) => !entries.some((entry) => entry.mediaAssetId === asset.id)).map((asset) => (
              <button key={asset.id} type="button" onClick={() => addAsset(asset)} title={asset.title} className="h-20 overflow-hidden rounded-lg bg-ink-50 ring-1 ring-ink-200 hover:ring-primary-700">
                {asset.kind === 'image' ? <img src={asset.url} alt={asset.title} className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-ink-300"><Film size={24} /></span>}
              </button>
            ))}
          </div>
        )}

        {entries.length === 0 && <p className="text-sm text-ink-500">{t('admin.galleries.noItems')}</p>}
        {entries.map((entry, index) => (
          <div key={`${entry.mediaAssetId}-${index}`} className="flex flex-col gap-3 rounded-xl border border-ink-100 p-3 sm:flex-row">
            <div className="h-24 w-full shrink-0 overflow-hidden rounded-lg bg-ink-50 sm:w-32">
              {entry.kind === 'image' ? <img src={entry.url} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-ink-300"><Film size={28} /></span>}
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <TranslatableInput language="en" value={entry.captionEn} onChange={(v) => updateEntry(index, { captionEn: v })} onTranslated={(v) => updateEntry(index, { captionDv: v })} placeholder={t('admin.galleries.captionEn')} ariaLabel={t('admin.galleries.captionEn')} />
              <TranslatableInput language="dv" value={entry.captionDv} onChange={(v) => updateEntry(index, { captionDv: v })} onTranslated={(v) => updateEntry(index, { captionEn: v })} placeholder={t('admin.galleries.captionDv')} ariaLabel={t('admin.galleries.captionDv')} />
              <input value={entry.altText} onChange={(e) => updateEntry(index, { altText: e.target.value })} placeholder={t('admin.galleries.altText')} aria-label={t('admin.galleries.altText')} className={inputClass} />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => move(index, -1)} disabled={index === 0} className={smallButton}>{t('admin.galleries.moveUp')}</button>
                <button type="button" onClick={() => move(index, 1)} disabled={index === entries.length - 1} className={smallButton}>{t('admin.galleries.moveDown')}</button>
                <button type="button" onClick={() => setEntries((c) => c.filter((_, i) => i !== index))} className={smallButton}>{t('admin.galleries.removeItem')}</button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {canPublish && (
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input type="checkbox" checked={form.isPublished} onChange={(e) => set('isPublished', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
          {t('admin.galleries.field.isPublished')}
        </label>
      )}
      {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={saving || uploading} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{saving ? t('admin.saving') : t('admin.save')}</button>
        <button type="button" onClick={onCancel} className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50">{t('admin.cancel')}</button>
      </div>
    </form>
  );
}

function ServicesManager() {
  const { t, pick } = useLang();
  const [items, setItems] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Service | 'new' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setItems(await adminApi.services.list()); } catch (err) { setError(errorMessage(err)); } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.services.deleteConfirm'))) return;
    try { await adminApi.services.remove(id); await load(); } catch (err) { setError(errorMessage(err)); }
  };

  if (editing) {
    return <ServiceForm initial={editing === 'new' ? null : editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); void load(); }} />;
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">{loading ? t('loading.default') : t('admin.services.count', { count: items.length })}</p>
        <button onClick={() => setEditing('new')} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"><Plus size={15} />{t('admin.services.add')}</button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {loading ? <div className="px-5 py-10 text-sm text-ink-500">{t('loading.default')}</div> : items.length === 0 ? <div className="px-5 py-10 text-sm text-ink-500">{t('admin.services.none')}</div> : (
          <ul className="divide-y divide-ink-100">
            {items.map((service) => (
              <li key={service.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-ink-900">{pick(service.nameEn, service.nameDv)}</p>
                  </div>
                  {(service.departmentEn || service.departmentDv) && <p className="mt-1 text-xs text-ink-500">{pick(service.departmentEn, service.departmentDv)}</p>}
                </div>
                <WorkflowActions type="services" id={service.id} isPublished={service.isPublished}>
                  <button onClick={() => setEditing(service)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"><Pencil size={13} />{t('admin.edit')}</button>
                  <button onClick={() => remove(service.id)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"><Trash2 size={13} />{t('admin.delete')}</button>
                </WorkflowActions>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function ServiceForm({ initial, onSaved, onCancel }: { initial: Service | null; onSaved: () => void; onCancel: () => void }) {
  const canPublish = useCanPublish();
  const { t } = useLang();
  const [form, setForm] = useState<ServiceInput>({
    nameEn: initial?.nameEn ?? '',
    nameDv: initial?.nameDv ?? '',
    descriptionEn: initial?.descriptionEn ?? '',
    descriptionDv: initial?.descriptionDv ?? '',
    eligibilityEn: initial?.eligibilityEn ?? '',
    eligibilityDv: initial?.eligibilityDv ?? '',
    requiredDocumentsEn: initial?.requiredDocumentsEn ?? '',
    requiredDocumentsDv: initial?.requiredDocumentsDv ?? '',
    procedureEn: initial?.procedureEn ?? '',
    procedureDv: initial?.procedureDv ?? '',
    feesEn: initial?.feesEn ?? '',
    feesDv: initial?.feesDv ?? '',
    processingTimeEn: initial?.processingTimeEn ?? '',
    processingTimeDv: initial?.processingTimeDv ?? '',
    departmentEn: initial?.departmentEn ?? '',
    departmentDv: initial?.departmentDv ?? '',
    contactEmail: initial?.contactEmail ?? '',
    contactPhone: initial?.contactPhone ?? '',
    onlineUrl: initial?.onlineUrl ?? '',
    isPublished: initial?.isPublished ?? false,
    sortOrder: initial?.sortOrder ?? 0,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof ServiceInput>(key: K, value: ServiceInput[K]) => setForm((c) => ({ ...c, [key]: value }));

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: ServiceInput = { ...form, nameEn: form.nameEn.trim(), nameDv: form.nameDv.trim(), contactEmail: form.contactEmail.trim(), contactPhone: form.contactPhone.trim(), onlineUrl: form.onlineUrl.trim() };
    try {
      if (initial) await adminApi.services.update(initial.id, payload);
      else await adminApi.services.create(payload);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-6 space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-ink-900">{initial ? t('admin.services.edit') : t('admin.services.new')}</h3>
        <button type="button" onClick={onCancel} className="text-sm font-medium text-ink-500 hover:text-ink-900">{t('admin.cancel')}</button>
      </div>
      <BilingualField label={t('admin.services.field.name')} en={form.nameEn} dv={form.nameDv} onEnChange={(v) => set('nameEn', v)} onDvChange={(v) => set('nameDv', v)} />
      <BilingualField label={t('admin.services.field.description')} en={form.descriptionEn} dv={form.descriptionDv} onEnChange={(v) => set('descriptionEn', v)} onDvChange={(v) => set('descriptionDv', v)} multiline rows={3} required={false} />
      <BilingualField label={t('admin.services.field.eligibility')} en={form.eligibilityEn} dv={form.eligibilityDv} onEnChange={(v) => set('eligibilityEn', v)} onDvChange={(v) => set('eligibilityDv', v)} multiline rows={2} required={false} />
      <BilingualField label={t('admin.services.field.requiredDocuments')} en={form.requiredDocumentsEn} dv={form.requiredDocumentsDv} onEnChange={(v) => set('requiredDocumentsEn', v)} onDvChange={(v) => set('requiredDocumentsDv', v)} multiline rows={2} required={false} />
      <BilingualField label={t('admin.services.field.procedure')} en={form.procedureEn} dv={form.procedureDv} onEnChange={(v) => set('procedureEn', v)} onDvChange={(v) => set('procedureDv', v)} multiline rows={3} required={false} />
      <div className="grid gap-4 sm:grid-cols-2">
        <BilingualField label={t('admin.services.field.fees')} en={form.feesEn} dv={form.feesDv} onEnChange={(v) => set('feesEn', v)} onDvChange={(v) => set('feesDv', v)} required={false} />
        <BilingualField label={t('admin.services.field.processingTime')} en={form.processingTimeEn} dv={form.processingTimeDv} onEnChange={(v) => set('processingTimeEn', v)} onDvChange={(v) => set('processingTimeDv', v)} required={false} />
      </div>
      <BilingualField label={t('admin.services.field.department')} en={form.departmentEn} dv={form.departmentDv} onEnChange={(v) => set('departmentEn', v)} onDvChange={(v) => set('departmentDv', v)} required={false} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('admin.services.field.contactEmail')}><input type="email" dir="ltr" value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} className={inputClass} /></Field>
        <Field label={t('admin.services.field.contactPhone')}><input dir="ltr" value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} className={inputClass} /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('admin.services.field.onlineUrl')}><input dir="ltr" value={form.onlineUrl} onChange={(e) => set('onlineUrl', e.target.value)} className={inputClass} placeholder="https://" /></Field>
        <Field label={t('admin.services.field.sortOrder')}><input type="number" min={0} value={form.sortOrder} onChange={(e) => set('sortOrder', Number(e.target.value) || 0)} className={inputClass} /></Field>
      </div>
      {canPublish && (
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input type="checkbox" checked={form.isPublished} onChange={(e) => set('isPublished', e.target.checked)} className="h-4 w-4 rounded border-ink-300 text-primary-700" />
          {t('admin.services.field.isPublished')}
        </label>
      )}
      {error && <p className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60">{saving ? t('admin.saving') : t('admin.save')}</button>
        <button type="button" onClick={onCancel} className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50">{t('admin.cancel')}</button>
      </div>
    </form>
  );
}

function PublicationsManager() {
  const { t, pick } = useLang();
  const [items, setItems] = useState<Publication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Publication | 'new' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await adminApi.publications.list());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.publications.deleteConfirm'))) return;
    try { await adminApi.publications.remove(id); await load(); } catch (err) { setError(errorMessage(err)); }
  };

  if (editing) {
    return <PublicationForm initial={editing === 'new' ? null : editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); void load(); }} />;
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">{loading ? t('loading.default') : t('admin.publications.count', { count: items.length })}</p>
        <button onClick={() => setEditing('new')} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800">
          <Plus size={15} />{t('admin.publications.add')}
        </button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {loading ? <div className="px-5 py-10 text-sm text-ink-500">{t('loading.default')}</div> : items.length === 0 ? <div className="px-5 py-10 text-sm text-ink-500">{t('admin.publications.none')}</div> : (
          <ul className="divide-y divide-ink-100">
            {items.map((pub) => (
              <li key={pub.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-ink-900">{pick(pub.titleEn, pub.titleDv)}</p>
                    <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-600">{pub.status}</span>
                    {pub.attachments?.length > 0 && <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-primary-700">{pub.attachments.length} file(s)</span>}
                  </div>
                  <p className="mt-1 text-xs text-ink-500">{pub.docNumber} · {t('admin.fields.publishedDate')}: {formatDate(pub.publishedDate)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setEditing(pub)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"><Pencil size={13} />{t('admin.edit')}</button>
                  <button onClick={() => remove(pub.id)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"><Trash2 size={13} />{t('admin.delete')}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function AnnouncementsManager({ kind = 'announcements' }: { kind?: 'announcements' | 'notices' }) {
  const { t, pick } = useLang();
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Announcement | 'new' | null>(null);
  const noticesOnly = kind === 'notices';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await adminApi.announcements.list();
      setItems(list.filter((ann) => isPublicNotice(ann.type) === noticesOnly));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [noticesOnly]);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.announcements.deleteConfirm'))) return;
    try { await adminApi.announcements.remove(id); await load(); } catch (err) { setError(errorMessage(err)); }
  };

  if (editing) {
    return (
      <AnnouncementForm
        initial={editing === 'new' ? null : editing}
        defaultType={noticesOnly ? 'notices' : 'general'}
        onCancel={() => setEditing(null)}
        onSaved={() => { setEditing(null); void load(); }}
      />
    );
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">
          {loading
            ? t('loading.default')
            : noticesOnly
              ? t('admin.notices.count', { count: items.length })
              : t('admin.announcements.count', { count: items.length })}
        </p>
        <button onClick={() => setEditing('new')} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800">
          <Plus size={15} />{noticesOnly ? t('admin.notices.add') : t('admin.announcements.add')}
        </button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {loading ? <div className="px-5 py-10 text-sm text-ink-500">{t('loading.default')}</div> : items.length === 0 ? <div className="px-5 py-10 text-sm text-ink-500">{noticesOnly ? t('admin.notices.none') : t('admin.announcements.none')}</div> : (
          <ul className="divide-y divide-ink-100">
            {items.map((ann) => (
              <li key={ann.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-ink-900">{pick(ann.titleEn, ann.titleDv)}</p>
                    <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-600">{ann.type}</span>
                    {ann.attachments?.length > 0 && <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-primary-700">{ann.attachments.length} file(s)</span>}
                  </div>
                  <p className="mt-1 text-xs text-ink-500">{ann.announcementNumber} · {t('admin.fields.publishedDate')}: {formatDate(ann.publishedDate)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setEditing(ann)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"><Pencil size={13} />{t('admin.edit')}</button>
                  <button onClick={() => remove(ann.id)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"><Trash2 size={13} />{t('admin.delete')}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function ProjectsManager() {
  const { t, pick } = useLang();
  const [items, setItems] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Project | 'new' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setItems(await adminApi.projects.list()); } catch (err) { setError(errorMessage(err)); } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm(t('admin.projects.deleteConfirm'))) return;
    try { await adminApi.projects.remove(id); await load(); } catch (err) { setError(errorMessage(err)); }
  };

  if (editing) {
    return <ProjectForm initial={editing === 'new' ? null : editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); void load(); }} />;
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">{loading ? t('loading.default') : t('admin.projects.count', { count: items.length })}</p>
        <button onClick={() => setEditing('new')} className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800">
          <Plus size={15} />{t('admin.projects.add')}
        </button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
        {loading ? <div className="px-5 py-10 text-sm text-ink-500">{t('loading.default')}</div> : items.length === 0 ? <div className="px-5 py-10 text-sm text-ink-500">{t('admin.projects.none')}</div> : (
          <ul className="divide-y divide-ink-100">
            {items.map((project) => (
              <li key={project.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-ink-900">{pick(project.titleEn, project.titleDv)}</p>
                    <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-600">{project.status}</span>
                  </div>
                  <p className="mt-1 text-xs text-ink-500">{project.reference} · {project.progress}%</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setEditing(project)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-ink-200 transition-colors hover:bg-primary-50"><Pencil size={13} />{t('admin.edit')}</button>
                  <button onClick={() => remove(project.id)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50"><Trash2 size={13} />{t('admin.delete')}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

