import { useState } from 'react';
import { ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react';
import { adminApi, errorMessage } from '../../lib/api';
import { useLang } from '../../lib/i18n';
import { navigate } from '../../lib/router';

function readResetToken(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromSearch = params.get('token');
    if (fromSearch) return fromSearch;
  } catch {
    // fall through to the hash form
  }
  const hash = window.location.hash;
  const queryStart = hash.indexOf('?');
  if (queryStart >= 0) {
    try {
      return new URLSearchParams(hash.slice(queryStart + 1)).get('token') ?? '';
    } catch {
      return '';
    }
  }
  return '';
}

const inputClass =
  'w-full rounded-xl border border-ink-200 bg-white px-3 py-2.5 text-sm text-ink-900 shadow-sm transition-colors focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-100';

export function ResetPasswordPage() {
  const { t } = useLang();
  const token = readResetToken();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!token) {
      setError(t('admin.reset.invalidLink'));
      return;
    }
    if (password.length < 12) {
      setError(t('admin.reset.min'));
      return;
    }
    if (password !== confirm) {
      setError(t('admin.reset.mismatch'));
      return;
    }
    setBusy(true);
    try {
      await adminApi.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-3xl border border-ink-100 bg-white p-6 shadow-card sm:p-8">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-50 text-primary-700">
        {done ? <CheckCircle2 size={22} /> : <KeyRound size={22} />}
      </span>
      <h1 className="mt-4 font-display text-xl font-bold text-ink-900">
        {done ? t('admin.reset.successTitle') : t('admin.reset.title')}
      </h1>
      {done ? (
        <>
          <p className="mt-2 text-sm leading-relaxed text-ink-500">{t('admin.reset.success')}</p>
          <button
            type="button"
            onClick={() => navigate('admin')}
            className="mt-6 w-full rounded-full bg-primary-700 px-5 py-3 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800"
          >
            {t('admin.reset.goToSignIn')}
          </button>
        </>
      ) : (
        <>
          <p className="mt-2 text-sm leading-relaxed text-ink-500">{t('admin.reset.body')}</p>
          {!token && (
            <p className="mt-4 rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">
              {t('admin.reset.invalidLink')}
            </p>
          )}
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                {t('admin.reset.password')}
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
                minLength={12}
                dir="ltr"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                {t('admin.reset.confirm')}
              </span>
              <input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                required
                minLength={12}
                dir="ltr"
                className={inputClass}
              />
            </label>
            {error && <p className="text-sm text-danger-600">{error}</p>}
            <button
              type="submit"
              disabled={busy || !token}
              className="w-full rounded-full bg-primary-700 px-5 py-3 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? t('admin.reset.saving') : t('admin.reset.submit')}
            </button>
          </form>
          <button
            type="button"
            onClick={() => navigate('admin')}
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary-700 hover:underline"
          >
            <ArrowLeft size={14} className="rtl:rotate-180" />
            {t('admin.forgot.back')}
          </button>
        </>
      )}
    </div>
  );
}
