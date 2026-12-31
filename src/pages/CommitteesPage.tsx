import { useLang } from '../lib/i18n';
import type { Committee, CommitteeRole } from '../lib/types';
import { ErrorState } from './LoadingState';
import { PageHero } from '../components/PageHero';

const ROLE_ORDER: CommitteeRole[] = ['chairperson', 'vice_chairperson', 'secretary', 'member'];

export function CommitteesPage({ committees }: { committees: Committee[] }) {
  const { t, pick } = useLang();

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
      <PageHero page="committees" tone="accent" title={t('committees.title')} subtitle={t('committees.subtitle')} />

      {committees.length === 0 ? (
        <div className="mt-8">
          <ErrorState message={t('committees.empty')} />
        </div>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {committees.map((committee) => {
            const sorted = [...committee.members].sort(
              (a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role)
            );
            return (
              <div key={committee.id} className="rounded-2xl border border-ink-100 bg-white p-6 shadow-card">
                <h3 className="font-display text-lg font-bold text-ink-900">{pick(committee.nameEn, committee.nameDv)}</h3>
                {(committee.descriptionEn || committee.descriptionDv) && (
                  <p className="mt-2 text-sm leading-relaxed text-ink-600">
                    {pick(committee.descriptionEn, committee.descriptionDv)}
                  </p>
                )}
                <div className="mt-4 border-t border-ink-100 pt-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                    {t('committees.membersTitle')}
                  </h4>
                  <ul className="mt-3 space-y-2">
                    {sorted.length === 0 ? (
                      <li className="text-sm text-ink-400">—</li>
                    ) : (
                      sorted.map((m) => {
                        const title = pick(m.personTitleEn, m.personTitleDv);
                        const organisation = pick(m.organisationEn, m.organisationDv);
                        const detail = [title, organisation].filter(Boolean).join(' · ');
                        return (
                          <li key={m.id} className="flex items-start justify-between gap-3 text-sm">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-medium text-ink-900">{pick(m.personNameEn, m.personNameDv)}</span>
                                {m.isExternal && (
                                  <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-500">
                                    {t('committees.external')}
                                  </span>
                                )}
                              </div>
                              {detail && <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{detail}</p>}
                            </div>
                            <span className="shrink-0 rounded-full bg-accent-50 px-2.5 py-0.5 text-[11px] font-semibold text-accent-700">
                              {t((`gov.role.${m.role}`) as never)}
                            </span>
                          </li>
                        );
                      })
                    )}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
