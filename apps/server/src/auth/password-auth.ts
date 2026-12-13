import { createHash, timingSafeEqual } from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { appConfig } from '../config';

function safeEqual(a: string, b: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

function basicAuthPassword(header: string | undefined): string | null {
  const match = header?.match(/^Basic +([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    return null;
  }
  const credentials = Buffer.from(match[1], 'base64').toString('utf8');
  const separator = credentials.indexOf(':');
  return separator === -1 ? null : credentials.slice(separator + 1);
}

/** HTTP Basic authentication of the KOReader plugin API. Any user name is accepted. */
export function requirePluginPassword(req: Request, res: Response, next: NextFunction) {
  // The plugin download is public code, and the web UI links to it.
  if (!appConfig.password || (req.method === 'GET' && req.path === '/download')) {
    next();
    return;
  }

  const password = basicAuthPassword(req.header('authorization'));
  if (password === null || !safeEqual(password, appConfig.password)) {
    res.setHeader('WWW-Authenticate', 'Basic realm="KoInsight"');
    res.status(401).json({ error: 'Wrong or missing password' });
    return;
  }

  next();
}

/**
 * KOReader's progress sync sends md5(password) when it registers an account, so only an
 * account that uses the KoInsight password can be created.
 */
export function mayRegister(userKey: unknown): boolean {
  if (!appConfig.password) {
    return true;
  }
  const expected = createHash('md5').update(appConfig.password).digest('hex');
  return typeof userKey === 'string' && safeEqual(userKey, expected);
}
