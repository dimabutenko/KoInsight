import { ReadingGoal, ReadingGoalResponse } from '@koinsight/common/types';
import { startOfDay } from 'date-fns';
import useSWR from 'swr';
import { fetchFromAPI } from './api';

export function useReadingGoal() {
  // The day is taken when asking, not when the page was opened
  return useSWR('goal', () =>
    fetchFromAPI<ReadingGoalResponse>('goal', 'GET', { since: startOfDay(Date.now()).getTime() })
  );
}

export async function setDailyGoal(minutes: ReadingGoal['minutes']) {
  return fetchFromAPI<ReadingGoal>('goal', 'PUT', { minutes });
}
