import { Express } from 'express';
import { Server } from 'http';
import path from 'path';
import { appConfig } from './config';
import { createApp, createIngressApp, createPublicApp } from './create-app';
import { db } from './knex';

function listen(app: Express, port: number, name: string): Server {
  return app.listen(port, appConfig.hostname, () => {
    console.info(`KoInsight ${name} is running on http://${appConfig.hostname}:${port}`);
  });
}

function setupServers(): Server[] {
  if (!appConfig.password) {
    console.warn('No password is set: the KOReader plugin API and account registration are open');
  }

  // Start :)
  if (appConfig.ingressPort === null) {
    return [listen(createApp(), appConfig.port, 'back-end')];
  }

  return [
    listen(createPublicApp(), appConfig.port, 'KOReader endpoint'),
    listen(createIngressApp(), appConfig.ingressPort, 'web UI (ingress)'),
  ];
}

function stopServers(signal: NodeJS.Signals, servers: Server[]) {
  console.log(`Received ${signal.toString()}. Gracefully shutting down...`);
  let open = servers.length;
  for (const server of servers) {
    server.close(() => {
      if (--open === 0) {
        console.log('Server closed.');
        process.exit(0);
      }
    });
  }
}

async function main() {
  console.log('Running database migrations');
  await db.migrate.latest({ directory: path.join(__dirname, 'db', 'migrations') });
  console.log('Database migrated successfully');

  const servers = setupServers();
  process.on('SIGINT', (signal) => stopServers(signal, servers));
  process.on('SIGTERM', (signal) => stopServers(signal, servers));
}

main();
