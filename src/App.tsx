import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { HeroContext } from '@/components/PageHero';
import { defaultBranding } from '@/lib/branding';
import { HomePage } from '@/pages/HomePage';
import { PublicationsPage } from '@/pages/PublicationsPage';
import { AnnouncementsPage } from '@/pages/AnnouncementsPage';
import { PublicNoticesPage } from '@/pages/PublicNoticesPage';
import { AnnouncementDetail } from '@/pages/AnnouncementDetail';
import { ProjectsPage } from '@/pages/ProjectsPage';
import { AboutPage } from '@/pages/AboutPage';
import { CouncilPage } from '@/pages/CouncilPage';
import { CommitteesPage } from '@/pages/CommitteesPage';
import { StructurePage } from '@/pages/StructurePage';
import { SittingsPage } from '@/pages/SittingsPage';
import { SittingDetailPage } from '@/pages/SittingDetailPage';
import { ResolutionsPage } from '@/pages/ResolutionsPage';
import { ResolutionDetailPage } from '@/pages/ResolutionDetailPage';
import { NewsPage } from '@/pages/NewsPage';
import { NewsDetailPage } from '@/pages/NewsDetailPage';
import { DocumentsPage } from '@/pages/DocumentsPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { ReportDetailPage } from '@/pages/ReportDetailPage';
import { EventsPage } from '@/pages/EventsPage';
import { EventDetailPage } from '@/pages/EventDetailPage';
import { GalleriesPage } from '@/pages/GalleriesPage';
import { GalleryDetailPage } from '@/pages/GalleryDetailPage';
import { ServicesPage } from '@/pages/ServicesPage';
import { ServiceDetailPage } from '@/pages/ServiceDetailPage';
import { PublicationDetail } from '@/pages/PublicationDetail';
import { AdminPage } from '@/pages/admin/AdminPage';
import { ResetPasswordPage } from '@/pages/admin/ResetPasswordPage';
import { Drawer } from '@/components/Drawer';
import { LoadingState, ErrorState } from '@/pages/LoadingState';
import { currentRoute, navigate, routeToPath, type Route } from '@/lib/router';
import { fetchPublications, fetchProjects, fetchMilestones, fetchSettings, fetchPages, fetchHomeStats, fetchAnnouncements, fetchPeople, fetchCommittees, fetchSittings, fetchResolutions, fetchNews, fetchDocuments, fetchReports, fetchShareMeta, fetchEvents, fetchServices, fetchGalleries, fetchHeroes } from '@/lib/api';
import { applySiteFonts } from '@/lib/font';
import { applyBrandColors } from '@/lib/colors';
import { applyDocumentMeta, applyShareMeta } from '@/lib/meta';
import { useLang } from '@/lib/i18n';
import type { Announcement, Committee, Document, Event, Gallery, IslandStat, Milestone, NavItem, NewsArticle, PageHeroSettings, Person, Project, Publication, Report, Resolution, Service, SiteBranding, SitePages, Sitting, SocialLink } from '@/lib/types';

interface GazetteData {
  pubs: Publication[];
  projects: Project[];
  milestones: Milestone[];
  announcements: Announcement[];
  people: Person[];
  committees: Committee[];
  sittings: Sitting[];
  resolutions: Resolution[];
  news: NewsArticle[];
  documents: Document[];
  reports: Report[];
  events: Event[];
  services: Service[];
  galleries: Gallery[];
  heroes: PageHeroSettings[];
  stats: IslandStat[];
}

