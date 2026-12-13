require('dotenv').config();

import path from 'path';
import { loadPassword } from './auth/load-password';
import { parseIngressPort } from './ingress-port';

const BASE_PATH = __dirname;
const DATA_PATH = process.env.DATA_PATH || path.resolve(BASE_PATH, '../../../', 'data');
const MAX_FILE_SIZE_MB = Number(process.env.MAX_FILE_SIZE_MB) || 100;

const UPLOAD_DB_FILENAME = 'statistics.sqlite3';
const PORT = Number(process.env.PORT ?? 3000);

export const appConfig = {
  hostname: process.env.HOSTNAME || '127.0.0.1',
  port: PORT,
  // Home Assistant ingress: when set, the web UI is served only on this port.
  ingressPort: parseIngressPort(process.env.INGRESS_PORT, PORT),
  ingressAllowedIp: process.env.INGRESS_ALLOWED_IP || '172.30.32.2',
  env: process.env.NODE_ENV,

  // Protects the KOReader endpoints; empty leaves them open.
  password: loadPassword(),

  coversPath: path.resolve(DATA_PATH, 'covers'),

  dataPath: DATA_PATH,

  webBuildPath: path.join(BASE_PATH, '../../web/dist'),

  upload: {
    filename: UPLOAD_DB_FILENAME,
    path: path.resolve(DATA_PATH, UPLOAD_DB_FILENAME),
    maxFileSizeMegaBytes: MAX_FILE_SIZE_MB,
  },

  db: {
    dev: path.resolve(DATA_PATH, 'dev.sqlite3'),
    prod: path.resolve(DATA_PATH, 'prod.sqlite3'),
  },
};
