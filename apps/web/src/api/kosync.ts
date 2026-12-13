import { Progress, ProgressWithUsername } from '@koinsight/common/types/progress';
import useSWR from 'swr';
import { SERVER_URL } from './api';

export function useProgresses() {
  return useSWR(
    'progresses',
    () =>
      fetch(`${SERVER_URL}/syncs/progress`).then(
        (res) => res.json() as Promise<ProgressWithUsername[]>
      ),
    { fallbackData: [] }
  );
}

export async function deleteProgress(id: Progress['id']) {
  const response = await fetch(`${SERVER_URL}/syncs/progress/${id}`, { method: 'DELETE' });
  if (!response.ok) {
    throw new Error(`Failed to delete progress ${id}`);
  }
}
