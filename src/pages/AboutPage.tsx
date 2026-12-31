import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Clock3,
  Compass,
  Eye,
  HeartHandshake,
  Landmark,
  Leaf,
  Mail,
  Map as MapIcon,
  MapPin,
  Phone,
  ShieldCheck,
  Store,
  Target,
  Users,
  UsersRound,
} from 'lucide-react';
import { fetchStructure } from '../lib/api';
import { aboutHref, aboutRawValue, parseAboutLayout, type AboutSectionId } from '../lib/aboutContent';
import { useLang } from '../lib/i18n';
import { pageCopy } from '../lib/pageCopy';
import { navigate, navigateHref } from '../lib/router';
import { statIcon } from '../lib/statIcons';
import type { StringKey } from '../lib/strings';
import type {
  Committee,
  IslandStat,
  OrgChartData,
  OrgChartGroup,
  OrgChartHolder,
  PageContent,
  Person,
  SiteBranding,
} from '../lib/types';
import { PageHero } from '../components/PageHero';

const VALUE_ICONS = [ShieldCheck, Eye, UsersRound, Leaf];
const RESPONSIBILITY_ICONS = [MapIcon, HeartHandshake, Store, Leaf, Building2, Landmark];

function SectionHeader({ number, title, intro }: { number: number; title: string; intro?: string }) {
  return (
    <div className="flex items-start gap-3 sm:gap-4">
      <span className="mt-1 inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-primary-50 px-2 font-display text-xs font-extrabold tracking-wide text-primary-700 ring-1 ring-primary-100">
        {String(number).padStart(2, '0')}
      </span>
      <div className="min-w-0">
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">{title}</h2>
        {intro && <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-ink-500">{intro}</p>}
      </div>
    </div>
  );
}

function MemberAvatar({ person }: { person: Person }) {
  if (person.photoUrl) {
    return <img src={person.photoUrl} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-2xl object-cover" />;
  }
  return (
    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-700">
      <Landmark size={24} />
    </span>
  );
}

function VacantBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex w-fit items-center gap-1 rounded-full bg-warning-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-warning-800 ring-1 ring-warning-200">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-warning-500" />
      {label}
    </span>
  );
}

function GroupHolder({ holder, vacantLabel }: { holder: OrgChartHolder | null; vacantLabel: string }) {
  const { pick } = useLang();
  if (!holder) return <VacantBadge label={vacantLabel} />;
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      {holder.photoUrl ? (
        <img src={holder.photoUrl} alt="" loading="lazy" className="h-8 w-8 rounded-full object-cover ring-1 ring-ink-100" />
      ) : (
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-50 text-primary-700">
          <Users size={15} />
        </span>
      )}
      <span className="font-medium text-ink-900">{pick(holder.nameEn, holder.nameDv)}</span>
    </span>
  );
}

