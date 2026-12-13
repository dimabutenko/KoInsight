import express from 'express';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import path from 'path';
import request from 'supertest';
import { appConfig } from '../../config';
import { createBook } from '../../db/factories/book-factory';
import { db } from '../../knex';
import { openLibraryRouter } from '../../open-library/open-library-router';
import { coversRouter } from './covers-router';

const MD5 = 'covers-replace-test';
const coverPath = (extension: string) => path.join(appConfig.coversPath, `${MD5}${extension}`);

describe('replacing a stored cover', () => {
  const app = express();
  app.use('/books/:bookId/cover', coversRouter);
  app.use('/open-library', openLibraryRouter);

  let bookId: number;

  beforeEach(async () => {
    bookId = (await createBook(db, { md5: MD5 })).id;
    mkdirSync(appConfig.coversPath, { recursive: true });
    writeFileSync(coverPath('.jpg'), 'old');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    rmSync(coverPath('.jpg'), { force: true });
    rmSync(coverPath('.png'), { force: true });
  });

  it('keeps the cover when the download fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 404 })));

    const response = await request(app).get(`/open-library/cover?bookId=${bookId}&coverId=1`);

    expect(response.status).toBe(404);
    expect(readFileSync(coverPath('.jpg'), 'utf8')).toBe('old');
  });

  it('replaces the cover with the downloaded one', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('new')));

    const response = await request(app).get(`/open-library/cover?bookId=${bookId}&coverId=1`);

    expect(response.status).toBe(200);
    expect(readFileSync(coverPath('.jpg'), 'utf8')).toBe('new');
  });

  it('keeps the cover when the uploaded file is rejected', async () => {
    const response = await request(app)
      .post(`/books/${bookId}/cover`)
      .attach('file', Buffer.from('text'), 'notes.txt');

    expect(response.status).toBe(500);
    expect(readFileSync(coverPath('.jpg'), 'utf8')).toBe('old');
  });

  it('replaces the cover with an uploaded one of another type', async () => {
    const response = await request(app)
      .post(`/books/${bookId}/cover`)
      .attach('file', Buffer.from('new'), 'cover.png');

    expect(response.status).toBe(200);
    expect(existsSync(coverPath('.jpg'))).toBe(false);
    expect(readFileSync(coverPath('.png'), 'utf8')).toBe('new');
  });
});
