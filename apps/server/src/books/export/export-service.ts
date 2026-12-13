import { Book } from '@koinsight/common/types';
import { AnnotationsRepository } from '../../annotations/annotations-repository';
import { BookNotesRepository } from '../../book-notes/book-notes-repository';
import { BookExport, formatBook } from './markdown-export';

async function collect(book: Book): Promise<BookExport> {
  const [notes, annotations] = await Promise.all([
    BookNotesRepository.getByBookMd5(book.md5),
    AnnotationsRepository.getByBookMd5(book.md5),
  ]);

  return {
    book,
    notes,
    highlights: annotations.filter((a) => !a.deleted && a.annotation_type !== 'bookmark'),
  };
}

export class ExportService {
  static async book(book: Book): Promise<string> {
    return formatBook(await collect(book));
  }

  /** Books without notes and highlights are left out. */
  static async books(books: Book[]): Promise<string> {
    const sorted = [...books].sort((a, b) => a.title.localeCompare(b.title));
    const exports: string[] = [];

    for (const book of sorted) {
      const data = await collect(book);
      if (data.notes.length || data.highlights.length) {
        exports.push(formatBook(data));
      }
    }

    return exports.join('\n');
  }
}
