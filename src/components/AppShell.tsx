import { useState, type ReactNode } from 'react';
import { Menu, X, Landmark, Languages, ExternalLink, ChevronDown, Facebook, Youtube, Instagram, Linkedin, Twitter, Globe, Phone } from 'lucide-react';
import { layoutNav } from '../lib/nav';
import { navigate, navigateHref, type Route } from '../lib/router';
import { useLang } from '../lib/i18n';
import type { NavItem, SiteBranding, SocialLink } from '../lib/types';

function socialIcon(platform: string) {
  switch (platform) {
    case 'facebook':
      return Facebook;
    case 'youtube':
      return Youtube;
    case 'instagram':
      return Instagram;
    case 'linkedin':
      return Linkedin;
    case 'x':
      return Twitter;
    default:
      return Globe;
  }
}

function textOr(fallback: string, value: string | undefined): string {
  const v = (value ?? '').trim();
  return v.length > 0 ? v : fallback;
}

function goHref(href: string, external: boolean) {
  if (external) {
    window.open(href, '_blank', 'noopener,noreferrer');
    return;
  }
  navigateHref(href);
}

function hrefRoute(href: string): string {
  return href.replace(/^#\/?/, '').replace(/\/$/, '') || 'home';
}

function isItemActive(href: string, route: Route): boolean {
  const target = hrefRoute(href);
  return route === target || route.startsWith(`${target}-`);
}

export function AppShell({
  route,
  children,
  branding,
  navItems,
  socialLinks,
}: {
  route: Route;
  children: ReactNode;
  branding: SiteBranding;
  navItems: NavItem[];
  socialLinks: SocialLink[];
}) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<string[]>([]);
  const { t, lang, toggleLang, pick } = useLang();

  const go = (r: Route) => {
    setOpen(false);
    navigate(r);
  };

  const navTo = (item: NavItem) => {
    setOpen(false);
    goHref(item.href, item.external);
  };

  const toggleGroup = (id: string) => {
    setExpanded((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  };

  const languageLabel = lang === 'en' ? 'ދިވެހި' : 'English';
  const siteName = textOr(t('brand.name'), pick(branding.siteName.en, branding.siteName.dv));
  const tagline = textOr(t('brand.tagline'), pick(branding.tagline.en, branding.tagline.dv));
  const officeName = textOr(t('topbar.office'), pick(branding.officeName.en, branding.officeName.dv));
  const hours = textOr(t('topbar.hours'), pick(branding.hours.en, branding.hours.dv));
  const address = textOr(t('footer.address'), pick(branding.address.en, branding.address.dv));
  const email = (branding.email || '').trim() || 'registry@opi.gov.example';
  const phone = (branding.phone || '').trim();
  const hotline = (branding.hotline || '').trim();
  const footerBlurb = textOr(t('footer.blurb'), pick(branding.footerBlurb.en, branding.footerBlurb.dv));
  const enabledSocial = socialLinks.filter((link) => link.isEnabled).sort((a, b) => a.sortOrder - b.sortOrder);

  const { topLevel, childrenOf, barItems, moreItems } = layoutNav(navItems);
  const moreActive = moreItems.some((item) => [item, ...childrenOf(item.id)].some((i) => !i.isGroup && isItemActive(i.href, route)));

  return (
    <div className="flex min-h-screen flex-col bg-sand-50 text-ink-900">
      <div className="bg-primary-950 text-primary-100">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-1.5 text-xs sm:px-6">
          <span>{officeName}</span>
          <span className="hidden sm:inline">{hours}</span>
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b border-ink-100 bg-white/90 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex h-16 items-center justify-between gap-4">
            <button onClick={() => go('home')} className="flex items-center gap-3 text-start">
              {branding.logo ? (
                <img
                  src={branding.logo.url}
                  alt={siteName}
                  className="h-10 w-10 rounded-xl bg-white object-contain ring-1 ring-ink-100"
                />
              ) : (
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-700 text-white shadow-card">
                  <Landmark size={20} />
                </span>
              )}
              <span className="leading-tight">
                <span className="block font-display text-[16px] font-bold tracking-tight text-ink-900">
                  {siteName}
                </span>
                <span className="block text-[11px] font-medium text-ink-500">{tagline}</span>
              </span>
            </button>

            <div className="flex items-center gap-2">
              <nav className="hidden items-center gap-1 whitespace-nowrap rounded-full bg-ink-50 p-1 lg:flex">
                {barItems.map((item) => {
                  const children = childrenOf(item.id);
                  if (item.isGroup && children.length > 0) {
                    return (
                      <div key={item.id} className="group relative">
                        <button
                          className={`inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
                            children.some((c) => isItemActive(c.href, route)) ? 'bg-primary-700 text-white shadow-card' : 'text-ink-600 hover:text-primary-700'
                          }`}
                        >
                          {pick(item.labelEn, item.labelDv)}
                          <ChevronDown size={13} className="transition-transform group-hover:rotate-180" />
                        </button>
                        <div className="invisible absolute start-0 top-full z-50 min-w-52 rounded-2xl border border-ink-100 bg-white p-1.5 opacity-0 shadow-card transition-all group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                          {children.map((child) => (
                            <button
                              key={child.id}
                              onClick={() => navTo(child)}
                              className="block w-full rounded-lg px-3 py-2 text-start text-sm font-medium text-ink-600 transition-colors hover:bg-primary-50 hover:text-primary-800"
                            >
                              {pick(child.labelEn, child.labelDv)}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  }
                  if (item.isGroup) return null;
                  return (
                    <button
                      key={item.id}
                      onClick={() => navTo(item)}
                      className={`inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
                        isItemActive(item.href, route)
                          ? 'bg-primary-700 text-white shadow-card'
                          : 'text-ink-600 hover:text-primary-700'
                      }`}
                    >
                      {pick(item.labelEn, item.labelDv)}
                      {item.external && <ExternalLink size={12} className="opacity-60" />}
                    </button>
                  );
                })}
                {moreItems.length > 0 && (
                  <div className="group relative">
                    <button
                      className={`inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
                        moreActive ? 'bg-primary-700 text-white shadow-card' : 'text-ink-600 hover:text-primary-700'
                      }`}
                    >
                      {t('menu.more')}
                      <ChevronDown size={13} className="transition-transform group-hover:rotate-180" />
                    </button>
                    <div className="invisible absolute end-0 top-full z-50 max-h-[70vh] min-w-52 overflow-y-auto rounded-2xl border border-ink-100 bg-white p-1.5 opacity-0 shadow-card transition-all group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                      {moreItems.map((item) => {
                        const link = (entry: NavItem) => (
                          <button
                            key={entry.id}
                            onClick={(e) => { e.currentTarget.blur(); navTo(entry); }}
                            className={`block w-full rounded-lg px-3 py-2 text-start text-sm font-medium transition-colors hover:bg-primary-50 hover:text-primary-800 ${
                              isItemActive(entry.href, route) ? 'bg-primary-50 text-primary-800' : 'text-ink-600'
                            }`}
                          >
                            {pick(entry.labelEn, entry.labelDv)}
                          </button>
                        );
                        if (!item.isGroup) return link(item);
                        const isOpen = expanded.includes(item.id);
                        return (
                          <div key={item.id}>
                            <button
                              onClick={() => toggleGroup(item.id)}
                              aria-expanded={isOpen}
                              className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-start text-sm font-medium text-ink-600 hover:bg-primary-50 hover:text-primary-800"
                            >
                              {pick(item.labelEn, item.labelDv)}
                              <ChevronDown size={13} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                            </button>
                            {isOpen && <div className="ms-3 border-s border-ink-100 ps-1">{childrenOf(item.id).map(link)}</div>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </nav>

              <button
                type="button"
                onClick={toggleLang}
                aria-label={t('lang.switch')}
                title={t('lang.switch')}
                className="inline-flex items-center gap-1.5 rounded-full border border-ink-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink-700 transition-colors hover:border-primary-200 hover:text-primary-700"
              >
                <Languages size={14} />
                {languageLabel}
              </button>

              <button
                className="rounded-lg p-2 text-ink-700 hover:bg-ink-50 lg:hidden"
                onClick={() => setOpen((v) => !v)}
                aria-label={t('menu.toggle')}
                aria-expanded={open}
              >
                {open ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>
        </div>

        {open && (
          <nav className="border-t border-ink-100 bg-white px-4 py-2 lg:hidden">
            {topLevel.map((item) => {
              const children = childrenOf(item.id);
              if (item.isGroup && children.length > 0) {
                const isOpen = expanded.includes(item.id);
                return (
                  <div key={item.id}>
                    <button
                      onClick={() => toggleGroup(item.id)}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-start text-sm font-medium text-ink-600"
                    >
                      {pick(item.labelEn, item.labelDv)}
                      <ChevronDown size={15} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {isOpen && (
                      <div className="ms-3 border-s border-ink-100 ps-2">
                        {children.map((child) => (
                          <button
                            key={child.id}
                            onClick={() => navTo(child)}
                            className="block w-full rounded-lg px-3 py-2 text-start text-sm font-medium text-ink-600"
                          >
                            {pick(child.labelEn, child.labelDv)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              }
              if (item.isGroup) return null;
              return (
                <button
                  key={item.id}
                  onClick={() => navTo(item)}
                  className={`block w-full rounded-lg px-3 py-2.5 text-start text-sm font-medium ${
                    isItemActive(item.href, route) ? 'bg-primary-50 text-primary-800' : 'text-ink-600'
                  }`}
                >
                  {pick(item.labelEn, item.labelDv)}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="mt-16 bg-primary-950 text-primary-100">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="grid gap-10 md:grid-cols-3">
            <div>
              <div className="flex items-center gap-3">
                {branding.logo ? (
                  <img
                    src={branding.logo.url}
                    alt={siteName}
                    className="h-10 w-10 rounded-xl bg-white/10 object-contain"
                  />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white">
                    <Landmark size={20} />
                  </span>
                )}
                <p className="font-display text-lg font-bold text-white">{siteName}</p>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-primary-200">{footerBlurb}</p>
              {enabledSocial.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-2">
                  {enabledSocial.map((link) => {
                    const Icon = socialIcon(link.platform);
                    return (
                      <a
                        key={link.id}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={link.platform}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-primary-100 transition-colors hover:bg-white/20 hover:text-white"
                      >
                        <Icon size={16} />
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="text-sm">
              <p className="font-display font-semibold uppercase tracking-wide text-white">
                {t('footer.contact')}
              </p>
              <ul className="mt-3 space-y-2 text-primary-200">
                <li>{address}</li>
                <li>
                  <span dir="ltr">{email}</span>
                </li>
                {phone && (
                  <li className="flex flex-wrap items-center gap-1.5">
                    <Phone size={13} className="shrink-0 opacity-70" />
                    <a
                      href={`tel:${phone.replace(/[^\d+]/g, '')}`}
                      className="font-medium text-primary-100 transition-colors hover:text-white"
                      aria-label={t('footer.phone')}
                    >
                      <span dir="ltr">{phone}</span>
                    </a>
                  </li>
                )}
                <li>{hours}</li>
              </ul>
              {hotline && (
                <div className="mt-3 w-fit rounded-xl bg-white/10 px-3.5 py-2.5 ring-1 ring-white/10">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-primary-300">
                    {t('footer.hotline')}
                  </p>
                  <a
                    href={`tel:${hotline.replace(/[^\d+]/g, '')}`}
                    className="mt-0.5 inline-flex items-center gap-2 font-display text-lg font-bold leading-tight text-white transition-colors hover:text-accent-200"
                  >
                    <Phone size={17} className="shrink-0 text-accent-300" />
                    <span dir="ltr">{hotline}</span>
                  </a>
                </div>
              )}
            </div>
            <div className="text-sm">
              <p className="font-display font-semibold uppercase tracking-wide text-white">
                {t('footer.sections')}
              </p>
              <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-primary-200">
                {topLevel.flatMap((item) => (item.isGroup ? childrenOf(item.id) : [item])).map((item) => (
                  <li key={item.id}>
                    <button onClick={() => navTo(item)} className="rounded hover:text-white">
                      {pick(item.labelEn, item.labelDv)}
                    </button>
                  </li>
                ))}
                <li>
                  <button onClick={() => go('admin')} className="rounded hover:text-white">
                    {t('footer.staff')}
                  </button>
                </li>
              </ul>
            </div>
          </div>
          <p className="mt-10 rounded-xl bg-white/5 px-4 py-3 text-xs text-primary-300">
            {t('footer.legal', { year: new Date().getFullYear() })}
          </p>
        </div>
      </footer>
    </div>
  );
}
