import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, ExternalLink, Mail, Phone } from 'lucide-react';
import { fetchService } from '../lib/api';
import { navigate } from '../lib/router';
import { useLang } from '../lib/i18n';
import type { Service } from '../lib/types';
import { ErrorState, LoadingState } from './LoadingState';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-bold text-ink-900">{title}</h2>
      <div className="mt-3 rounded-2xl border border-ink-100 bg-white p-5 text-sm leading-relaxed text-ink-700">{children}</div>
    </section>
  );
}

export function ServiceDetailPage({ id }: { id: string }) {
  const { t, pick } = useLang();
  const [service, setService] = useState<Service | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchService(id)
      .then((row) => {
        if (active) setService(row);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (failed) return <ErrorState message={t('services.notFound')} />;
  if (!service) return <LoadingState label={t('loading.default')} />;

  return (
    <div className="mx-auto max-w-4xl animate-fade-up px-4 py-10 sm:px-6">
      <button
        onClick={() => navigate('services')}
        className="mb-6 flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-primary-700"
      >
        <ArrowLeft size={16} className="rtl:rotate-180" />
        {t('services.back')}
      </button>

      <article className="rounded-3xl border border-ink-100 bg-white p-8 shadow-card sm:p-10">
        <header>
          <h1 className="font-title text-3xl font-extrabold tracking-tight text-ink-900">{pick(service.nameEn, service.nameDv)}</h1>
          {(service.departmentEn || service.departmentDv) && (
            <p className="mt-2 text-sm text-ink-500">{t('services.department')}: {pick(service.departmentEn, service.departmentDv)}</p>
          )}
        </header>

        {(service.descriptionEn || service.descriptionDv) && (
          <p className="mt-6 rounded-2xl bg-primary-50 p-5 text-sm leading-relaxed text-primary-900">
            {pick(service.descriptionEn, service.descriptionDv)}
          </p>
        )}

        {(service.eligibilityEn || service.eligibilityDv) && (
          <Section title={t('services.eligibility')}>
            <pre className="whitespace-pre-wrap font-body">{pick(service.eligibilityEn, service.eligibilityDv)}</pre>
          </Section>
        )}

        {(service.requiredDocumentsEn || service.requiredDocumentsDv) && (
          <Section title={t('services.requiredDocuments')}>
            <pre className="whitespace-pre-wrap font-body">{pick(service.requiredDocumentsEn, service.requiredDocumentsDv)}</pre>
          </Section>
        )}

        {(service.procedureEn || service.procedureDv) && (
          <Section title={t('services.procedure')}>
            <pre className="whitespace-pre-wrap font-body">{pick(service.procedureEn, service.procedureDv)}</pre>
          </Section>
        )}

        {(service.feesEn || service.feesDv) && (
          <Section title={t('services.fees')}>
            {pick(service.feesEn, service.feesDv)}
          </Section>
        )}

        {(service.processingTimeEn || service.processingTimeDv) && (
          <Section title={t('services.processingTime')}>
            {pick(service.processingTimeEn, service.processingTimeDv)}
          </Section>
        )}

        {(service.contactEmail || service.contactPhone) && (
          <Section title={t('services.contact')}>
            <div className="space-y-2">
              {service.contactEmail && <p className="flex items-center gap-2" dir="ltr"><Mail size={15} />{service.contactEmail}</p>}
              {service.contactPhone && <p className="flex items-center gap-2" dir="ltr"><Phone size={15} />{service.contactPhone}</p>}
            </div>
          </Section>
        )}

        {service.onlineUrl && (
          <a
            href={service.onlineUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-primary-700 px-6 py-3 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"
          >
            <ExternalLink size={15} />
            {t('services.applyOnline')}
          </a>
        )}
      </article>
    </div>
  );
}
