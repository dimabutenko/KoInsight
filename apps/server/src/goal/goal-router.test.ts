import express from 'express';
import request from 'supertest';
import { createBook } from '../db/factories/book-factory';
import { db } from '../knex';
import { goalRouter } from './goal-router';

describe('goal-router', () => {
  const app = express();
  app.use(express.json());
  app.use('/goal', goalRouter);

  const since = Date.UTC(2026, 2, 20);

  async function addSession(book_md5: string, secondsAfter: number, duration: number) {
    await db('page_stat').insert({
      book_md5,
      device_id: 'device',
      page: 1,
      total_pages: 100,
      start_time: since / 1000 + secondsAfter,
      duration,
    });
  }

  beforeEach(async () => {
    await db('device').insert({ id: 'device', model: 'Reader' });
  });

  it('has no goal and no reading at first', async () => {
    const response = await request(app).get(`/goal?since=${since}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ minutes: null, read_seconds: 0 });
  });

  it('sets, changes and turns off the goal', async () => {
    const minutes = async () => (await request(app).get(`/goal?since=${since}`)).body.minutes;

    await request(app).put('/goal').send({ minutes: 30 }).expect(200);
    expect(await minutes()).toBe(30);

    await request(app).put('/goal').send({ minutes: 45 }).expect(200);
    expect(await minutes()).toBe(45);
    expect(await db('reading_goal')).toHaveLength(1);

    await request(app).put('/goal').send({ minutes: null }).expect(200);
    expect(await minutes()).toBeNull();
  });

  it.each([{}, { minutes: 0 }, { minutes: 1441 }, { minutes: 1.5 }, { minutes: '30' }])(
    'rejects %j',
    async (body) => {
      await request(app).put('/goal').send(body).expect(400);
    }
  );

  it('needs the start of the day', async () => {
    await request(app).get('/goal').expect(400);
    await request(app).get('/goal?since=today').expect(400);
  });

  it('adds up the reading since then, without hidden books', async () => {
    const book = await createBook(db);
    const other = await createBook(db);
    const hidden = await createBook(db, { soft_deleted: true });
    await addSession(book.md5, -1, 1000);
    await addSession(book.md5, 0, 60);
    await addSession(other.md5, 3600, 30);
    await addSession(hidden.md5, 7200, 500);

    const response = await request(app).get(`/goal?since=${since}`);

    expect(response.body.read_seconds).toBe(90);
  });
});
