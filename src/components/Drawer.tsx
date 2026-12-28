import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { useLang } from '../lib/i18n';

export function Drawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const { t } = useLang();
  const panelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (open) {
      document.addEventListener('keydown', onKey);
      document.body.style.overflow = 'hidden';
      panelRef.current?.focus();
    }
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        className="absolute inset-0 animate-fade-in bg-ink-900/50 backdrop-blur-sm"
        onClick={onClose}
        aria-label={t('comment.close')}
      />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="relative flex h-full w-full max-w-2xl animate-slide-in flex-col rounded-l-3xl bg-sand-50 shadow-card-hover focus:outline-none rtl:rounded-l-none rtl:rounded-r-3xl"
      >
        <header className="flex items-start justify-between gap-4 rounded-tl-3xl bg-gradient-to-br from-primary-800 to-primary-950 px-6 py-5 text-white rtl:rounded-tl-none rtl:rounded-tr-3xl">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-primary-200">
              {t('comment.kicker')}
            </p>
            <h2 className="mt-1 font-display text-xl font-bold leading-snug">{title}</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 transition-colors hover:bg-white/10"
            aria-label={t('comment.close')}
          >
            <X size={20} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-6">{children}</div>
      </aside>
    </div>
  );
}
