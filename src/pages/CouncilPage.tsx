import { useMemo, useState } from 'react';
import { Landmark, Mail, Phone } from 'lucide-react';
import { useLang } from '../lib/i18n';
import type { GovernanceBody, Person } from '../lib/types';
import { ErrorState } from './LoadingState';
import { PageHero } from '../components/PageHero';

export function CouncilPage({ people }: { people: Person[] }) {
  const { t, pick } = useLang();
  const [body, setBody] = useState<GovernanceBody>('council');

  const members = useMemo(() => {
    return people
      .filter((p) => p.isActive && p.appointments.some((a) => a.body === body && a.isCurrent))
      .map((p) => ({ person: p, appointment: p.appointments.find((a) => a.body === body && a.isCurrent)! }))
      .sort((a, b) => a.appointment.sortOrder - b.appointment.sortOrder);
  }, [people, body]);

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
      <PageHero page="council" title={t('council.title')} subtitle={t('council.subtitle')}>
        <div className="mt-8 flex flex-wrap gap-2">
          {(['council', 'wdc', 'staff'] as const).map((value) => (
            <button
              key={value}
              onClick={() => setBody(value)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
                body === value ? 'bg-white text-primary-800 shadow-card' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {t((`council.tab.${value}`) as never)}
            </button>
          ))}
        </div>
      </PageHero>

      {members.length === 0 ? (
        <div className="mt-8">
          <ErrorState message={t('council.empty')} />
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {members.map(({ person, appointment }) => (
            <div
              key={person.id}
              className="rounded-2xl border border-ink-100 bg-white p-6 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
            >
              {person.photoUrl ? (
                <img src={person.photoUrl} alt="" loading="lazy" className="h-24 w-24 rounded-2xl object-cover" />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-700">
                  <Landmark size={20} />
                </div>
              )}
              <h3 className="mt-4 font-display text-lg font-bold text-ink-900">{pick(person.nameEn, person.nameDv)}</h3>
              <p className="mt-1 text-sm font-medium text-primary-700">{pick(appointment.positionEn, appointment.positionDv)}</p>
              {(person.titleEn || person.titleDv) && (
                <p className="text-xs text-ink-400">{pick(person.titleEn, person.titleDv)}</p>
              )}
              {(person.biographyEn || person.biographyDv) && (
                <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-600">
                  {pick(person.biographyEn, person.biographyDv)}
                </p>
              )}
              {(person.email || person.phone) && (
                <div className="mt-4 space-y-1 border-t border-ink-100 pt-3 text-xs text-ink-500">
                  {person.email && (
                    <p className="flex items-center gap-1.5" dir="ltr">
                      <Mail size={13} />
                      {person.email}
                    </p>
                  )}
                  {person.phone && (
                    <p className="flex items-center gap-1.5" dir="ltr">
                      <Phone size={13} />
                      {person.phone}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
