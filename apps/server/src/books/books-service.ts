import { Book, BookDevice, BookWithData, PageStat, ReadingStatus } from '@koinsight/common/types';
import { normalizeRanges, Range, totalRangeLength } from '@koinsight/common/utils/ranges';
import { startOfDay } from 'date-fns';
import { AnnotationsRepository } from '../annotations/annotations-repository';
import { GenreRepository } from '../genres/genre-repository';
import { StatsRepository } from '../stats/stats-repository';
import { BooksRepository } from './books-repository';

export class BooksService {
  static getTotalPages(book: Book, bookDevices: BookDevice[]): number {
    return book.reference_pages || Math.max(0, ...bookDevices.map((device) => device.pages || 0));
  }

  static getTotalReadTime(bookDevices: BookDevice[]): number {
    return bookDevices.reduce((acc, device) => acc + device.total_read_time, 0);
  }

  static getStartedReading(stats: PageStat[]): number {
    if (stats.length === 0) return 0;
    return stats.reduce((acc, stat) => Math.min(acc, stat.start_time), Infinity);
  }

  static getLastOpen(bookDevices: BookDevice[]): number {
    return bookDevices.reduce((acc, device) => Math.max(acc, device.last_open), 0);
  }

  static getReadPerDay(stats: PageStat[]): Record<string, number> {
    return stats.reduce(
      (acc, stat) => {
        const day = startOfDay(stat.start_time).getTime();
        acc[day] = (acc[day] || 0) + stat.duration;

        return acc;
      },
      {} as Record<string, number>
    );
  }

  static getUniqueReadPages(book: Book, stats: PageStat[]): number {
    const readPages: Range[] = [];

    stats.forEach((stat) => {
      if (book.reference_pages) {
        const startRefPage = (Math.max(stat.page - 1, 0) * book.reference_pages) / stat.total_pages;
        const endRefPage = (stat.page * book.reference_pages) / stat.total_pages;

        const range = [startRefPage, endRefPage] as Range;

        readPages.push(range);
      } else {
        readPages.push([Math.max(stat.page - 1, 0), stat.page]);
      }
    });

    return Math.round(totalRangeLength(normalizeRanges(readPages)));
  }

  static getTotalReadPages(book: Book, stats: PageStat[]): number {
    return Math.round(
      stats.reduce((acc, stat) => {
        if (book.reference_pages) {
          return acc + (1 / stat.total_pages) * book.reference_pages;
        } else {
          return acc + 1;
        }
      }, 0)
    );
  }

  /**
   * How far into the book a session was, from 0 to 1. Devices (and font sizes) have different
   * page counts, so a page number only means something against the page count of its own session.
   */
  private static getPosition(stat: PageStat): number {
    return stat.total_pages > 0 ? Math.min(1, stat.page / stat.total_pages) : 0;
  }

  /**
   * Where the book is right now, in pages of the book (`totalPages`): the position of the most
   * recent session on any device.
   *
   * Deliberately not the furthest position ever reached — books with a glossary or dictionary
   * at the end would get stuck at 100% after a single lookup.
   */
  static getCurrentPage(totalPages: number, stats: PageStat[]): number {
    if (stats.length === 0) return 0;

    const latest = stats.reduce((a, b) =>
      b.start_time > a.start_time ||
      (b.start_time === a.start_time && this.getPosition(b) > this.getPosition(a))
        ? b
        : a
    );

    return Math.round(this.getPosition(latest) * totalPages);
  }

  /** Furthest page of the book ever reached on any device. */
  static getMaxReadPage(totalPages: number, stats: PageStat[]): number {
    const furthest = stats.reduce((acc, stat) => Math.max(acc, this.getPosition(stat)), 0);

    return Math.round(furthest * totalPages);
  }

  static getReadPercentage(totalPages: number, currentPage: number): number {
    if (totalPages <= 0) return 0;

    return Math.min(100, Math.round((currentPage / totalPages) * 100));
  }

  static getStatus(book: Book, stats: PageStat[]): ReadingStatus {
    if (book.status_override) {
      return book.status_override;
    }

    // One page of slack: the last page is often not recorded. Compared within one session, so
    // that the page counts of different devices do not matter.
    const reachedEnd = stats.some(
      (stat) => stat.total_pages > 0 && stat.page >= stat.total_pages - 1
    );

    return reachedEnd ? 'read' : 'reading';
  }

  static async withData(book: Book, includeDeleted = false): Promise<BookWithData> {
    const stats = await StatsRepository.getByBookMD5(book.md5);
    const bookDevices = await BooksRepository.getBookDevices(book.md5);
    const genres = await GenreRepository.getByBookMd5(book.md5);

    // Get annotations data
    const annotations = await AnnotationsRepository.getByBookMd5(book.md5);
    const annotationCounts = await AnnotationsRepository.getCountsByType(book.md5);
    const deletedCount = await AnnotationsRepository.getDeletedCount(book.md5);

    const total_pages = this.getTotalPages(book, bookDevices);
    const total_read_time = this.getTotalReadTime(bookDevices);
    const started_reading = this.getStartedReading(stats);
    const last_open = this.getLastOpen(bookDevices);
    const read_per_day = this.getReadPerDay(stats);
    const total_read_pages = this.getTotalReadPages(book, stats);
    const unique_read_pages = this.getUniqueReadPages(book, stats);
    const current_page = this.getCurrentPage(total_pages, stats);
    const max_read_page = this.getMaxReadPage(total_pages, stats);
    const read_percentage = this.getReadPercentage(total_pages, current_page);
    const status = this.getStatus(book, stats);

    const response: BookWithData = {
      ...book,
      stats,
      device_data: bookDevices,
      started_reading,
      read_per_day,
      total_read_time,
      total_read_pages,
      unique_read_pages,
      current_page,
      max_read_page,
      read_percentage,
      status,
      total_pages,
      last_open,
      genres,
      notes: bookDevices.reduce((acc, device) => acc + device.notes, 0),
      highlights: bookDevices.reduce((acc, device) => acc + device.highlights, 0),
      // Annotation data
      annotations,
      highlights_count: annotationCounts.highlight,
      notes_count: annotationCounts.note,
      bookmarks_count: annotationCounts.bookmark,
      deleted_count: deletedCount,
    };

    return response;
  }
}
