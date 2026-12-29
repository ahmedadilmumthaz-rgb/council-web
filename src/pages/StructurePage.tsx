import { useEffect, useState } from 'react';
import { fetchStructure } from '../lib/api';
import { useLang } from '../lib/i18n';
import { OrganisationChart } from '../components/OrganisationChart';
import { PageHero } from '../components/PageHero';
import type { OrgChartData } from '../lib/types';
import { ErrorState, LoadingState } from './LoadingState';

export function StructurePage() {
  const { t, pick } = useLang();
  const [data, setData] = useState<OrgChartData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchStructure()
      .then((result) => {
        if (active) setData(result);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const customTitle = data ? pick(data.titleEn, data.titleDv) : '';
  const title = customTitle || t('structure.title');

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-4 py-10 sm:px-6">
      <PageHero page="structure" title={title} subtitle={t('structure.subtitle')} />

      {failed ? (
        <div className="mt-8">
          <ErrorState message={t('error.load')} />
        </div>
      ) : !data ? (
        <div className="mt-8">
          <LoadingState label={t('loading.default')} />
        </div>
      ) : data.units.length === 0 && data.positions.length === 0 ? (
        <div className="mt-8">
          <ErrorState message={t('structure.empty')} />
        </div>
      ) : (
        <OrganisationChart data={data} />
      )}
    </div>
  );
}
