import express, { type NextFunction, type Request, type Response } from 'express';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { injectHeadMeta } from './meta';
import { buildHeadMetaForPath } from './share';
import { assertServerConfig, env } from './env';
import { FONT_DIR } from './fonts';
import { LOGO_DIR } from './branding';
import { ATTACHMENT_DIR } from './attachments';
import { MEDIA_DIR } from './media';
import { publicRouter } from './routes/public';
import { adminRouter } from './routes/admin';
import { ApiError } from './validation';
import { ensureRolesAndAdmin } from './authz';
import { ensureNavItems } from './nav';
import { guardAttachment } from './private-files';
import { prisma } from './prisma';

const warnings = assertServerConfig();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (env.isProduction) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "frame-ancestors 'none'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: https://images.pexels.com",
        "media-src 'self' https:",
        "frame-src https://www.youtube-nocookie.com https://player.vimeo.com",
        "connect-src 'self'",
        "form-action 'self'",
      ].join('; ')
    );
  }
  next();
});

app.use(express.json({ limit: '1mb' }));

// An uploaded SVG opened directly must not be able to run script on this origin.
app.use(['/api/logos', '/api/media'], (req, res, next) => {
  if (/\.svg$/i.test(req.path)) res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
  next();
});

// Uploaded font files are content-addressed by a random name, so they can be
// cached forever. Served before the API routers so they bypass JSON handling.
app.use(
  '/api/fonts',
  express.static(FONT_DIR, {
    index: false,
    dotfiles: 'deny',
    immutable: true,
    maxAge: '1y',
  })
);

app.use(
  '/api/logos',
  express.static(LOGO_DIR, {
    index: false,
    dotfiles: 'deny',
    immutable: true,
    maxAge: '1y',
  })
);

app.use(
  '/api/attachments',
  guardAttachment,
  express.static(ATTACHMENT_DIR, {
    index: false,
    dotfiles: 'deny',
    // Short, because a public record can be withdrawn again.
    maxAge: '1h',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  })
);

app.use(
  '/api/media',
  express.static(MEDIA_DIR, {
    index: false,
    dotfiles: 'deny',
    immutable: true,
    maxAge: '1y',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  })
);

// API JSON responses (settings, fonts, navigation, etc.) must never be served
// stale from the browser cache after a CMS change such as restoring a font.
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
  next();
});

app.use('/api/admin', adminRouter);
app.use('/api', publicRouter);

// Unknown API paths should be JSON, not the SPA fallback.
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

const distDir = path.resolve(process.cwd(), 'dist');
if (existsSync(distDir)) {
  const indexFile = path.join(distDir, 'index.html');

  // index.html is sent through here so the site title, description and social
  // share tags reflect the current Site settings (crawlers do not run JS).
  const sendIndex = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const [template, row] = await Promise.all([
        readFile(indexFile, 'utf8'),
        prisma.siteSetting.findUnique({ where: { id: 'site' } }).catch(() => null),
      ]);
      const host = req.get('host') ?? 'localhost';
      const origin = /^[a-z0-9.\-:[\]]+$/i.test(host) ? `${req.protocol}://${host}` : 'http://localhost';
      const meta = await buildHeadMetaForPath(row, origin, req.path);
      const html = injectHeadMeta(template, meta);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(html);
    } catch (error) {
      next(error);
    }
  };

  app.get(['/', '/index.html'], sendIndex);
  app.use(express.static(distDir, { index: false, maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    void sendIndex(req, res, next);
  });
}

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ApiError) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'Request body is not valid JSON.' });
    return;
  }

  const code = (err as { code?: string } | null)?.code;
  if (code === 'P2002') {
    res.status(409).json({ error: 'That reference already exists. Choose a different one.' });
    return;
  }
  if (code === 'P2025') {
    res.status(404).json({ error: 'That record no longer exists.' });
    return;
  }
  if (code === 'P2003') {
    res.status(400).json({ error: 'A related record is missing.' });
    return;
  }
  if (code === 'P2000' || code === 'P2023') {
    res.status(400).json({ error: 'One of the submitted values is not valid.' });
    return;
  }

  const status = (err as { status?: number } | null)?.status;
  if (status && status >= 400 && status < 500) {
    res.status(status).json({ error: status === 413 ? 'The request is too large.' : 'The request could not be read.' });
    return;
  }

  console.error('[api] Unhandled error:', err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

function start(): void {
  const server = app.listen(env.port, env.host, () => {
    const target = (() => {
      try {
        const parsed = new URL(env.databaseUrl);
        return `${parsed.hostname}:${parsed.port || '5432'}${parsed.pathname}`;
      } catch {
        return 'configured database';
      }
    })();

    console.log(`Gazette API listening on http://${env.host}:${env.port}`);
    console.log(`Database: ${target}`);
    console.log(`Serving built site from /dist: ${existsSync(distDir) ? 'yes' : 'no'}`);
    for (const warning of warnings) console.warn(`Warning: ${warning}`);
    void warnAboutDatabaseRole();
  });

  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      server.close(() => void prisma.$disconnect().finally(() => process.exit(0)));
      // Do not wait for ever on a stuck connection.
      setTimeout(() => process.exit(1), 10_000).unref();
    });
  }
}

async function warnAboutDatabaseRole(): Promise<void> {
  const rows = await prisma.$queryRaw<{ rolsuper: boolean }[]>`SELECT rolsuper FROM pg_roles WHERE rolname = current_user`.catch(() => []);
  if (rows[0]?.rolsuper) console.warn('Warning: the database user is a superuser. Use a dedicated, unprivileged role in production.');
}

// Seed roles/permissions and a bootstrap admin before serving traffic. If the
// database is unavailable we still start (and log) so the process can recover.
Promise.all([ensureRolesAndAdmin(), ensureNavItems()])
  .catch((error) => {
    console.error('[bootstrap] Failed to ensure roles, admin user or navigation:', error);
  })
  .finally(start);
