import express from 'express';
import request from 'supertest';
import { createAnnotation } from '../db/factories/annotation-factory';
import { createBook } from '../db/factories/book-factory';
import { createDevice } from '../db/factories/device-factory';
import { db } from '../knex';
import { highlightsRouter } from './highlights-router';

describe('highlights-router', () => {
  const app = express();
  app.use('/highlights', highlightsRouter);

  const random = async (except?: number) =>
    (
      await request(app)
        .get(`/highlights/random${except ? `?except=${except}` : ''}`)
        .expect(200)
    ).body.highlight;

  it('has nothing to show without highlights', async () => {
    expect(await random()).toBeNull();
  });

  it('returns a highlight with its book', async () => {
    const device = await createDevice(db);
    const book = await createBook(db, { title: 'Dune', authors: 'Frank Herbert' });
    const annotation = await createAnnotation(db, book, device, 'note', {
      text: 'Fear is the mind-killer.',
      note: 'Again',
      chapter: 'One',
    });

    expect(await random()).toEqual({
      id: annotation.id,
      text: 'Fear is the mind-killer.',
      note: 'Again',
      chapter: 'One',
      book_id: book.id,
      book_title: 'Dune',
      book_authors: 'Frank Herbert',
    });
  });

  it('leaves out deleted ones, bookmarks, empty texts and hidden books', async () => {
    const device = await createDevice(db);
    const book = await createBook(db);
    const hidden = await createBook(db, { soft_deleted: true });
    await createAnnotation(db, book, device, 'highlight', { deleted_at: '2026-01-01' });
    await createAnnotation(db, book, device, 'bookmark', { text: 'Page 3' });
    await createAnnotation(db, book, device, 'highlight', { text: '  ' });
    await createAnnotation(db, hidden, device);

    expect(await random()).toBeNull();
  });

  it('gives another text than the one on screen, when there is one', async () => {
    const device = await createDevice(db);
    const other = await createDevice(db);
    const book = await createBook(db);
    const first = await createAnnotation(db, book, device, 'highlight', { text: 'First' });

    expect((await random(first.id)).text).toBe('First');

    // The same highlight synced from a second device is not "another" one
    await createAnnotation(db, book, other, 'highlight', { text: 'First' });
    await createAnnotation(db, book, device, 'highlight', { text: 'Second' });

    for (let i = 0; i < 10; i++) {
      expect((await random(first.id)).text).toBe('Second');
    }
  });
});
