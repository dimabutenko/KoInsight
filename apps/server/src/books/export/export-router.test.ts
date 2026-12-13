import express from 'express';
import request from 'supertest';
import { BookNotesRepository } from '../../book-notes/book-notes-repository';
import { createAnnotation } from '../../db/factories/annotation-factory';
import { createBook } from '../../db/factories/book-factory';
import { createDevice } from '../../db/factories/device-factory';
import { db } from '../../knex';
import { booksRouter } from '../books-router';
import { escapeMarkdown, exportFileName } from './markdown-export';

describe('Markdown export', () => {
  const app = express();
  app.use('/books', booksRouter);

  it('writes notes, then highlights in page order, without deleted ones and bookmarks', async () => {
    const book = await createBook(db, {
      title: 'Война и мир',
      authors: 'Лев Толстой\nSecond Author',
      series: 'N/A',
    });
    const device = await createDevice(db);
    await BookNotesRepository.insert(book.md5, 'My *note*');

    await createAnnotation(db, book, device, 'note', {
      text: 'Second\n# not a heading',
      note: 'My comment',
      chapter: 'Часть 2',
      pageno: 90,
      total_pages: 100,
      datetime: '2026-02-03 10:00:00',
    });
    await createAnnotation(db, book, device, 'highlight', {
      text: 'First',
      chapter: 'Часть 1',
      pageno: 10,
      total_pages: 100,
      datetime: '2026-03-04 10:00:00',
    });
    await createAnnotation(db, book, device, 'highlight', {
      text: 'Removed',
      deleted_at: '2026-03-05 10:00:00',
    });
    await createAnnotation(db, book, device, 'bookmark', { note: 'Just a mark' });

    const response = await request(app).get(`/books/${book.id}/export`);

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toBe('text/markdown; charset=utf-8');
    expect(response.headers['content-disposition']).toContain(
      `filename*=UTF-8''${encodeURIComponent('Война и мир.md')}`
    );
    // The date of the book note is the day the test runs.
    const text = response.text.replace(/(note\\\*\n\n\*)\d{4}-\d{2}-\d{2}/, '$1TODAY');
    expect(text).toBe(
      [
        '# Война и мир',
        'Лев Толстой, Second Author',
        '## Notes',
        'My \\*note\\*',
        '*TODAY*',
        '## Highlights',
        '> First',
        '*Часть 1 · p. 10 · 2026-03-04*',
        '---',
        '> Second\n>\n> \\# not a heading',
        'My comment',
        '*Часть 2 · p. 90 · 2026-02-03*\n',
      ].join('\n\n')
    );
  });

  it('exports all visible books that have something to export', async () => {
    const device = await createDevice(db);
    const second = await createBook(db, { title: 'Beta' });
    const first = await createBook(db, { title: 'Alpha' });
    await createBook(db, { title: 'Untouched' });
    const hidden = await createBook(db, { title: 'Hidden', soft_deleted: true });
    await createAnnotation(db, second, device);
    await BookNotesRepository.insert(first.md5, 'A note');
    await BookNotesRepository.insert(hidden.md5, 'A note');

    const response = await request(app).get('/books/export');

    expect(response.status).toBe(200);
    expect(response.headers['content-disposition']).toContain('koinsight-highlights.md');
    expect(response.text.match(/^# .*$/gm)).toEqual(['# Alpha', '# Beta']);
  });

  it('answers 404 for an unknown book', async () => {
    const response = await request(app).get('/books/999999/export');
    expect(response.status).toBe(404);
  });

  it('escapes markup at the start of a line and inside it', () => {
    expect(escapeMarkdown('    1. item')).toBe('1\\. item');
    expect(escapeMarkdown('- [a](b) <i> `c` _d_')).toBe(
      '\\- \\[a\\](b) \\<i\\> \\`c\\` \\_d\\_'
    );
  });

  it('makes a safe file name', () => {
    expect(exportFileName('A/B: "C"?\u0007')).toBe('A B C.md');
    expect(exportFileName('..')).toBe('book.md');
    expect(exportFileName('я'.repeat(300))).toBe(`${'я'.repeat(80)}.md`);
  });
});