export function AboutPage({
  content,
  people = [],
  committees = [],
  stats = [],
  branding,
}: {
  content: PageContent;
  people?: Person[];
  committees?: Committee[];
  stats?: IslandStat[];
  branding?: SiteBranding;
}) {
  const { t, pick, lang } = useLang();
  const c = (key: StringKey) => pageCopy(content, lang, t, key);
  const [structure, setStructure] = useState<OrgChartData | null>(null);

  useEffect(() => {
    let active = true;
    fetchStructure()
      .then((result) => {
        if (active) setStructure(result);
      })
      .catch(() => {
        // The structure section falls back to its introduction and link.
      });
    return () => {
      active = false;
    };
  }, []);

  const layout = useMemo(() => parseAboutLayout(content), [content]);
  const introImage = aboutRawImage(content, 'about.intro.image');
  const islandImage = aboutRawImage(content, 'about.island.image');
  const councilImage = aboutRawImage(content, 'about.council.image');
  const secretariatImage = aboutRawImage(content, 'about.secretariat.image');
  const commitmentImage = aboutRawImage(content, 'about.commitment.image');

  const councilMembers = useMemo(
    () =>
      people
        .filter((person) => person.isActive && person.appointments.some((a) => a.body === 'council' && a.isCurrent))
        .map((person) => ({
          person,
          appointment: person.appointments.find((a) => a.body === 'council' && a.isCurrent)!,
        }))
        .sort((a, b) => a.appointment.sortOrder - b.appointment.sortOrder),
    [people]
  );
  const councilTerm = councilMembers.find((member) => member.appointment.termName)?.appointment.termName ?? '';
  const activeCommittees = useMemo(
    () => committees.filter((committee) => committee.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
    [committees]
  );
  const highlights = useMemo(
    () => stats.filter((stat) => stat.isActive).sort((a, b) => a.sortOrder - b.sortOrder).slice(0, 4),
    [stats]
  );

  const secretariatData = useMemo(() => {
    if (!structure) return { heads: [] as { group: OrgChartGroup; holder: OrgChartHolder | null }[], departments: [] as { unitId: string; nameEn: string; nameDv: string; descriptionEn: string; descriptionDv: string; head: OrgChartGroup | null; headHolder: OrgChartHolder | null; groupCount: number; postCount: number }[] };
    const hideKinds = new Set(['root', 'governance', 'committee']);
    const adminUnits = structure.units.filter((unit) => !hideKinds.has(unit.kind));
    const adminIds = new Set(adminUnits.map((unit) => unit.id));
    const groups = structure.groups.filter((group) => adminIds.has(group.unitId));
    const positions = structure.positions;
    const holderForGroup = (groupId: string): OrgChartHolder | null =>
      positions.find((position) => position.groupId === groupId && position.holder)?.holder ?? null;
    const unitById = new Map(structure.units.map((unit) => [unit.id, unit]));
    const heads = groups
      .filter((group) => group.isLeadership && unitById.get(group.unitId)?.kind === 'secretariat')
      .map((group) => ({ group, holder: holderForGroup(group.id) }));
    const departments = adminUnits
      .filter((unit) => unit.kind !== 'secretariat')
      .map((unit) => {
        const ownGroups = groups.filter((group) => group.unitId === unit.id);
        const head = ownGroups.filter((group) => group.isLeadership).sort((a, b) => a.sortOrder - b.sortOrder)[0] ?? null;
        return {
          unitId: unit.id,
          nameEn: unit.nameEn,
          nameDv: unit.nameDv,
          descriptionEn: unit.descriptionEn,
          descriptionDv: unit.descriptionDv,
          head,
          headHolder: head ? holderForGroup(head.id) : null,
          groupCount: ownGroups.length,
          postCount: ownGroups.reduce((sum, group) => sum + group.approvedQuantity, 0),
        };
      });
    return { heads, departments };
  }, [structure]);

  const introSection = (number: number) => (
    <section key="intro" id="about-council" aria-labelledby="about-intro-heading">
      <div id="about-intro-heading">
        <SectionHeader number={number} title={c('about.intro.title')} />
      </div>
      <div className={`mt-6 grid gap-6 ${introImage ? 'lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)] lg:items-stretch' : ''}`}>
        <div className="rounded-3xl border border-ink-100 bg-white p-6 shadow-card sm:p-8">
          <div className="space-y-4 text-[15px] leading-relaxed text-ink-600 sm:text-base">
            {[1, 2, 3, 4].map((n) => {
              const value = c(`about.intro.p${n}` as StringKey);
              return value ? (
                <p key={n} className="whitespace-pre-line">
                  {value}
                </p>
              ) : null;
            })}
          </div>
        </div>
        {introImage ? (
          <img
            src={introImage}
            alt=""
            loading="lazy"
            className="h-64 w-full rounded-3xl object-cover shadow-card lg:h-full"
          />
        ) : (
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary-800 via-primary-900 to-primary-950 p-6 text-white shadow-card sm:p-8">
            <div className="pointer-events-none absolute -end-12 -top-12 h-44 w-44 rounded-full bg-accent-400/20 blur-3xl" />
            <div className="relative flex h-full flex-col justify-between gap-6">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20">
                  <Landmark size={22} />
                </span>
                <div>
                  <p className="font-display text-base font-bold">{c('about.councilName')}</p>
                  <p className="text-xs text-primary-200">Haa Dhaalu Atoll · Maldives</p>
                </div>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-accent-200">Our island · Our council · Our future</p>
                <p className="mt-2 font-display text-2xl font-bold leading-tight">
                  {c('about.island.title')}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );

  const islandSection = (number: number) => (
    <section key="island" id="our-island">
      <SectionHeader number={number} title={c('about.island.title')} intro={c('about.island.subtitle')} />
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <div className="rounded-3xl border border-ink-100 bg-white p-6 shadow-card sm:p-8">
          <div className="space-y-4 text-[15px] leading-relaxed text-ink-600 sm:text-base">
            {[1, 2, 3].map((n) => {
              const value = c(`about.island.p${n}` as StringKey);
              return value ? (
                <p key={n} className="whitespace-pre-line">
                  {value}
                </p>
              ) : null;
            })}
          </div>
          {islandImage && (
            <img src={islandImage} alt="" loading="lazy" className="mt-6 aspect-[16/9] w-full rounded-2xl object-cover" />
          )}
        </div>
        <aside className="flex flex-col gap-4">
          {highlights.length > 0 && (
            <div className="rounded-3xl border border-ink-100 bg-sand-50/70 p-5 shadow-card">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">{c('about.island.title')}</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {highlights.map((stat) => {
                  const Icon = statIcon(stat.icon);
                  return (
                    <div key={stat.id} className="rounded-2xl border border-ink-100 bg-white p-3.5 shadow-sm">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                        <Icon size={16} />
                      </span>
                      <p className="mt-2 font-display text-xl font-extrabold tracking-tight text-ink-900">
                        {pick(stat.valueEn, stat.valueDv)}
                      </p>
                      <p className="mt-0.5 text-xs font-medium leading-snug text-ink-600">{pick(stat.labelEn, stat.labelDv)}</p>
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => navigate('home')}
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-700 hover:underline"
              >
                {c('about.island.statsCta')}
                <ArrowUpRight size={15} />
              </button>
            </div>
          )}
          {highlights.length === 0 && !islandImage && (
            <div className="rounded-3xl border border-ink-100 bg-gradient-to-br from-primary-50 to-sand-50 p-6 shadow-card">
              <MapPin size={22} className="text-primary-700" />
              <p className="mt-3 font-display text-lg font-bold text-ink-900">Haa Dhaalu Atoll</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-600">South Thiladhunmathi · Northern Maldives</p>
              <button
                type="button"
                onClick={() => navigate('home')}
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-700 hover:underline"
              >
                {c('about.island.statsCta')}
                <ArrowUpRight size={15} />
              </button>
            </div>
          )}
        </aside>
      </div>
    </section>
  );

  const purposeSection = (number: number) => (
    <section key="purpose" id="vision-mission">
      <SectionHeader number={number} title={c('about.purpose.title')} />
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <article className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary-800 via-primary-900 to-primary-950 p-6 text-white shadow-card sm:p-8">
          <div className="pointer-events-none absolute -end-10 -top-10 h-40 w-40 rounded-full bg-accent-400/20 blur-3xl" />
          <div className="relative">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-accent-200 ring-1 ring-white/15">
              <Compass size={22} />
            </span>
            <h3 className="mt-5 font-display text-xl font-bold">{c('about.vision.title')}</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-primary-100">{c('about.vision.body')}</p>
          </div>
        </article>
        <article className="rounded-3xl border border-accent-200 bg-gradient-to-br from-accent-50 via-white to-sand-50 p-6 shadow-card sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-accent-700 shadow-sm ring-1 ring-accent-100">
            <Target size={22} />
          </span>
          <h3 className="mt-5 font-display text-xl font-bold text-ink-900">{c('about.mission.title')}</h3>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-600">{c('about.mission.body')}</p>
        </article>
      </div>
      <div className="mt-8">
        <div className="max-w-3xl">
          <h3 className="font-display text-xl font-bold text-ink-900">{c('about.values.title')}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{c('about.values.intro')}</p>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n, index) => {
            const Icon = VALUE_ICONS[index] ?? ShieldCheck;
            return (
              <article key={n} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                  <Icon size={18} />
                </span>
                <h4 className="mt-3 font-display text-base font-bold text-ink-900">{c(`about.value.${n}.title` as StringKey)}</h4>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{c(`about.value.${n}.body` as StringKey)}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );

  const responsibilitiesSection = (number: number) => (
    <section key="responsibilities" id="responsibilities">
      <SectionHeader number={number} title={c('about.responsibilities.title')} intro={c('about.responsibilities.intro')} />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((n, index) => {
          const Icon = RESPONSIBILITY_ICONS[index] ?? Landmark;
          return (
            <article key={n} className="group rounded-2xl border border-ink-100 bg-white p-5 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-50 text-accent-700 transition-colors group-hover:bg-primary-50 group-hover:text-primary-700">
                <Icon size={20} />
              </span>
              <h3 className="mt-4 font-display text-[17px] font-bold text-ink-900">{c(`about.responsibility.${n}.title` as StringKey)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-500">{c(`about.responsibility.${n}.body` as StringKey)}</p>
            </article>
          );
        })}
      </div>
    </section>
  );

  const councilSection = (number: number) => (
    <section key="council" id="council">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <SectionHeader number={number} title={c('about.council.title')} intro={c('about.council.body')} />
        <button
          type="button"
          onClick={() => navigate('council')}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"
        >
          {c('about.council.cta')}
          <ArrowRight size={15} className="rtl:rotate-180" />
        </button>
      </div>
      {councilTerm && (
        <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-ink-600 shadow-sm ring-1 ring-ink-100">
          <Users size={13} className="text-primary-700" />
          {councilTerm}
        </p>
      )}
      {councilImage && (
        <img src={councilImage} alt="" loading="lazy" className="mt-6 h-56 w-full rounded-3xl object-cover shadow-card sm:h-72" />
      )}
      {councilMembers.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-ink-200 bg-white p-6 text-sm text-ink-500 shadow-card">
          {t('council.empty')}
        </p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {councilMembers.map(({ person, appointment }) => (
            <article key={person.id} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover">
              <div className="flex items-start gap-4">
                <MemberAvatar person={person} />
                <div className="min-w-0">
                  <h3 className="font-display text-[17px] font-bold leading-snug text-ink-900">{pick(person.nameEn, person.nameDv)}</h3>
                  <p className="mt-0.5 text-sm font-semibold text-primary-700">
                    {pick(appointment.positionEn, appointment.positionDv)}
                  </p>
                  {(person.titleEn || person.titleDv) && (
                    <p className="text-xs text-ink-400">{pick(person.titleEn, person.titleDv)}</p>
                  )}
                </div>
              </div>
              {(person.biographyEn || person.biographyDv) && (
                <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-600">{pick(person.biographyEn, person.biographyDv)}</p>
              )}
              {(person.email || person.phone) && (
                <div className="mt-4 space-y-1 border-t border-ink-100 pt-3 text-xs text-ink-500">
                  {person.email && (
                    <p className="flex items-center gap-1.5" dir="ltr">
                      <Mail size={13} /> {person.email}
                    </p>
                  )}
                  {person.phone && (
                    <p className="flex items-center gap-1.5" dir="ltr">
                      <Phone size={13} /> {person.phone}
                    </p>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {activeCommittees.length > 0 && (
        <div className="mt-8 rounded-3xl border border-ink-100 bg-sand-50/70 p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-ink-900">{c('about.council.committeesTitle')}</h3>
              <p className="mt-1 text-sm text-ink-500">{t('committees.subtitle')}</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('committees')}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-primary-700 shadow-card ring-1 ring-ink-100 transition-colors hover:bg-primary-50"
            >
              {c('about.council.committeesCta')}
              <ArrowRight size={14} className="rtl:rotate-180" />
            </button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activeCommittees.slice(0, 6).map((committee) => (
              <button
                key={committee.id}
                type="button"
                onClick={() => navigate('committees')}
                className="group rounded-2xl border border-ink-100 bg-white p-4 text-start shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-card"
              >
                <p className="font-display text-[15px] font-bold leading-snug text-ink-900 group-hover:text-primary-700">
                  {pick(committee.nameEn, committee.nameDv)}
                </p>
                {(committee.descriptionEn || committee.descriptionDv) && (
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-500">
                    {pick(committee.descriptionEn, committee.descriptionDv)}
                  </p>
                )}
                <p className="mt-2.5 text-[11px] font-semibold uppercase tracking-wide text-primary-700">
                  {committee.members.length} {t('committees.membersTitle')}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );

  const secretariatSection = (number: number) => (
    <section key="secretariat" id="secretariat">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <SectionHeader number={number} title={c('about.secretariat.title')} intro={c('about.secretariat.body')} />
        <button
          type="button"
          onClick={() => navigate('structure')}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-primary-700 shadow-card ring-1 ring-ink-100 transition-colors hover:bg-primary-50"
        >
          {c('about.secretariat.cta')}
          <ArrowRight size={15} className="rtl:rotate-180" />
        </button>
      </div>
      {secretariatImage && (
        <img src={secretariatImage} alt="" loading="lazy" className="mt-6 h-56 w-full rounded-3xl object-cover shadow-card sm:h-72" />
      )}

      {secretariatData.heads.length > 0 && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {secretariatData.heads.map(({ group, holder }) => (
            <article key={group.id} className="rounded-2xl border border-primary-100 bg-gradient-to-br from-primary-50 to-white p-5 shadow-card">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-700 ring-1 ring-primary-100">
                <UsersRound size={12} />
                {t('structure.administrativeLeadership')}
              </span>
              <h3 className="mt-3 font-display text-lg font-bold text-ink-900">{pick(group.titleEn, group.titleDv)}</h3>
              <div className="mt-2">
                <GroupHolder holder={holder} vacantLabel={t('structure.vacant')} />
              </div>
            </article>
          ))}
        </div>
      )}

      {secretariatData.departments.length > 0 && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {secretariatData.departments.map((department) => (
            <article key={department.unitId} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-[17px] font-bold leading-snug text-ink-900">
                    {pick(department.nameEn, department.nameDv)}
                  </h3>
                  {(department.descriptionEn || department.descriptionDv) && (
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-500">
                      {pick(department.descriptionEn, department.descriptionDv)}
                    </p>
                  )}
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                  <Building2 size={17} />
                </span>
              </div>
              {department.head && (
                <div className="mt-3 rounded-xl bg-sand-50 px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">
                    {pick(department.head.titleEn, department.head.titleDv)}
                  </p>
                  <div className="mt-1">
                    <GroupHolder holder={department.headHolder} vacantLabel={t('structure.vacant')} />
                  </div>
                </div>
              )}
              <p className="mt-3 text-xs text-ink-500">
                {department.groupCount} {t('structure.groups')} · {department.postCount} {t('structure.posts')}
              </p>
            </article>
          ))}
        </div>
      )}

      {structure && secretariatData.departments.length === 0 && secretariatData.heads.length === 0 && (
        <p className="mt-6 rounded-2xl border border-dashed border-ink-200 bg-white p-5 text-sm text-ink-500 shadow-card">
          {t('structure.empty')}
        </p>
      )}

      {branding &&
        (branding.address.en ||
          branding.address.dv ||
          branding.email ||
          branding.phone ||
          branding.hotline ||
          branding.hours.en ||
          branding.hours.dv) && (
        <div className="mt-4 rounded-3xl border border-ink-100 bg-sand-50/70 p-5 shadow-card sm:p-6">
          <h3 className="font-display text-base font-bold text-ink-900">{t('footer.contact')}</h3>
          <div className="mt-3 grid gap-3 text-sm text-ink-600 sm:grid-cols-2 lg:grid-cols-3">
            {(branding.address.en || branding.address.dv) && (
              <p className="flex items-start gap-2">
                <MapPin size={16} className="mt-0.5 shrink-0 text-primary-700" />
                <span>{pick(branding.address.en, branding.address.dv)}</span>
              </p>
            )}
            {branding.email && (
              <p className="flex items-start gap-2">
                <Mail size={16} className="mt-0.5 shrink-0 text-primary-700" />
                <span dir="ltr">{branding.email}</span>
              </p>
            )}
            {branding.phone && (
              <p className="flex items-start gap-2">
                <Phone size={16} className="mt-0.5 shrink-0 text-primary-700" />
                <a href={`tel:${branding.phone.replace(/[^\d+]/g, '')}`} className="hover:underline">
                  <span dir="ltr">{branding.phone}</span>
                </a>
              </p>
            )}
            {branding.hotline && (
              <p className="flex items-start gap-2">
                <Phone size={16} className="mt-0.5 shrink-0 text-accent-600" />
                <span>
                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-ink-400">
                    {t('footer.hotline')}
                  </span>
                  <a
                    href={`tel:${branding.hotline.replace(/[^\d+]/g, '')}`}
                    className="font-display text-lg font-bold leading-tight text-ink-900 hover:underline"
                  >
                    <span dir="ltr">{branding.hotline}</span>
                  </a>
                </span>
              </p>
            )}
            {(branding.hours.en || branding.hours.dv) && (
              <p className="flex items-start gap-2">
                <Clock3 size={16} className="mt-0.5 shrink-0 text-primary-700" />
                <span>{pick(branding.hours.en, branding.hours.dv)}</span>
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );

  const commitmentSection = (number: number) => (
    <section key="commitment" id="governance">
      <SectionHeader number={number} title={c('about.commitment.title')} />
      <div className="relative mt-6 overflow-hidden rounded-3xl bg-primary-950 p-6 text-white shadow-card sm:p-10">
        {commitmentImage && (
          <img src={commitmentImage} alt="" loading="lazy" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20" />
        )}
        <div className="pointer-events-none absolute -end-16 -top-16 h-64 w-64 rounded-full bg-accent-400/20 blur-3xl" />
        <div className="relative">
          <p className="max-w-4xl text-lg leading-relaxed text-primary-50 sm:text-xl">{c('about.commitment.body')}</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => {
              const point = c(`about.commitment.point.${n}` as StringKey);
              if (!point) return null;
              return (
                <div key={n} className="flex items-center gap-2.5 rounded-2xl bg-white/10 px-3.5 py-3 text-sm font-medium text-white ring-1 ring-white/15 backdrop-blur">
                  <ShieldCheck size={16} className="shrink-0 text-accent-300" />
                  <span>{point}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );

  const linksSection = (number: number) => (
    <section key="links" id="explore-more">
      <SectionHeader number={number} title={c('about.links.title')} />
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => {
          const label = c(`about.link.${n}.label` as StringKey);
          if (!label) return null;
          const href = aboutHref(content, `about.link.${n}.href`);
          return (
            <button
              key={n}
              type="button"
              onClick={() => navigateHref(href)}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-ink-100 bg-white p-4 text-start shadow-card transition-all hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-card-hover"
            >
              <span className="font-display text-sm font-bold leading-snug text-ink-900 group-hover:text-primary-700">{label}</span>
              <ArrowUpRight size={17} className="shrink-0 text-primary-700 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          );
        })}
      </div>
    </section>
  );

  const sectionRenderers: Record<AboutSectionId, (number: number) => ReactNode> = {
    intro: introSection,
    island: islandSection,
    purpose: purposeSection,
    responsibilities: responsibilitiesSection,
    council: councilSection,
    secretariat: secretariatSection,
    commitment: commitmentSection,
    links: linksSection,
  };

  const visibleSections = layout.order.filter((id) => !layout.hidden.includes(id));
  let sectionNumber = 0;

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
      <PageHero page="about" title={c('about.title')} subtitle={c('about.subtitle')} />
      <div className="mt-12 space-y-16 sm:mt-16">
        {visibleSections.map((id) => {
          sectionNumber += 1;
          return sectionRenderers[id](sectionNumber);
        })}
      </div>
    </div>
  );
}

function aboutRawImage(content: PageContent, key: string): string {
  return aboutRawValue(content, key);
}
