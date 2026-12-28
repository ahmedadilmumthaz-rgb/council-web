import { FolderHeart } from 'lucide-react';
import { navigate } from '../lib/router';
import { useLang } from '../lib/i18n';
import type { Service } from '../lib/types';
import { ErrorState } from './LoadingState';
import { PageHero } from '../components/PageHero';

export function ServicesPage({ services }: { services: Service[] }) {
  const { t, pick } = useLang();

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
      <PageHero page="services" title={t('services.title')} subtitle={t('services.subtitle')} />

      {services.length === 0 ? (
        <div className="mt-8">
          <ErrorState message={t('services.empty')} />
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => (
            <button
              key={service.id}
              onClick={() => navigate(`service-${service.id}`)}
              className="group flex flex-col rounded-2xl border border-ink-100 bg-white p-5 text-start shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-50 text-primary-700">
                <FolderHeart size={20} />
              </span>
              <span className="mt-4 font-display text-[17px] font-semibold leading-snug text-ink-900 group-hover:text-primary-700">
                {pick(service.nameEn, service.nameDv)}
              </span>
              {(service.descriptionEn || service.descriptionDv) && (
                <span className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-500">{pick(service.descriptionEn, service.descriptionDv)}</span>
              )}
              {(service.departmentEn || service.departmentDv) && (
                <span className="mt-3 text-xs font-medium text-ink-400">{pick(service.departmentEn, service.departmentDv)}</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
