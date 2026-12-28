import { useEffect, useState } from 'react';
import { fetchStructure } from '../lib/api';
import { useLang } from '../lib/i18n';
import type { OrgUnit } from '../lib/types';
import { ErrorState, LoadingState } from './LoadingState';

export function StructurePage() {
  const { t } = useLang();
  const [units, setUnits] = useState<OrgUnit[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchStructure()
      .then((rows) => {
        if (active) setUnits(rows);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (failed) return <ErrorState message={t('error.load')} />;
  if (!units) return <LoadingState label={t('loading.default')} />;

  return (
    <div className="mx-auto max-w-4xl animate-fade-up px-4 py-10 sm:px-6">
      <h1 className="font-title text-3xl font-extrabold tracking-tight text-ink-900">{t('structure.title')}</h1>
      <p className="mt-2 text-sm text-ink-500">{t('structure.subtitle')}</p>
      {units.length === 0 ? (
        <div className="mt-8">
          <ErrorState message={t('structure.empty')} />
        </div>
      ) : (
        <div className="mt-8">
          <Branch units={units} parentId={null} />
        </div>
      )}
    </div>
  );
}

function Branch({ units, parentId }: { units: OrgUnit[]; parentId: string | null }) {
  const { pick } = useLang();
  const children = units.filter((unit) => unit.parentId === parentId);
  if (children.length === 0) return null;

  return (
    <ul className={parentId ? 'ms-4 mt-3 space-y-3 border-s-2 border-primary-100 ps-4' : 'space-y-3'}>
      {children.map((unit) => (
        <li key={unit.id}>
          <div className="rounded-2xl border border-ink-100 bg-white px-5 py-3 shadow-card">
            <p className="font-semibold text-ink-900">{pick(unit.nameEn, unit.nameDv)}</p>
            {(unit.roleEn || unit.roleDv) && <p className="text-sm text-primary-700">{pick(unit.roleEn, unit.roleDv)}</p>}
          </div>
          <Branch units={units} parentId={unit.id} />
        </li>
      ))}
    </ul>
  );
}
