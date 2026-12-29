// Translation provider adapters for the admin's BYOK translation feature.
// Each provider is called directly from the server so API keys never reach the
// browser. Only the Dhivehi ↔ English pair is used by the CMS.

export const TRANSLATION_PROVIDERS = ['google', 'openai', 'anthropic', 'openrouter', 'gemini'] as const;
export type TranslationProvider = (typeof TRANSLATION_PROVIDERS)[number];

export const TRANSLATION_LANGUAGES = ['en', 'dv'] as const;
export type TranslationLanguage = (typeof TRANSLATION_LANGUAGES)[number];

export const MAX_TRANSLATION_CHARS = 8000;

export const DEFAULT_TRANSLATION_MODELS: Record<TranslationProvider, string> = {
  google: '',
  openai: 'gpt-4o-mini',
  anthropic: 'claude-3-5-haiku-latest',
  openrouter: 'openai/gpt-4o-mini',
  gemini: 'gemini-3.5-flash-lite',
};

export class TranslationError extends Error {}

export interface TranslationConfig {
  provider: TranslationProvider;
  apiKey: string;
  model?: string | null;
}

const LANGUAGE_NAMES: Record<TranslationLanguage, string> = {
  en: 'English',
  dv: 'Dhivehi (Thaana script)',
};

function instruction(from: TranslationLanguage, to: TranslationLanguage): string {
  return [
    'You are a professional translator for Nellaidhoo Council in the Maldives.',
    `Translate the user's text from ${LANGUAGE_NAMES[from]} to ${LANGUAGE_NAMES[to]}.`,
    'Preserve line breaks, punctuation, numbers, dates, links and formatting exactly.',
    'Do not add explanations, notes, quotes or extra text. Return only the translation.',
    'If the text is already in the target language, return it unchanged.',
  ].join(' ');
}

function errorDetail(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const record = data as Record<string, unknown>;
  const error = record.error;
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object') {
    const message = (error as Record<string, unknown>).message;
    if (typeof message === 'string') return message;
  }
  if (typeof record.message === 'string') return record.message;
  return '';
}

async function providerFetch(url: string, init: RequestInit, apiKey: string): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: AbortSignal.timeout(45_000) });
  } catch (error) {
    const name = (error as { name?: string } | null)?.name;
    if (name === 'TimeoutError' || name === 'AbortError') {
      throw new TranslationError('The translation provider did not respond in time. Try again.');
    }
    throw new TranslationError('Could not reach the translation provider. Check the server internet connection.');
  }

  const raw = await response.text();
  let data: unknown = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    // Non-JSON error page; handled below.
  }

  if (!response.ok) {
    let detail = errorDetail(data).split(apiKey).join('***').replace(/\s+/g, ' ').trim().slice(0, 240);
    if (!detail) detail = `HTTP ${response.status}`;
    if (response.status === 401 || response.status === 403) {
      throw new TranslationError('The translation provider rejected the API key. Check it under Admin → Translation.');
    }
    if (response.status === 429) {
      throw new TranslationError('The translation provider is rate-limiting requests. Try again shortly.');
    }
    if (response.status === 404) {
      throw new TranslationError(`The translation model was not found. Check the model name. (${detail})`);
    }
    throw new TranslationError(`The translation provider returned an error: ${detail}`);
  }

  return data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
}

async function googleTranslate(text: string, from: TranslationLanguage, to: TranslationLanguage, apiKey: string): Promise<string> {
  const url = `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`;
  const data = await providerFetch(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: text, source: from, target: to, format: 'text' }),
    },
    apiKey
  );
  // Translation v2 wraps the list in a "data" object: { data: { translations: [...] } }.
  const payload = data.data && typeof data.data === 'object' ? (data.data as { translations?: unknown }) : data;
  const translations = Array.isArray(payload.translations)
    ? (payload.translations as Array<{ translatedText?: unknown }>)
    : [];
  return translations.map((item) => (typeof item.translatedText === 'string' ? item.translatedText : '')).join('');
}

