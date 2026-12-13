import express, { NextFunction, Request, Response } from 'express';
import morgan from 'morgan';
import { openAiRouter } from './ai/open-ai-router';
import { requirePluginPassword } from './auth/password-auth';
import { booksRouter } from './books/books-router';
import { appConfig } from './config';
import { devicesRouter } from './devices/devices-router';
import { goalRouter } from './goal/goal-router';
import { highlightsRouter } from './highlights/highlights-router';
import { kopluginRouter } from './koplugin/koplugin-router';
import { kosyncRouter, progressListRouter } from './kosync/kosync-router';
import { openLibraryRouter } from './open-library/open-library-router';
import { statsRouter } from './stats/stats-router';
import { uploadRouter } from './upload/upload-router';
import { serveWebApp } from './web/web-app';

/** What KOReader needs: progress sync and the plugin API. */
function createBaseApp(...guards: express.RequestHandler[]) {
  const app = express();
  app.use(morgan('tiny'));
  if (guards.length) {
    app.use(...guards);
  }
  // Before the body parsers: a request without the password is refused unread.
  app.use('/api/plugin', requirePluginPassword);
  // Increase the limit to be able to upload the whole database
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  app.use('/', kosyncRouter); // Needs to be mounted at root to follow KoSync API
  app.use('/api/plugin', kopluginRouter);

  return app;
}

/** Adds the web UI and its API, which have no authentication of their own. */
function addWebUi(app: express.Express, prefixHeader?: string) {
  app.use('/', progressListRouter);
  app.use('/api/devices', devicesRouter);
  app.use('/api/books', booksRouter);
  app.use('/api/stats', statsRouter);
  app.use('/api/goal', goalRouter);
  app.use('/api/highlights', highlightsRouter);
  app.use('/api/upload', uploadRouter);
  app.use('/api/open-library', openLibraryRouter);
  app.use('/api/ai', openAiRouter);

  serveWebApp(app, prefixHeader);

  return app;
}

/** Everything on one listener: development and installations without ingress. */
export function createApp() {
  return addWebUi(createBaseApp());
}

/** The published port next to ingress: nothing of the web UI. */
export function createPublicApp() {
  return createBaseApp();
}

function onlyFromIngress(req: Request, res: Response, next: NextFunction) {
  const address = req.socket.remoteAddress?.replace(/^::ffff:/, '');
  if (address !== appConfig.ingressAllowedIp) {
    res.status(403).json({ error: 'Only Home Assistant ingress may connect' });
    return;
  }
  next();
}

/** The listener behind Home Assistant ingress, where the Home Assistant login applies. */
export function createIngressApp() {
  return addWebUi(createBaseApp(onlyFromIngress), 'x-ingress-path');
}
