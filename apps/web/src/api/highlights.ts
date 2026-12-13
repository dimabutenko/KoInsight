import { RandomHighlightResponse } from '@koinsight/common/types';
import { fetchFromAPI } from './api';

export async function fetchRandomHighlight(except?: number) {
  return fetchFromAPI<RandomHighlightResponse>(
    'highlights/random',
    'GET',
    except ? { except } : null
  );
}
