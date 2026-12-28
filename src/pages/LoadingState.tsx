import { LoaderCircle } from 'lucide-react';
import { useLang } from '../lib/i18n';

export function LoadingState({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-32 text-ink-500">
      <LoaderCircle size={22} className="animate-spin" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  const { t } = useLang();
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center">
      <p className="font-display text-2xl font-bold text-ink-900">{t('error.title')}</p>
      <p className="mt-3 text-sm leading-relaxed text-ink-600">{message}</p>
    </div>
  );
}
