import 'dotenv/config';

function readPort(): number {
  const port = Number(process.env.PORT ?? 3001);
  return Number.isFinite(port) && port > 0 ? port : 3001;
}

// Extra browser origins allowed to make admin writes when the site is served
// from another hostname (for example Cloudflare Pages proxying /api to this
// server). Comma-separated absolute origins, e.g. "https://nellaidhoo.gov.mv".
function readTrustedOrigins(): string[] {
  return (process.env.TRUSTED_ORIGINS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => {
      let parsed: URL;
      try {
        parsed = new URL(value);
      } catch {
        throw new Error(`TRUSTED_ORIGINS entry is not a valid origin: ${value}`);
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error(`TRUSTED_ORIGINS entries must be http(s) origins: ${value}`);
      }
      return parsed.origin;
    });
}

export const env = {
  databaseUrl: process.env.DATABASE_URL ?? '',
  adminPassword: process.env.ADMIN_PASSWORD ?? '',
  trustedOrigins: readTrustedOrigins(),
  // Falling back to the admin password keeps local setups simple, but a dedicated
  // secret is strongly recommended (and logged about at startup).
  sessionSecret: process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || '',
  port: readPort(),
  // Local only by default: a reverse proxy is expected to sit in front.
  host: process.env.HOST || '127.0.0.1',
  isProduction: process.env.NODE_ENV === 'production',
};

export function assertServerConfig(): string[] {
  const warnings: string[] = [];

  if (!env.databaseUrl) {
    throw new Error(
      'DATABASE_URL is not set. Copy .env.example to .env and point it at your PostgreSQL database.'
    );
  }
  if (!env.adminPassword) {
    throw new Error(
      'ADMIN_PASSWORD is not set. The CMS at /#/admin cannot be secured without it.'
    );
  }
  // The values shipped in .env.example are public, so never accept them in production.
  if (env.isProduction && [env.adminPassword, env.sessionSecret].some((value) => value.startsWith('change-me'))) {
    throw new Error('Replace the example ADMIN_PASSWORD and SESSION_SECRET before running in production.');
  }
  if (env.isProduction && (process.env.SESSION_SECRET ?? '').length < 32) {
    throw new Error('Set SESSION_SECRET to a random string of at least 32 characters.');
  }
  if (!process.env.SESSION_SECRET) {
    warnings.push(
      'SESSION_SECRET is not set; falling back to ADMIN_PASSWORD. Set a dedicated secret in production.'
    );
  }

  return warnings;
}