function App() {
  const { t, pick } = useLang();
  const [route, setRoute] = useState<Route>(currentRoute());
  const [data, setData] = useState<GazetteData | null>(null);
  const [pages, setPages] = useState<SitePages>({ home: {}, about: {} });
  const [branding, setBranding] = useState<SiteBranding>(defaultBranding);
  const [navItems, setNavItems] = useState<NavItem[]>([]);
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>([]);
  const [failed, setFailed] = useState(false);
  const [commentNote, setCommentNote] = useState(false);

  const onAdmin = route === 'admin';
  const onReset = route === 'reset-password';

  useEffect(() => {
    // Old hash links (#/announcements/<id>) are moved to clean path URLs so the
    // address bar can be shared with crawlers (which do not receive #fragments).
    if (window.location.hash && (window.location.pathname === '/' || window.location.pathname === '/index.html')) {
      const initial = currentRoute();
      if (initial !== 'not-found') window.history.replaceState({}, '', routeToPath(initial));
    }
    const onLocation = () => {
      setRoute(currentRoute());
      setCommentNote(false);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('popstate', onLocation);
    window.addEventListener('hashchange', onLocation);
    return () => {
      window.removeEventListener('popstate', onLocation);
      window.removeEventListener('hashchange', onLocation);
    };
  }, []);

  // Page-specific share preview and tab title come from the server so they
  // match exactly what social/messenger crawlers receive.
  useEffect(() => {
    if (onAdmin || onReset || route === 'not-found') {
      applyDocumentMeta(branding);
      return;
    }
    let active = true;
    fetchShareMeta(routeToPath(route))
      .then((meta) => {
        if (active) applyShareMeta(meta);
      })
      .catch(() => {
        // Built-in / site-wide defaults from applyDocumentMeta remain in place.
      });
    return () => {
      active = false;
    };
  }, [route, onAdmin, onReset, branding]);

  useEffect(() => {
    // Settings (fonts + branding + nav) are independent of records.
    let active = true;
    fetchSettings()
      .then((settings) => {
        if (!active) return;
        applySiteFonts(settings);
        applyBrandColors(settings.branding.colorScheme);
        applyDocumentMeta(settings.branding);
        setBranding(settings.branding);
        setNavItems(settings.nav);
        setSocialLinks(settings.socialLinks);
      })
      .catch(() => {
        // Built-in defaults remain in place.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchPages()
      .then((next) => {
        if (active) setPages(next);
      })
      .catch(() => {
        // The bundled copy remains in place.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (onAdmin || onReset) return;

    let cancelled = false;
    setData(null);
    setFailed(false);

    Promise.all([fetchPublications(), fetchProjects(), fetchMilestones(), fetchAnnouncements(), fetchPeople(), fetchCommittees(), fetchSittings(), fetchResolutions(), fetchNews(), fetchDocuments(), fetchReports(), fetchEvents(), fetchServices(), fetchGalleries(), fetchHeroes().catch(() => []), fetchHomeStats().catch(() => [])])
      .then(([pubs, projects, milestones, announcements, people, committees, sittings, resolutions, news, documents, reports, events, services, galleries, heroes, stats]) => {
        if (!cancelled) setData({ pubs, projects, milestones, announcements, people, committees, sittings, resolutions, news, documents, reports, events, services, galleries, heroes, stats });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [onAdmin, onReset]);

  let content: React.ReactNode;

  if (onReset) {
    content = <ResetPasswordPage />;
  } else if (onAdmin) {
    content = (
      <AdminPage
        onSettingsChanged={(settings) => {
          applySiteFonts(settings);
          applyBrandColors(settings.branding.colorScheme);
          applyDocumentMeta(settings.branding);
          setBranding(settings.branding);
          setNavItems(settings.nav);
          setSocialLinks(settings.socialLinks);
        }}
        onPagesChanged={setPages}
        branding={branding}
        navItems={navItems}
      />
    );
  } else if (data === null) {
    content = failed ? (
      <ErrorState message={t('error.load')} />
    ) : (
      <LoadingState label={t('loading.gazette')} />
    );
  } else if (route === 'home') {
    content = <HomePage
      pubs={data.pubs}
      projects={data.projects}
      content={pages.home}
      announcements={data.announcements}
      news={data.news}
      sittings={data.sittings}
      events={data.events}
      galleries={data.galleries}
      stats={data.stats}
    />;
  } else if (route === 'publications') {
    content = <PublicationsPage pubs={data.pubs} />;
  } else if (route === 'announcements') {
    content = <AnnouncementsPage announcements={data.announcements} />;
  } else if (route === 'public-notices') {
    content = <PublicNoticesPage announcements={data.announcements} />;
  } else if (route.startsWith('announcement-')) {
    const id = route.slice('announcement-'.length);
    const announcement = data.announcements.find((a) => a.id === id);
    content = announcement ? (
      <AnnouncementDetail announcement={announcement} />
    ) : (
      <ErrorState message={t('announcements.notFound')} />
    );
  } else if (route === 'projects') {
    content = <ProjectsPage projects={data.projects} milestones={data.milestones} />;
  } else if (route === 'about') {
    content = (
      <AboutPage
        content={pages.about}
        people={data.people}
        committees={data.committees}
        stats={data.stats}
        branding={branding}
      />
    );
  } else if (route === 'council') {
    content = <CouncilPage people={data.people} />;
  } else if (route === 'structure') {
    content = <StructurePage />;
  } else if (route === 'committees') {
    content = <CommitteesPage committees={data.committees} />;
  } else if (route === 'sittings') {
    content = <SittingsPage sittings={data.sittings} />;
  } else if (route.startsWith('sitting-')) {
    content = <SittingDetailPage id={route.slice('sitting-'.length)} />;
  } else if (route === 'resolutions') {
    content = <ResolutionsPage resolutions={data.resolutions} />;
  } else if (route.startsWith('resolution-')) {
    content = <ResolutionDetailPage id={route.slice('resolution-'.length)} />;
  } else if (route === 'news') {
    content = <NewsPage articles={data.news} />;
  } else if (route.startsWith('news-')) {
    content = <NewsDetailPage id={route.slice('news-'.length)} />;
  } else if (route === 'documents') {
    content = <DocumentsPage documents={data.documents} />;
  } else if (route === 'reports') {
    content = <ReportsPage reports={data.reports} />;
  } else if (route.startsWith('report-')) {
    const id = route.slice('report-'.length);
    content = <ReportDetailPage report={data.reports.find((r) => r.id === id)} />;
  } else if (route === 'events') {
    content = <EventsPage events={data.events} />;
  } else if (route.startsWith('event-')) {
    const eventId = route.slice('event-'.length);
    content = <EventDetailPage id={eventId} galleries={data.galleries.filter((g) => g.eventId === eventId)} />;
  } else if (route === 'galleries') {
    content = <GalleriesPage galleries={data.galleries} />;
  } else if (route.startsWith('gallery-')) {
    const galleryId = route.slice('gallery-'.length);
    content = <GalleryDetailPage key={galleryId} gallery={data.galleries.find((g) => g.id === galleryId)} />;
  } else if (route === 'services') {
    content = <ServicesPage services={data.services} />;
  } else if (route.startsWith('service-')) {
    content = <ServiceDetailPage id={route.slice('service-'.length)} />;
  } else if (route.startsWith('publication-')) {
    const id = route.slice('publication-'.length);
    const pub = data.pubs.find((p) => p.id === id);
    content = pub ? (
      <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
        <button
          onClick={() => navigate('publications')}
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-medium text-primary-700 shadow-card ring-1 ring-ink-100 transition-all hover:shadow-card-hover"
        >
          <ArrowLeft size={15} className="rtl:rotate-180" />
          {t('detail.back')}
        </button>
        <div className="mt-6 rounded-3xl border border-ink-100 bg-white p-6 shadow-card sm:p-10">
          <PublicationDetail pub={pub} onComment={() => setCommentNote(true)} />
        </div>
      </div>
    ) : (
      <ErrorState message={t('detail.notFound')} />
    );
  } else {
    content = <ErrorState message={t('error.page')} />;
  }

  const openPub =
    commentNote && data && route.startsWith('publication-')
      ? data.pubs.find((p) => p.id === route.slice('publication-'.length))
      : undefined;

  return (
    <AppShell route={route} branding={branding} navItems={navItems} socialLinks={socialLinks}>
      <HeroContext.Provider value={data?.heroes ?? []}>{content}</HeroContext.Provider>
      <Drawer
        open={!!openPub}
        onClose={() => setCommentNote(false)}
        title={openPub ? pick(openPub.titleEn, openPub.titleDv) : ''}
      >
        {openPub && (
          <div className="space-y-4 text-sm leading-relaxed text-ink-700">
            <p>
              {t('comment.body1', { doc: openPub.docNumber })}
            </p>
            <p className="rounded-2xl border border-warning-200 bg-warning-50 p-4">
              {t('comment.box')}
            </p>
            <p>{t('comment.body3')}</p>
            <button
              onClick={() => setCommentNote(false)}
              className="mt-2 w-full rounded-full bg-primary-700 px-5 py-3 font-semibold text-white shadow-card transition-colors hover:bg-primary-800"
            >
              {t('comment.close')}
            </button>
          </div>
        )}
      </Drawer>
    </AppShell>
  );
}

export default App;
