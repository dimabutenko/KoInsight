import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import request from 'supertest';
import { appConfig } from '../config';
import { createIngressApp, createPublicApp } from '../create-app';
import { parseIngressPort } from '../ingress-port';
import { basePath } from './web-app';

const PREFIX = '/api/hassio_ingress/Ab-1_c';

describe('two listeners', () => {
  const { webBuildPath, ingressAllowedIp } = appConfig;
  let buildPath: string;

  beforeAll(() => {
    buildPath = mkdtempSync(path.join(tmpdir(), 'koinsight-web-'));
    writeFileSync(path.join(buildPath, 'index.html'), '<head><base href="/" /></head>');
    appConfig.webBuildPath = buildPath;
  });

  afterEach(() => {
    appConfig.ingressAllowedIp = ingressAllowedIp;
  });

  afterAll(() => {
    appConfig.webBuildPath = webBuildPath;
    rmSync(buildPath, { recursive: true, force: true });
  });

  describe('public listener', () => {
    it.each([
      '/',
      '/index.html',
      '/books',
      '/api/books',
      '/api/stats',
      '/api/goal',
      '/syncs/progress',
    ])('does not serve %s', async (url) => {
      expect((await request(createPublicApp()).get(url)).status).toBe(404);
    });

    it('does not accept uploads', async () => {
      expect((await request(createPublicApp()).post('/api/upload')).status).toBe(404);
    });

    it('does not delete progress records', async () => {
      expect((await request(createPublicApp()).delete('/syncs/progress/1')).status).toBe(404);
    });

    it('serves the KOReader endpoints', async () => {
      const app = createPublicApp();

      expect((await request(app).get('/users/auth')).status).toBe(400);
      expect((await request(app).post('/users/create').send({})).status).toBe(400);
      expect((await request(app).put('/syncs/progress').send({})).status).toBe(401);
      expect((await request(app).get('/syncs/progress/abc')).status).toBe(401);
      expect((await request(app).post('/api/plugin/device').send({})).status).toBe(400);
    });
  });

  describe('ingress listener', () => {
    it('refuses every address but the Supervisor', async () => {
      const app = createIngressApp();

      for (const url of ['/', '/api/books', '/users/auth']) {
        expect((await request(app).get(url)).status).toBe(403);
      }
    });

    it('serves the web UI and its API', async () => {
      appConfig.ingressAllowedIp = '127.0.0.1';
      const app = createIngressApp();

      expect((await request(app).get('/syncs/progress')).status).toBe(200);
      expect((await request(app).get('/api/books')).status).toBe(200);
      expect((await request(app).delete('/syncs/progress/1')).body).toEqual({
        error: 'Progress not found',
      });
    });

    it.each(['/', '/index.html', '/books/1'])('writes the path prefix into %s', async (url) => {
      appConfig.ingressAllowedIp = '127.0.0.1';

      const response = await request(createIngressApp()).get(url).set('X-Ingress-Path', PREFIX);

      expect(response.text).toContain(`<base href="${PREFIX}/" />`);
    });
  });
});

describe('basePath', () => {
  it.each([undefined, '', '/', '//evil.example', 'https://evil.example', '/a"><script>'])(
    'ignores %s',
    (prefix) => {
      expect(basePath(prefix)).toBe('/');
    }
  );

  it('ends the prefix with one slash', () => {
    expect(basePath(PREFIX)).toBe(`${PREFIX}/`);
    expect(basePath(`${PREFIX}/`)).toBe(`${PREFIX}/`);
  });
});

describe('parseIngressPort', () => {
  it('is off when unset or empty', () => {
    expect(parseIngressPort(undefined, 3000)).toBeNull();
    expect(parseIngressPort('', 3000)).toBeNull();
  });

  it('reads a port', () => {
    expect(parseIngressPort('8099', 3000)).toBe(8099);
  });

  it.each(['abc', '0', '70000', '80.5', '3000'])('refuses %s', (value) => {
    expect(() => parseIngressPort(value, 3000)).toThrow('INGRESS_PORT');
  });
});
