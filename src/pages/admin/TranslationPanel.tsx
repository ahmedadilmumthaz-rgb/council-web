import { useEffect, useState } from 'react';
import { Languages, Loader2, Save, Trash2 } from 'lucide-react';
import { Field, inputClass } from '../../components/admin/Fields';
import { adminApi, errorMessage } from '../../lib/api';
import type { TranslationCoverage, TranslationProvider, TranslationSettings } from '../../lib/types';

const PROVIDERS: { value: TranslationProvider; label: string; hint: string }[] = [
  {
    value: 'gemini',
    label: 'Google AI Studio (Gemini)',
    hint: 'Use an API key created in Google AI Studio (aistudio.google.com/apikey) — not a Google Cloud Console key. Calls the Gemini Interactions API; the default model is gemini-3.5-flash-lite.',
  },
  {
    value: 'google',
    label: 'Google Cloud Translation (Cloud Console key)',
    hint: 'API key from Google Cloud Console with the Cloud Translation API enabled. This is a different product from Google AI Studio; for a Google AI Studio key choose “Google AI Studio (Gemini)” above.',
  },
  {
    value: 'openai',
    label: 'OpenAI',
    hint: 'API key from platform.openai.com. Uses the Chat Completions API.',
  },
  {
    value: 'anthropic',
    label: 'Anthropic (Claude)',
    hint: 'API key from console.anthropic.com. Uses the Messages API.',
  },
  {
    value: 'openrouter',
    label: 'OpenRouter',
    hint: 'API key from openrouter.ai/keys. Model names look like provider/model, for example openai/gpt-4o-mini.',
  },
];

