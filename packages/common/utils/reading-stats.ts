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

/** Days the pace is measured over, today included. */
const PACE_DAYS = 14;
/** Without reading for longer than this, the book is taken as put aside. */
const MAX_IDLE_DAYS = 7;

/**
 * When a book will be finished at the recent pace: the gain of position per calendar day,
 * days without reading included. Positions are shares of the page count of their own session,
 * so that devices with different page counts can be compared.
 * Null when the data is too little or too old to tell.
 */
export function finishForecast(
  stats: Pick<PageStat, 'start_time' | 'page' | 'total_pages'>[],
  now: number = Date.now()
): { finishDate: Date; sharePerDay: number } | null {
  const position = (page: number, total: number) => Math.min(1, Math.max(0, page / total));

  const sessions = stats
    .filter((stat) => stat.total_pages > 0)
    .map((stat) => ({
      time: stat.start_time,
      day: dayNumber(stat.start_time),
      start: position(stat.page - 1, stat.total_pages),
      end: position(stat.page, stat.total_pages),
    }))
    // The same order as the current page of the server: by time, then by position.
    .sort((a, b) => a.time - b.time || a.end - b.end);

  if (sessions.length === 0) return null;

  const today = dayNumber(now);
  const windowStart = today - PACE_DAYS + 1;
  const latest = sessions[sessions.length - 1];
  const recent = sessions.filter((session) => session.day >= windowStart);

  if (new Set(recent.map((session) => session.day)).size < 2) return null;
  if (today - latest.day > MAX_IDLE_DAYS) return null;

  const before = sessions[sessions.length - recent.length - 1];
  const gain = latest.end - (before ? before.end : recent[0].start);
  const remaining = 1 - latest.end;

  if (gain <= 0 || remaining <= 0) return null;

  const days = before ? PACE_DAYS : today - recent[0].day + 1;
  const sharePerDay = gain / days;
  const daysLeft = Math.ceil(remaining / sharePerDay);

  if (daysLeft > 365) return null;

  const finishDate = new Date(now);
  finishDate.setDate(finishDate.getDate() + daysLeft);

  return { finishDate, sharePerDay };
}
