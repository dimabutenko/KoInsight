import express from 'express';
import { existsSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'fs';
import path from 'path';
import request from 'supertest';
import { appConfig } from '../config';
import { createBook } from '../db/factories/book-factory';
import { createDevice } from '../db/factories/device-factory';
import { fakeKoReaderAnnotation } from '../db/factories/koreader-annotation-factory';
import { db } from '../knex';
import { kopluginRouter, REQUIRED_PLUGIN_VERSION } from './koplugin-router';

describe('koplugin-router', () => {
  const app = express();
  app.use(express.json());
  app.use('/koplugin', kopluginRouter);

  describe('POST /koplugin/device', () => {
    it('registers a device', async () => {
      const response = await request(app)
        .post('/koplugin/device')
        .send({ id: 'device-123', model: 'Kindle Paperwhite', version: REQUIRED_PLUGIN_VERSION });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ message: 'Device registered successfully' });

      const device = await db('device').where({ id: 'device-123' }).first();
      expect(device).toEqual(
        expect.objectContaining({
          id: 'device-123',
          model: 'Kindle Paperwhite',
        })
      );
    });

    it('returns 400 when device ID is missing', async () => {
      const response = await request(app)
        .post('/koplugin/device')
        .send({ model: 'Kindle', version: REQUIRED_PLUGIN_VERSION });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Missing device ID or model' });
    });

    it('returns 400 when model is missing', async () => {
      const response = await request(app)
        .post('/koplugin/device')
        .send({ id: 'device-123', version: REQUIRED_PLUGIN_VERSION });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Missing device ID or model' });
    });

    it('returns 400 when plugin version is incorrect', async () => {
      const response = await request(app)
        .post('/koplugin/device')
        .send({ id: 'device-123', model: 'Kindle', version: '0.1.0' });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Unsupported plugin version');
    });

    it('returns 400 when plugin version is missing', async () => {
      const response = await request(app)
        .post('/koplugin/device')
        .send({ id: 'device-123', model: 'Kindle' });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Unsupported plugin version');
    });
  });

  describe('POST /koplugin/import', () => {
    it('imports books and stats', async () => {
      const bookMd5 = 'abc123def456';
      const device = await createDevice(db);

      const response = await request(app)
        .post('/koplugin/import')
        .send({
          version: REQUIRED_PLUGIN_VERSION,
          books: [
            {
              md5: bookMd5,
              title: 'Test Book',
              authors: 'Test Author',
              series: 'Test Series',
              language: 'en',
              pages: 100,
              total_read_time: 60,
              total_read_pages: 1,
            },
          ],
          stats: [
            {
              book_md5: bookMd5,
              device_id: device.id,
              start_time: 1000,
              duration: 60,
              page: 1,
              total_pages: 100,
            },
          ],
          annotations: {},
        });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ message: 'Upload successful' });

      const book = await db('book').where({ md5: bookMd5 }).first();
      expect(book).toEqual(
        expect.objectContaining({
          md5: bookMd5,
          title: 'Test Book',
          authors: 'Test Author',
        })
      );

      const stat = await db('page_stat').where({ book_md5: bookMd5 }).first();
      expect(stat).toEqual(
        expect.objectContaining({
          book_md5: bookMd5,
          duration: 60,
          page: 1,
        })
      );
    });

    it('imports books with annotations', async () => {
      const bookMd5 = 'def789ghi012';
      const device = await createDevice(db);

      const response = await request(app)
        .post('/koplugin/import')
        .send({
          version: REQUIRED_PLUGIN_VERSION,
          books: [
            {
              md5: bookMd5,
              title: 'Annotated Book',
              authors: 'Test Author',
              language: 'en',
              pages: 200,
              total_read_time: 120,
              total_read_pages: 50,
            },
          ],
          stats: [
            {
              book_md5: bookMd5,
              device_id: device.id,
              start_time: 2000,
              duration: 120,
              page: 10,
              total_pages: 200,
            },
          ],
          annotations: {
            [bookMd5]: [
              fakeKoReaderAnnotation({
                chapter: 'Chapter 1',
                page: 10,
                pageno: 10,
                datetime: '2024-01-15T10:30:00',
                text: 'This is a highlight',
                note: 'Important passage',
              }),
              fakeKoReaderAnnotation({
                chapter: 'Chapter 2',
                page: 25,
                pageno: 25,
                datetime: '2024-01-15T11:00:00',
                text: 'Another highlight',
              }),
            ],
          },
        });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ message: 'Upload successful' });

      const book = await db('book').where({ md5: bookMd5 }).first();
      expect(book).toEqual(
        expect.objectContaining({
          md5: bookMd5,
          title: 'Annotated Book',
        })
      );

      const annotations = await db('annotation').where({ book_md5: bookMd5 });
      expect(annotations).toHaveLength(2);
      expect(annotations[0]).toEqual(
        expect.objectContaining({
          book_md5: bookMd5,
          device_id: device.id,
          page_ref: '10',
          text: 'This is a highlight',
          note: 'Important passage',
        })
      );
      expect(annotations[1]).toEqual(
        expect.objectContaining({
          page_ref: '25',
          text: 'Another highlight',
          note: null,
        })
      );
    });

    it('returns 400 when plugin version is incorrect', async () => {
      const response = await request(app)
        .post('/koplugin/import')
        .send({
          version: '0.1.0',
          books: [],
          stats: [],
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Unsupported plugin version');
    });
  });

  describe('GET /koplugin/health', () => {
    it('returns health status', async () => {
      const response = await request(app)
        .get('/koplugin/health')
        .send({ version: REQUIRED_PLUGIN_VERSION });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ message: 'Plugin is healthy' });
    });

    it('returns 400 when plugin version is incorrect', async () => {
      const response = await request(app).get('/koplugin/health').send({ version: '0.1.0' });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Unsupported plugin version');
    });
  });

  describe('covers', () => {
    const md5 = 'a'.repeat(32);
    const otherMd5 = 'b'.repeat(32);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
    const coverPath = (name: string) => path.join(appConfig.coversPath, name);

    const removeCovers = () =>
      [md5, otherMd5].forEach((name) =>
        ['.png', '.jpg'].forEach((extension) =>
          rmSync(coverPath(name + extension), { force: true })
        )
      );

    beforeEach(() => {
      mkdirSync(appConfig.coversPath, { recursive: true });
      removeCovers();
    });
    afterEach(removeCovers);

    const upload = (name: string, data: Buffer, version = REQUIRED_PLUGIN_VERSION) =>
      request(app)
        .post(`/koplugin/covers/${name}?version=${version}`)
        .set('Content-Type', 'image/png')
        .send(data);

    const wanted = (md5s: unknown) =>
      request(app)
        .post('/koplugin/covers/wanted')
        .send({ version: REQUIRED_PLUGIN_VERSION, md5s });

    it('asks only for known books without a cover', async () => {
      await createBook(db, { md5 });
      await createBook(db, { md5: otherMd5 });
      writeFileSync(coverPath(`${otherMd5}.jpg`), 'chosen by the user');

      const response = await wanted([md5, otherMd5, 'c'.repeat(32), '../x', 5]);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ wanted: [md5] });
    });

    it('returns 400 without a list of md5s', async () => {
      expect((await wanted('nope')).status).toBe(400);
    });

    it('stores a cover with the extension of its content', async () => {
      await createBook(db, { md5 });

      const response = await upload(md5, png);

      expect(response.status).toBe(200);
      expect(readFileSync(coverPath(`${md5}.png`))).toEqual(png);
    });

    it('keeps an existing cover', async () => {
      await createBook(db, { md5 });
      writeFileSync(coverPath(`${md5}.jpg`), 'chosen by the user');

      const response = await upload(md5, png);

      expect(response.body).toEqual({ message: 'Cover already exists' });
      expect(existsSync(coverPath(`${md5}.png`))).toBe(false);
      expect(readFileSync(coverPath(`${md5}.jpg`), 'utf8')).toBe('chosen by the user');
    });

    it('refuses what is not an image, an unknown book and an old plugin', async () => {
      await createBook(db, { md5 });

      expect((await upload(md5, Buffer.from('<svg/>'))).status).toBe(400);
      expect((await upload('short', png)).status).toBe(400);
      expect((await upload(otherMd5, png)).status).toBe(404);
      expect((await upload(md5, png, '0.1.0')).status).toBe(400);
    });

    it('refuses a cover over the size limit with a JSON error', async () => {
      const response = await upload(md5, Buffer.alloc(10 * 1024 * 1024 + 1));

      expect(response.status).toBe(413);
      expect(response.body).toEqual({ error: 'Cover too large' });
    });
  });

  describe('GET /koplugin/download', () => {
    it('returns a zip file', async () => {
      const response = await request(app).get('/koplugin/download');

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toBe('application/zip');
      expect(response.headers['content-disposition']).toContain('koinsight.plugin.zip');
    });
  });
});
