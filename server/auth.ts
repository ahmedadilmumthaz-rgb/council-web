import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from './env';
import { prisma } from './prisma';

export const COOKIE_NAME = 'gazette_admin';
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 10;

export interface AuthedUser {
  id: string;
  username: string;
  displayName: string;
  roleKey: string | null;
  roleName: string | null;
  permissions: string[];
}

export function readCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;

  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    if (key !== name) continue;
    try {
      return decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

function signature(payload: string): string {
  return createHmac('sha256', env.sessionSecret).update(payload).digest('base64url');
}

/** Changes with the password, so a password change ends older sessions. */
const passwordStamp = (passwordHash: string) => signature(`stamp.${passwordHash}`).slice(0, 16);

export function createSessionToken(userId: string, passwordHash: string): string {
  const expires = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `v3.${userId}.${expires}.${passwordStamp(passwordHash)}`;
  return `${payload}.${signature(payload)}`;
}

function readSession(token: string | null): { userId: string; stamp: string } | null {
  if (!token) return null;

  const parts = token.split('.');
  if (parts.length !== 5) return null;

  const [version, userId, expiresRaw, stamp, provided] = parts;
  if (version !== 'v3' || !userId) return null;

  const expires = Number(expiresRaw);
  if (!Number.isFinite(expires) || expires * 1000 <= Date.now()) return null;

  const expectedBuffer = Buffer.from(signature(`${version}.${userId}.${expiresRaw}.${stamp}`));
  const providedBuffer = Buffer.from(provided);
  if (expectedBuffer.length !== providedBuffer.length) return null;

  return timingSafeEqual(expectedBuffer, providedBuffer) ? { userId, stamp } : null;
}

export function setSessionCookie(res: Response, userId: string, passwordHash: string): void {
  const attributes = [
    `${COOKIE_NAME}=${createSessionToken(userId, passwordHash)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (env.isProduction) attributes.push('Secure');
  res.append('Set-Cookie', attributes.join('; '));
}

export function clearSessionCookie(res: Response): void {
  const attributes = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (env.isProduction) attributes.push('Secure');
  res.append('Set-Cookie', attributes.join('; '));
}

/** scrypt password hashing (no external dependency). */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  const expected = Buffer.from(expectedHex, 'hex');
  const actual = scryptSync(password, salt, 64);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

/** The signed-in, still active user behind a request, if any. */
export async function sessionUser(req: Request): Promise<AuthedUser | null> {
  const session = readSession(readCookie(req, COOKIE_NAME));
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    include: { role: { include: { permissions: { include: { permission: true } } } } },
  });
  if (!user || !user.isActive || passwordStamp(user.passwordHash) !== session.stamp) return null;
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    roleKey: user.role?.key ?? null,
    roleName: user.role?.name ?? null,
    permissions: (user.role?.permissions ?? []).map((rp) => rp.permission.key),
  };
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const user = await sessionUser(req);
  if (!user) {
    clearSessionCookie(res);
    res.status(401).json({ error: 'Sign in to manage content.' });
    return;
  }

  res.locals.user = user;
  next();
}

export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = res.locals.user as AuthedUser | undefined;
    if (!user || !user.permissions.includes(permission)) {
      res.status(403).json({ error: 'You do not have permission to do that.' });
      return;
    }
    next();
  };
}

/** Restricts a route to users whose role is Super Administrator. */
export function requireSuperAdmin(_req: Request, res: Response, next: NextFunction): void {
  const user = res.locals.user as AuthedUser | undefined;
  if (!user || user.roleKey !== 'SUPER_ADMIN') {
    res.status(403).json({ error: 'Only a Super Administrator can manage translation settings.' });
    return;
  }
  next();
}

// Same-origin guard for state-changing requests. Cookies are SameSite=Lax, and
// requiring a matching Origin header on mutations blocks cross-site form posts.
export function requireSameOrigin(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }

  const origin = req.headers.origin;
  if (!origin) {
    next();
    return;
  }

  try {
    const originUrl = new URL(origin);
    // Same host, or a frontend hostname explicitly trusted via TRUSTED_ORIGINS
    // (for example a Cloudflare Pages site that proxies /api to this server).
    if (originUrl.host === req.headers.host || env.trustedOrigins.includes(originUrl.origin)) {
      next();
      return;
    }
  } catch {
    // Malformed Origin falls through to the rejection below.
  }

  res.status(403).json({ error: 'Request origin is not allowed.' });
}

type Attempt = { count: number; resetAt: number };

/** Caps how often one address may call a route. Counts are kept in memory. */
function rateLimit(max: number, message: string) {
  const attempts = new Map<string, Attempt>();

  // Keep the map from growing without bound on long-running servers.
  setInterval(() => {
    const now = Date.now();
    for (const [key, record] of attempts) {
      if (record.resetAt <= now) attempts.delete(key);
    }
  }, LOGIN_WINDOW_MS).unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip ?? req.socket.remoteAddress ?? 'unknown';
    const now = Date.now();

    const record = attempts.get(key);
    if (!record || record.resetAt <= now) {
      attempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
      next();
      return;
    }

    if (record.count >= max) {
      res.setHeader('Retry-After', String(Math.ceil((record.resetAt - now) / 1000)));
      res.status(429).json({ error: message });
      return;
    }

    record.count += 1;
    next();
  };
}

export const loginRateLimit = rateLimit(LOGIN_MAX_ATTEMPTS, 'Too many sign-in attempts. Try again later.');
export const submissionRateLimit = rateLimit(20, 'Too many submissions. Try again later.');
export const translationRateLimit = rateLimit(120, 'Too many translation requests. Try again later.');
export const passwordResetRequestRateLimit = rateLimit(5, 'Too many password reset requests. Try again later.');
export const passwordResetSubmitRateLimit = rateLimit(10, 'Too many password reset attempts. Try again later.');
