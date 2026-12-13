import { ReadingGoal, ReadingGoalResponse } from '@koinsight/common/types';
import { Request, Response, Router } from 'express';
import { GoalRepository } from './goal-repository';

const MINUTES_PER_DAY = 24 * 60;

const router = Router();

/**
 * The daily goal and the reading time since `since`: the start of the day of the browser,
 * so that "today" means the same as in the calendar.
 */
router.get('/', async (req: Request, res: Response) => {
  const since = Number(req.query.since);

  if (!Number.isFinite(since) || since <= 0) {
    res.status(400).json({ error: 'since is required, in milliseconds' });
    return;
  }

  const response: ReadingGoalResponse = {
    minutes: await GoalRepository.getDailyMinutes(),
    read_seconds: await GoalRepository.readSecondsSince(since),
  };

  res.status(200).json(response);
});

/**
 * Set the daily goal; null turns it off
 */
router.put('/', async (req: Request, res: Response) => {
  const minutes = req.body?.minutes;
  const valid = Number.isInteger(minutes) && minutes >= 1 && minutes <= MINUTES_PER_DAY;

  if (minutes !== null && !valid) {
    res.status(400).json({ error: `minutes must be null or from 1 to ${MINUTES_PER_DAY}` });
    return;
  }

  await GoalRepository.setDailyMinutes(minutes);
  const response: ReadingGoal = { minutes };
  res.status(200).json(response);
});

export { router as goalRouter };
