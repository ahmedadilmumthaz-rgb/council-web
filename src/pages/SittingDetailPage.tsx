import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, Clock, FileText, MapPin, User } from 'lucide-react';
import { fetchSitting } from '../lib/api';
import { formatDate } from '../lib/format';
import { navigate } from '../lib/router';
import { useLang } from '../lib/i18n';
import type { Sitting } from '../lib/types';
import { ErrorState, LoadingState } from './LoadingState';

export function SittingDetailPage({ id }: { id: string }) {
  const { t, pick, lang } = useLang();
  const [sitting, setSitting] = useState<Sitting | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchSitting(id)
      .then((row) => {
        if (active) setSitting(row);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (failed) return <ErrorState message={t('sitting.notFound')} />;
  if (!sitting) return <LoadingState label={t('loading.default')} />;

  const agenda = sitting.agendaItems.filter((a) => a.isPublic);

  return (
    <div className="mx-auto max-w-4xl animate-fade-up px-4 py-10 sm:px-6">
      <button
        onClick={() => navigate('sittings')}
        className="mb-6 flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-primary-700"
      >
        <ArrowLeft size={16} className="rtl:rotate-180" />
        {t('sitting.back')}
      </button>

      <article className="rounded-3xl border border-ink-100 bg-white p-8 shadow-card sm:p-10">
        <header>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-ink-400">
            <span className="rounded-lg bg-ink-50 px-2 py-0.5 text-ink-600">{sitting.reference}</span>
            <span>{t((`gov.body.${sitting.body}`) as never)}</span>
            <span className="rounded-full bg-primary-50 px-2.5 py-0.5 text-[10px] font-semibold text-primary-700">
              {t((`gov.sittingStatus.${sitting.status}`) as never)}
            </span>
          </div>
          <h1 className="mt-4 font-title text-3xl font-extrabold tracking-tight text-ink-900">{pick(sitting.titleEn, sitting.titleDv)}</h1>

          <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl bg-sand-100 p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-ink-400">{t('sitting.details')}</dt>
              <dd className="mt-1 flex items-center gap-1.5 font-display font-semibold text-ink-900">
                <CalendarDays size={15} />
                {formatDate(sitting.date, lang)}
              </dd>
            </div>
            {sitting.startTime && (
              <div className="rounded-2xl bg-sand-100 p-4">
                <dt className="text-xs font-medium uppercase tracking-wide text-ink-400">{t('admin.sittings.field.startTime')}</dt>
                <dd className="mt-1 flex items-center gap-1.5 font-display font-semibold text-ink-900">
                  <Clock size={15} />
                  {sitting.startTime}
                  {sitting.endTime ? ` – ${sitting.endTime}` : ''}
                </dd>
              </div>
            )}
            {sitting.venue && (
              <div className="rounded-2xl bg-sand-100 p-4">
                <dt className="text-xs font-medium uppercase tracking-wide text-ink-400">{t('sitting.venue')}</dt>
                <dd className="mt-1 flex items-center gap-1.5 font-display font-semibold text-ink-900">
                  <MapPin size={15} />
                  {sitting.venue}
                </dd>
              </div>
            )}
            {(sitting.presidingPersonNameEn || sitting.presidingPersonNameDv) && (
              <div className="rounded-2xl bg-sand-100 p-4">
                <dt className="text-xs font-medium uppercase tracking-wide text-ink-400">{t('sitting.presiding')}</dt>
                <dd className="mt-1 flex items-center gap-1.5 font-display font-semibold text-ink-900">
                  <User size={15} />
                  {pick(sitting.presidingPersonNameEn ?? '', sitting.presidingPersonNameDv ?? '')}
                </dd>
              </div>
            )}
          </dl>
        </header>

        {(sitting.descriptionEn || sitting.descriptionDv) && (
          <p className="mt-6 rounded-2xl bg-primary-50 p-5 text-sm leading-relaxed text-primary-900">
            {pick(sitting.descriptionEn, sitting.descriptionDv)}
          </p>
        )}

        {agenda.length > 0 && (
          <section className="mt-8">
            <h2 className="text-lg font-bold text-ink-900">{t('sitting.agenda')}</h2>
            <ol className="mt-4 space-y-3">
              {agenda.map((item, index) => (
                <li key={item.id} className="rounded-2xl border border-ink-100 p-4">
                  <p className="font-semibold text-ink-900">
                    {index + 1}. {pick(item.titleEn, item.titleDv)}
                  </p>
                  {(item.descriptionEn || item.descriptionDv) && (
                    <p className="mt-1 text-sm text-ink-600">{pick(item.descriptionEn, item.descriptionDv)}</p>
                  )}
                  {(item.outcomeEn || item.outcomeDv) && (
                    <p className="mt-2 rounded-xl bg-success-50 px-3 py-2 text-sm text-success-700">
                      {t('admin.sittings.agenda.field.outcome')}: {pick(item.outcomeEn, item.outcomeDv)}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}

        {sitting.attendance.length > 0 && (
          <section className="mt-8">
            <h2 className="text-lg font-bold text-ink-900">{t('sitting.attendance')}</h2>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {sitting.attendance.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-ink-100 px-4 py-2.5">
                  <span className="text-sm font-medium text-ink-900">{pick(a.personNameEn, a.personNameDv)}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${a.status === 'present' ? 'bg-success-50 text-success-700' : 'bg-ink-100 text-ink-500'}`}>
                    {t((`gov.attendance.${a.status}`) as never)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {sitting.attachments.length > 0 && (
          <section className="mt-8">
            <h2 className="text-lg font-bold text-ink-900">{t('sitting.documents')}</h2>
            <ul className="mt-4 space-y-2">
              {sitting.attachments.map((file) => (
                <li key={file.id}>
                  <a href={file.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl border border-ink-100 px-4 py-2.5 text-sm font-medium text-primary-700 hover:bg-primary-50">
                    <FileText size={15} />
                    {file.name}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {(sitting.minutesEn || sitting.minutesDv) && (
          <section className="mt-8">
            <h2 className="text-lg font-bold text-ink-900">{t('sitting.minutes')}</h2>
            <pre className="mt-4 whitespace-pre-wrap rounded-2xl border border-ink-100 bg-white p-5 font-sans text-[15px] leading-relaxed text-ink-700">
              {pick(sitting.minutesEn, sitting.minutesDv)}
            </pre>
          </section>
        )}
      </article>
    </div>
  );
}
