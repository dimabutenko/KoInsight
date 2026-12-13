import { db } from '../knex';

export class GoalRepository {
  static async getDailyMinutes(): Promise<number | null> {
    const row = await db('reading_goal').first('daily_minutes');
    return row?.daily_minutes ?? null;
  }

  static async setDailyMinutes(minutes: number | null): Promise<void> {
    await db.transaction(async (trx) => {
      await trx('reading_goal').delete();
      if (minutes !== null) {
        await trx('reading_goal').insert({ daily_minutes: minutes });
      }
    });
  }

  /** Reading time of the sessions started at `since` (milliseconds) or later, hidden books left out. */
  static async readSecondsSince(since: number): Promise<number> {
    const row = await db('page_stat')
      .join('book', 'page_stat.book_md5', 'book.md5')
      .where('book.soft_deleted', false)
      .where('page_stat.start_time', '>=', Math.ceil(since / 1000))
      .sum({ seconds: 'page_stat.duration' })
      .first();

    return Number(row?.seconds ?? 0);
  }
}