export function TranslationPanel() {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<TranslationSettings | null>(null);
  const [provider, setProvider] = useState<TranslationProvider>('gemini');
  const [model, setModel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [testBusy, setTestBusy] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const [coverage, setCoverage] = useState<TranslationCoverage | null>(null);

  useEffect(() => {
    let active = true;
    adminApi.dashboard
      .coverage()
      .then((result) => {
        if (active) setCoverage(result);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    adminApi.translation
      .get()
      .then((next) => {
        if (!active) return;
        setSettings(next);
        setProvider(next.provider);
        setModel(next.model);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const save = async (clearKey = false) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    setTestResult(null);
    setTestError(null);
    try {
      const key = apiKey.trim();
      const next = await adminApi.translation.save({
        provider,
        model: model.trim(),
        ...(clearKey ? { clearKey: true } : key ? { apiKey: key } : {}),
      });
      setSettings(next);
      setProvider(next.provider);
      setModel(next.model);
      setApiKey('');
      setNotice(clearKey ? 'Translation API key removed.' : 'Translation settings saved.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setTestBusy(true);
    setTestError(null);
    setTestResult(null);
    try {
      const result = await adminApi.translation.translate({
        text: 'This is a translation test.',
        from: 'en',
        to: 'dv',
      });
      setTestResult(result.text);
    } catch (err) {
      setTestError(errorMessage(err));
    } finally {
      setTestBusy(false);
    }
  };

  if (loading) {
    return <p className="mt-6 text-sm text-ink-500">Loading translation settings…</p>;
  }

  const providerInfo = PROVIDERS.find((item) => item.value === provider) ?? PROVIDERS[0];
  const defaultModel = settings?.defaultModels?.[provider] ?? '';

  return (
    <section className="mt-6 space-y-4">
      <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
            <Languages size={18} />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-ink-900">AI translation</h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-500">
              Connect your own translation provider so editors can translate Dhivehi and English fields with one
              click. Hover an input and use the translate icon on the right of English fields or the left of Dhivehi
              fields. The API key is stored encrypted on the server and is never shown again after saving. Only Super
              Administrators can see this tab.
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <h3 className="font-display text-base font-bold text-ink-900">Provider & key (BYOK)</h3>
        <div className="mt-4 space-y-4">
          <Field label="Provider" hint={providerInfo.hint}>
            <select
              value={provider}
              onChange={(e) => {
                setProvider(e.target.value as TranslationProvider);
                setNotice(null);
                setError(null);
              }}
              className={`${inputClass} appearance-none`}
            >
              {PROVIDERS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label="Model"
            hint={
              provider === 'google'
                ? 'Google Cloud Translation chooses the model automatically.'
                : `Leave blank to use the default${defaultModel ? ` (${defaultModel})` : ''}. Enter a model name your provider account can use.`
            }
          >
            <input
              dir="ltr"
              value={provider === 'google' ? '' : model}
              disabled={provider === 'google'}
              onChange={(e) => setModel(e.target.value)}
              placeholder={provider === 'google' ? 'Not used' : defaultModel || 'Default model'}
              className={inputClass}
            />
          </Field>

          <Field
            label="API key"
            hint="The key is encrypted with the server's session secret. If SESSION_SECRET is changed, the saved key must be entered again."
          >
            <input
              dir="ltr"
              type="password"
              autoComplete="new-password"
              spellCheck={false}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={
                settings?.hasKey
                  ? `Saved${settings.keyHint ? ` (ending in ${settings.keyHint})` : ''} — leave blank to keep`
                  : 'Paste your API key'
              }
              className={inputClass}
            />
          </Field>

          {settings?.keyUnreadable && (
            <p className="rounded-xl border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-800">
              The saved key can no longer be read (the session secret probably changed). Enter the API key again and
              save.
            </p>
          )}

          {error && (
            <p className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700">{error}</p>
          )}
          {notice && !error && (
            <p className="rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-sm text-success-700">{notice}</p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => save(false)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-800 disabled:opacity-60"
            >
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              Save translation settings
            </button>
            {settings?.hasKey && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Remove the saved translation API key?')) void save(true);
                }}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-danger-700 ring-1 ring-danger-200 transition-colors hover:bg-danger-50 disabled:opacity-60"
              >
                <Trash2 size={15} />
                Remove saved key
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <h3 className="font-display text-base font-bold text-ink-900">Test the connection</h3>
        <p className="mt-1 text-sm text-ink-500">
          Sends “This is a translation test.” from English to Dhivehi using the saved settings.
        </p>
        <div className="mt-4">
          <button
            type="button"
            onClick={test}
            disabled={testBusy || !settings?.hasKey}
            title={!settings?.hasKey ? 'Save an API key first' : undefined}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-primary-700 ring-1 ring-primary-200 transition-colors hover:bg-primary-50 disabled:opacity-50"
          >
            {testBusy && <Loader2 size={15} className="animate-spin" />}
            Test translation
          </button>
        </div>
        {testError && (
          <p className="mt-3 rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700">
            {testError}
          </p>
        )}
        {testResult && (
          <div className="mt-3 rounded-xl border border-success-200 bg-success-50 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-success-700">Result (Dhivehi)</p>
            <p dir="rtl" className="mt-1 text-base leading-relaxed text-ink-900">
              {testResult}
            </p>
          </div>
        )}
      </div>

      {coverage && (
        <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
          <h3 className="font-display text-base font-bold text-ink-900">Translation status</h3>
          <p className="mt-1 text-sm text-ink-500">
            Calculated from the current content across the CMS. A field counts as complete in a language when that language
            is filled in.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {(['en', 'dv'] as const).map((lang) => {
              const value = lang === 'en' ? coverage.enPercent : coverage.dvPercent;
              const count = lang === 'en' ? coverage.en : coverage.dv;
              return (
                <div key={lang}>
                  <div className="flex items-center justify-between text-xs font-semibold text-ink-600">
                    <span>{lang === 'en' ? 'English' : 'Dhivehi'}</span>
                    <span>
                      {value}% complete ({count}/{coverage.total})
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-ink-100">
                    <div
                      className={`h-full rounded-full ${lang === 'en' ? 'bg-primary-600' : 'bg-accent-500'}`}
                      style={{ width: `${value}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[460px] text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-start text-[11px] uppercase tracking-wide text-ink-400">
                  <th className="py-2 pe-3 text-start font-semibold">Section</th>
                  <th className="py-2 pe-3 text-start font-semibold">Fields</th>
                  <th className="py-2 pe-3 text-start font-semibold">English</th>
                  <th className="py-2 text-start font-semibold">Dhivehi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {coverage.modules.map((module) => (
                  <tr key={module.key}>
                    <td className="py-2 pe-3 font-medium text-ink-800">{module.label}</td>
                    <td className="py-2 pe-3 text-ink-500">{module.total}</td>
                    <td className="py-2 pe-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-ink-100">
                          <div className="h-full rounded-full bg-primary-600" style={{ width: `${module.enPercent}%` }} />
                        </div>
                        <span className="text-xs text-ink-600">{module.enPercent}%</span>
                      </div>
                    </td>
                    <td className="py-2">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-ink-100">
                          <div className="h-full rounded-full bg-accent-500" style={{ width: `${module.dvPercent}%` }} />
                        </div>
                        <span className={`text-xs ${module.dvPercent < 100 ? 'font-semibold text-warning-700' : 'text-ink-600'}`}>
                          {module.dvPercent}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
