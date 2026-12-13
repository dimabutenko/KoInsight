import express from 'express';
import request from 'supertest';
import { createDevice } from '../db/factories/device-factory';
import { createProgress } from '../db/factories/progress-factory';
import { createUser } from '../db/factories/user-factory';
import { db } from '../knex';
import { progressListRouter } from './kosync-router';

describe('progress list router', () => {
  const app = express();
  app.use(progressListRouter);

  it('deletes one record and keeps the others and the account', async () => {
    const user = await createUser(db);
    const device = await createDevice(db);
    const removed = await createProgress(db, user, device, 'first');
    const kept = await createProgress(db, user, device, 'second');

    const listed = await request(app).get('/syncs/progress');
    expect(listed.body.map((p: { id: number }) => p.id)).toEqual([removed.id, kept.id]);

    const response = await request(app).delete(`/syncs/progress/${removed.id}`);

    expect(response.status).toBe(200);
    expect(await db('progress').select('id')).toEqual([{ id: kept.id }]);
    expect(await db('user').where({ id: user.id })).toHaveLength(1);
  });

  it.each(['999999', 'abc'])('answers 404 for the unknown record %s', async (id) => {
    expect((await request(app).delete(`/syncs/progress/${id}`)).status).toBe(404);
  });
});