async function chatCompletion(
  url: string,
  apiKey: string,
  model: string,
  system: string,
  text: string,
  extraHeaders: Record<string, string> = {}
): Promise<string> {
  const data = await providerFetch(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}`, ...extraHeaders },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: text },
        ],
      }),
    },
    apiKey
  );
  const choices = Array.isArray(data.choices) ? (data.choices as Array<{ message?: { content?: unknown } }>) : [];
  const content = choices[0]?.message?.content;
  return typeof content === 'string' ? content : '';
}

async function anthropicTranslate(
  text: string,
  from: TranslationLanguage,
  to: TranslationLanguage,
  apiKey: string,
  model: string
): Promise<string> {
  const data = await providerFetch(
    'https://api.anthropic.com/v1/messages',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: Math.min(8192, Math.max(1024, Math.ceil(text.length * 1.5))),
        temperature: 0.2,
        system: instruction(from, to),
        messages: [{ role: 'user', content: text }],
      }),
    },
    apiKey
  );
  const blocks = Array.isArray(data.content) ? (data.content as Array<{ type?: unknown; text?: unknown }>) : [];
  return blocks
    .filter((block) => block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text as string)
    .join('');
}

// Google AI Studio (Gemini API) — uses the Interactions API and an AI Studio
// key (x-goog-api-key), not a Google Cloud Console service-account/key setup.
async function geminiTranslate(
  text: string,
  from: TranslationLanguage,
  to: TranslationLanguage,
  apiKey: string,
  model: string
): Promise<string> {
  const data = await providerFetch(
    'https://generativelanguage.googleapis.com/v1beta/interactions',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        model,
        input: `${instruction(from, to)}\n\nText to translate:\n${text}`,
        // Translation text is not chat history; do not keep it in Google's logs.
        store: false,
      }),
    },
    apiKey
  );
  if (typeof data.status === 'string' && data.status !== 'completed') {
    throw new TranslationError(
      `The translation provider returned an error: ${errorDetail(data) || `status ${data.status}`}`
    );
  }
  if (typeof data.output_text === 'string' && data.output_text.trim()) return data.output_text;
  const steps = Array.isArray(data.steps) ? (data.steps as Array<{ type?: unknown; content?: unknown }>) : [];
  const parts: string[] = [];
  for (const step of steps) {
    if (step.type !== 'model_output' || !Array.isArray(step.content)) continue;
    for (const block of step.content as Array<{ type?: unknown; text?: unknown }>) {
      if (block.type === 'text' && typeof block.text === 'string') parts.push(block.text);
    }
  }
  return parts.join('');
}

export async function translateText(
  text: string,
  from: TranslationLanguage,
  to: TranslationLanguage,
  config: TranslationConfig
): Promise<string> {
  const input = text.trim();
  if (!input) throw new TranslationError('There is no text to translate.');
  const model = (config.model ?? '').trim() || DEFAULT_TRANSLATION_MODELS[config.provider];

  let result: string;
  switch (config.provider) {
    case 'google':
      result = await googleTranslate(input, from, to, config.apiKey);
      break;
    case 'openai':
      result = await chatCompletion(
        'https://api.openai.com/v1/chat/completions',
        config.apiKey,
        model,
        instruction(from, to),
        input
      );
      break;
    case 'openrouter':
      result = await chatCompletion(
        'https://openrouter.ai/api/v1/chat/completions',
        config.apiKey,
        model,
        instruction(from, to),
        input,
        { 'X-Title': 'Nellaidhoo Council CMS' }
      );
      break;
    case 'anthropic':
      result = await anthropicTranslate(input, from, to, config.apiKey, model);
      break;
    case 'gemini':
      result = await geminiTranslate(input, from, to, config.apiKey, model);
      break;
    default:
      throw new TranslationError('Unsupported translation provider.');
  }

  const output = result.trim();
  if (!output) throw new TranslationError('The translation provider returned an empty result.');
  return output;
}
