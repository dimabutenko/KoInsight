import express, { Express, Request, Response } from 'express';
import { readFile } from 'fs/promises';
import path from 'path';
import { appConfig } from '../config';

// A plain absolute path: it goes into HTML, and must not be able to point at another host.
const PATH_PREFIX = /^(\/[\w.~-]+)+\/?$/;

export function basePath(prefix: string | undefined): string {
  return prefix && PATH_PREFIX.test(prefix) ? `${prefix.replace(/\/$/, '')}/` : '/';
}

/** Serves the built web app. `prefixHeader` names the header that carries the path prefix. */
export function serveWebApp(app: Express, prefixHeader?: string) {
  const sendIndex = async (req: Request, res: Response) => {
    const html = await readFile(path.join(appConfig.webBuildPath, 'index.html'), 'utf8');
    const base = basePath(prefixHeader ? req.header(prefixHeader) : undefined);
    res.setHeader('Cache-Control', 'no-cache');
    res.type('html').send(html.replace(/<base href="[^"]*"/, `<base href="${base}"`));
  };

  app.get('/index.html', sendIndex);
  app.use(express.static(appConfig.webBuildPath, { index: false }));
  app.get(/.*/, sendIndex);
}
