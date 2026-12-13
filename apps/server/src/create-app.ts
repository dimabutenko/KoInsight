import express, { Request, Response } from 'express';
import morgan from 'morgan';
import path from 'path';
import { openAiRouter } from './ai/open-ai-router';
import { requirePluginPassword } from './auth/password-auth';
import { booksRouter } from './books/books-router';
import { appConfig } from './config';
import { devicesRouter } from './devices/devices-router';
import { kopluginRouter } from './koplugin/koplugin-router';
import { kosyncRouter } from './kosync/kosync-router';
import { openLibraryRouter } from './open-library/open-library-router';
import { statsRouter } from './stats/stats-router';
import { uploadRouter } from './upload/upload-router';

export function createApp() {
  const app = express();
  app.use(morgan('tiny'));
  // Before the body parsers: a request without the password is refused unread.
  app.use('/api/plugin', requirePluginPassword);
  // Increase the limit to be able to upload the whole database
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  app.use('/', kosyncRouter); // Needs to be mounted at root to follow KoSync API
  app.use('/api/plugin', kopluginRouter);
  app.use('/api/devices', devicesRouter);
  app.use('/api/books', booksRouter);
  app.use('/api/stats', statsRouter);
  app.use('/api/upload', uploadRouter);
  app.use('/api/open-library', openLibraryRouter);
  app.use('/api/ai', openAiRouter);

  // Serve react app
  app.use(express.static(appConfig.webBuildPath));
  app.get(/.*/, (_req: Request, res: Response) => {
    res.sendFile(path.join(appConfig.webBuildPath, 'index.html'));
  });

  return app;
}
