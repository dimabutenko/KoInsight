import { createHash } from 'crypto';
import request from 'supertest';
import { appConfig } from '../config';
import { createApp } from '../create-app';
import { db } from '../knex';
import { REQUIRED_PLUGIN_VERSION } from '../koplugin/koplugin-router';

const PASSWORD = 'correct:horse@battery';
const md5 = (value: string) => createHash('md5').update(value).digest('hex');
const device = { id: 'device-1', model: 'Kindle', version: REQUIRED_PLUGIN_VERSION };

describe('password of the KOReader endpoints', () => {
  const app = createApp();

  afterEach(() => {
    appConfig.password = '';
  });

  describe('when configured', () => {
    beforeEach(() => {
      appConfig.password = PASSWORD;
    });

    it('refuses the plugin API without a password', async () => {
      const response = await request(app).post('/api/plugin/device').send(device);

      expect(response.status).toBe(401);
      expect(response.headers['www-authenticate']).toContain('Basic');
      expect(await db('device')).toHaveLength(0);
    });

    it('refuses a wrong password', async () => {
      const response = await request(app)
        .post('/API/Plugin/import/')
        .auth('koinsight', 'wrong')
        .send({ version: REQUIRED_PLUGIN_VERSION, books: [], stats: [] });

      expect(response.status).toBe(401);
    });

    it('accepts the right password with any user name', async () => {
      const response = await request(app)
        .post('/api/plugin/device')
        .auth('anyone', PASSWORD)
        .send(device);

      expect(response.status).toBe(200);
    });

    it('leaves the plugin download open', async () => {
      const response = await request(app).get('/api/plugin/download');

      expect(response.status).toBe(200);
    });

    it('creates a sync account that uses the password', async () => {
      const response = await request(app)
        .post('/users/create')
        .send({ username: 'reader', password: md5(PASSWORD) });

      expect(response.status).toBe(201);
    });

    it('refuses a sync account with another password', async () => {
      const response = await request(app)
        .post('/users/create')
        .send({ username: 'intruder', password: md5('guess') });

      expect(response.status).toBe(402);
      expect(response.body.message).toContain('KoInsight password');
      expect(await db('user')).toHaveLength(0);
    });

    it('keeps the sign-in of an existing account', async () => {
      appConfig.password = '';
      await request(app)
        .post('/users/create')
        .send({ username: 'old', password: md5('mine') });
      appConfig.password = PASSWORD;

      const response = await request(app)
        .get('/users/auth')
        .set('x-auth-user', 'old')
        .set('x-auth-key', md5('mine'));

      expect(response.status).toBe(200);
    });
  });

  it('leaves the endpoints open when no password is configured', async () => {
    const upload = await request(app).post('/api/plugin/device').send(device);
    const account = await request(app)
      .post('/users/create')
      .send({ username: 'reader', password: md5('any') });

    expect(upload.status).toBe(200);
    expect(account.status).toBe(201);
  });

  it('sends no CORS headers', async () => {
    const response = await request(app).get('/api/devices').set('Origin', 'http://example.com');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
