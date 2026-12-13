import { Server } from 'http';
import path from 'path';
import { appConfig } from './config';
import { createApp } from './create-app';
import { db } from './knex';

async function setupServer() {
  const app = createApp();

  if (!appConfig.password) {
    console.warn('No password is set: the KOReader plugin API and account registration are open');
  }

  // Start :)
  const server = app.listen(appConfig.port, appConfig.hostname, () => {
    console.info(`KoInsight back-end is running on http://${appConfig.hostname}:${appConfig.port}`);
  });

  return server;
}

function stopServer(signal: NodeJS.Signals, server: Server) {
  console.log(`Received ${signal.toString()}. Gracefully shutting down...`);
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
}

async function main() {
  console.log('Running database migrations');
  await db.migrate.latest({ directory: path.join(__dirname, 'db', 'migrations') });
  console.log('Database migrated successfully');

  setupServer().then((server) => {
    process.on('SIGINT', (signal) => stopServer(signal, server));
    process.on('SIGTERM', (signal) => stopServer(signal, server));
  });
}

main();
