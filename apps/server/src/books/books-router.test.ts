import express from 'express';
import request from 'supertest';
import { createBook } from '../db/factories/book-factory';
import { db } from '../knex';
import { UploadService } from '../upload/upload-service';
import { booksRouter } from './books-router';

describe('books-router', () => {
  const app = express();
  app.use(express.json());
  app.use('/books', booksRouter);

  describe('GET /books', () => {
    it('returns all books as JSON', async () => {
      await createBook(db, { title: 'Book 1' });

      let response = await request(app).get('/books');
      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(1);
      expect(response.body[0]).toEqual(expect.objectContaining({ title: 'Book 1' }));

      await createBook(db, { title: 'Book 2' });

      response = await request(app).get('/books');
      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
      expect(response.body[1]).toEqual(expect.objectContaining({ title: 'Book 2' }));
    });

    it('excludes hidden books by default', async () => {
      await createBook(db, { title: 'Visible Book', soft_deleted: false });
      await createBook(db, { title: 'Hidden Book', soft_deleted: true });

      const response = await request(app).get('/books');
      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(1);
      expect(response.body[0].title).toBe('Visible Book');
    });

    it('includes hidden books when showHidden=true', async () => {
      await createBook(db, { title: 'Visible Book', soft_deleted: false });
      await createBook(db, { title: 'Hidden Book', soft_deleted: true });

      const response = await request(app).get('/books?showHidden=true');
      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
    });
  });

  describe('GET /books/:bookId', () => {
    it('returns a book by id', async () => {
      const book = await createBook(db, { title: 'Test Book' });

      const response = await request(app).get(`/books/${book.id}`);
      expect(response.status).toBe(200);
      expect(response.body).toEqual(expect.objectContaining({ title: 'Test Book' }));
    });
  });

  describe('DELETE /books/:bookId', () => {
    it('deletes a book', async () => {
      const book = await createBook(db, { title: 'Book to Delete' });

      const response = await request(app).delete(`/books/${book.id}`);
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ message: 'Book deleted' });
    });
  });

  describe('PUT /books/:bookId/hide', () => {
    it('hides a book', async () => {
      const book = await createBook(db, { title: 'Book to Hide', soft_deleted: false });

      const response = await request(app).put(`/books/${book.id}/hide`).send({ hidden: true });
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ message: 'Book hidden' });
    });

    it('shows a hidden book', async () => {
      const book = await createBook(db, { title: 'Hidden Book', soft_deleted: true });

      const response = await request(app).put(`/books/${book.id}/hide`).send({ hidden: false });
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ message: 'Book shown' });
    });

    it('returns 400 when hidden field is missing', async () => {
      const book = await createBook(db);

      const response = await request(app).put(`/books/${book.id}/hide`).send({});
      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Missing required fields' });
    });
  });

  describe('POST /books/:bookId/genres', () => {
    it('adds a genre to a book', async () => {
      const book = await createBook(db);

      const response = await request(app)
        .post(`/books/${book.id}/genres`)
        .send({ genreName: 'Fantasy' });
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ message: 'Genre added' });
    });

    it('returns 400 when genreName is missing', async () => {
      const book = await createBook(db);

      const response = await request(app).post(`/books/${book.id}/genres`).send({});
      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Missing required fields' });
    });
  });

  describe('PUT /books/:bookId/details', () => {
    it('keeps the edit after a sync of the same book', async () => {
      const book = await createBook(db, { title: 'scan_0001' });

      const response = await request(app)
        .put(`/books/${book.id}/details`)
        .send({ title: ' Dune ', authors: 'Frank Herbert', series: 'Dune #1' });
      expect(response.status).toBe(200);

      await UploadService.uploadStatisticData(
        [
          {
            id: book.id!,
            md5: book.md5,
            title: 'scan_0001',
            authors: 'N/A',
            series: 'N/A',
            language: 'en',
            notes: 0,
            highlights: 0,
            pages: 100,
            last_open: 1760000000,
          },
        ],
        []
      );

      expect(await db('book').where({ md5: book.md5 })).toEqual([
        expect.objectContaining({ title: 'Dune', authors: 'Frank Herbert', series: 'Dune #1' }),
      ]);
    });

    it('stores empty authors and series as a sync does', async () => {
      const book = await createBook(db);

      const response = await request(app)
        .put(`/books/${book.id}/details`)
        .send({ title: 'Title', authors: '', series: '  ' });
      expect(response.status).toBe(200);

      const updated = await db('book').where({ id: book.id }).first();
      expect(updated).toEqual(expect.objectContaining({ authors: 'N/A', series: 'N/A' }));
    });

    it.each([
      [{ title: ' ', authors: '', series: '' }, 'Title must not be empty'],
      [{ title: 'Title', authors: '' }, 'Missing required fields'],
    ])('refuses %j', async (body, error) => {
      const book = await createBook(db, { title: 'Old title' });

      const response = await request(app).put(`/books/${book.id}/details`).send(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error });
      expect((await db('book').where({ id: book.id }).first()).title).toBe('Old title');
    });
  });

  describe('PUT /books/:bookId/reference_pages', () => {
    it('updates reference pages', async () => {
      const book = await createBook(db, { reference_pages: 100 });

      const response = await request(app)
        .put(`/books/${book.id}/reference_pages`)
        .send({ reference_pages: 250 });
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ message: 'Reference pages updated' });
    });

    it('returns 400 when reference_pages is missing', async () => {
      const book = await createBook(db);

      const response = await request(app).put(`/books/${book.id}/reference_pages`).send({});
      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Missing required fields' });
    });
  });

  describe('PUT /books/:bookId/status', () => {
    it('sets a status override', async () => {
      const book = await createBook(db);

      const response = await request(app).put(`/books/${book.id}/status`).send({ status: 'read' });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ message: 'Book status updated' });

      const updated = await db('book').where({ id: book.id }).first();
      expect(updated.status_override).toBe('read');
    });

    it('clears the override when the status is null', async () => {
      const book = await createBook(db, { status_override: 'read' });

      const response = await request(app).put(`/books/${book.id}/status`).send({ status: null });

      expect(response.status).toBe(200);

      const updated = await db('book').where({ id: book.id }).first();
      expect(updated.status_override).toBeNull();
    });

    it('returns 400 for an unknown status', async () => {
      const book = await createBook(db);

      const response = await request(app)
        .put(`/books/${book.id}/status`)
        .send({ status: 'finished' });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Invalid status' });
    });
  });
});
