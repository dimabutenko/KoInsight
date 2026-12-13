import { countPages, readingStreaks } from '@koinsight/common/utils/reading-stats';

describe('readingStreaks', () => {
  // Local time, so that the days are the same in any time zone
  const at = (day: number, hour = 12) => new Date(2026, 2, day, hour).getTime();
  const now = at(20);

  it('is zero without data', () => {
    expect(readingStreaks([], now)).toEqual({ current: 0, longest: 0 });
  });

  it('counts a run that ends today', () => {
    expect(readingStreaks([at(18), at(19), at(20)], now)).toEqual({ current: 3, longest: 3 });
  });

  it('keeps a run that ends yesterday alive', () => {
    expect(readingStreaks([at(18), at(19)], now)).toEqual({ current: 2, longest: 2 });
  });

  it('ends the current run after a day without reading', () => {
    expect(readingStreaks([at(17), at(18)], now)).toEqual({ current: 0, longest: 2 });
  });

  it('finds the longest run before a gap, in unsorted data with repeated days', () => {
    const times = [at(20), at(3, 23), at(1), at(2), at(2, 13), at(4, 0), at(19)];
    expect(readingStreaks(times, now)).toEqual({ current: 2, longest: 4 });
  });

  it('runs on across months and a change to summer time', () => {
    const times = Array.from({ length: 70 }, (_, i) => new Date(2026, 1, 1 + i, 0, 30).getTime());
    expect(readingStreaks(times, times.at(-1))).toEqual({ current: 70, longest: 70 });
  });
});

describe('countPages', () => {
  const stat = (book_md5: string, total_pages: number) => ({
    book_md5,
    total_pages,
    page: 1,
    start_time: 0,
    duration: 1,
    device_id: 'd',
  });

  it('scales to reference pages where the book has them', () => {
    const books = { a: { reference_pages: 300 }, b: { reference_pages: null } };
    expect(countPages([stat('a', 100), stat('b', 100), stat('unknown', 100)], books)).toBe(5);
  });
});
