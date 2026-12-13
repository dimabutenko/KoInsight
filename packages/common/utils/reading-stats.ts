import type { Book } from '../types/book';
import type { PageStat } from '../types/page-stat';

/**
 * Pages of the given page stats, in reference pages where the book has them; otherwise
 * each stat counts as one page. Not rounded, so that sums of it stay exact.
 */
export function countPages(
  stats: PageStat[],
  booksByMd5: Record<string, Pick<Book, 'reference_pages'> | undefined>
): number {
  return stats.reduce((pages, stat) => {
    const referencePages = booksByMd5[stat.book_md5]?.reference_pages;
    return pages + (stat.total_pages && referencePages ? referencePages / stat.total_pages : 1);
  }, 0);
}

/** Number of the calendar day in the local time zone; unaffected by daylight saving time. */
function dayNumber(timestamp: number): number {
  const date = new Date(timestamp);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
}

/**
 * Runs of consecutive days with reading, by the time zone of the caller. The current
 * run stays alive until a whole day passes without reading: it may end today or yesterday.
 */
export function readingStreaks(
  startTimes: number[],
  now: number = Date.now()
): { current: number; longest: number } {
  const days = [...new Set(startTimes.map(dayNumber))].sort((a, b) => a - b);

  let longest = 0;
  let run = 0;
  days.forEach((day, i) => {
    run = day - days[i - 1] === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  });

  // A reader's clock ahead of this one can put the last day after today.
  const alive = days.length > 0 && dayNumber(now) - days[days.length - 1] <= 1;

  return { current: alive ? run : 0, longest };
}
