import { countPages, finishForecast, readingStreaks } from '@koinsight/common/utils/reading-stats';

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

describe('finishForecast', () => {
  // Local time, March 2026; the window of 14 days before the 20th starts on the 7th
  const at = (day: number, page: number, total_pages = 100, hour = 12) => ({
    start_time: new Date(2026, 2, day, hour).getTime(),
    page,
    total_pages,
  });
  const now = new Date(2026, 2, 20, 18).getTime();
  const dateOf = (day: number) => new Date(2026, 2, day, 18);

  it('measures a book started within the window from its first session', () => {
    // 20 pages in 4 days, 80 to go
    const forecast = finishForecast([at(17, 1), at(19, 12), at(20, 20)], now);
    expect(forecast).toEqual({ finishDate: dateOf(36), sharePerDay: 0.05 });
  });

  it('measures an older book over the whole window, days without reading included', () => {
    // 28 pages in 14 days, 42 to go
    const forecast = finishForecast([at(1, 30), at(5, 42), at(10, 50), at(18, 58)], now);
    expect(forecast?.sharePerDay).toBeCloseTo(16 / 100 / 14);
    expect(forecast?.finishDate).toEqual(dateOf(57));
  });

  it('counts the gain after a long pause from where the book was left', () => {
    const forecast = finishForecast([at(-60, 40), at(18, 47), at(19, 54)], now);
    expect(forecast?.sharePerDay).toBeCloseTo(0.01);
    expect(forecast?.finishDate).toEqual(dateOf(66));
  });

  it('compares devices with different page counts', () => {
    const forecast = finishForecast([at(19, 1, 100), at(20, 40, 200)], now);
    expect(forecast?.sharePerDay).toBeCloseTo(0.1);
  });

  it('tells nothing from one day of reading', () => {
    expect(finishForecast([at(20, 1), at(20, 30, 100, 13)], now)).toBeNull();
    expect(finishForecast([at(1, 10), at(20, 30)], now)).toBeNull();
    expect(finishForecast([], now)).toBeNull();
  });

  it('tells nothing after a week without reading', () => {
    expect(finishForecast([at(11, 1), at(12, 30)], now)).toBeNull();
    expect(finishForecast([at(12, 1), at(13, 30)], now)).not.toBeNull();
  });

  it('tells nothing after a jump backwards', () => {
    expect(finishForecast([at(1, 60), at(18, 61), at(20, 10)], now)).toBeNull();
  });

  it('tells nothing for a finished book', () => {
    expect(finishForecast([at(19, 50), at(20, 100)], now)).toBeNull();
  });

  it('tells nothing when the end is more than a year away', () => {
    expect(
      finishForecast([at(1, 10, 100000), at(18, 11, 100000), at(19, 12, 100000)], now)
    ).toBeNull();
  });
});
