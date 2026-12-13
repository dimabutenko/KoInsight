import { ReadingStatus } from '@koinsight/common/types/book';
import { NextFunction, Request, Response, Router } from 'express';
import { bookNotesRouter } from '../book-notes/book-notes-router';
import { BooksRepository } from './books-repository';
import { BooksService } from './books-service';
import { coversRouter } from './covers/covers-router';
import { ExportService } from './export/export-service';
import { exportFileName } from './export/markdown-export';
import { getBookById } from './get-book-by-id-middleware';

const router = Router();

const READING_STATUSES: ReadingStatus[] = ['reading', 'read'];
// What KOReader statistics store for a book without authors or series
const MISSING_VALUE = 'N/A';

router.use('/:bookId/cover', coversRouter);
router.use('/:bookId/notes', bookNotesRouter);

/**
 * Get all books with attached entity data
 */
router.get('/', async (req: Request, res: Response) => {
  const returnDeleted = Boolean(req.query.showHidden && req.query.showHidden === 'true');
  const books = await BooksRepository.getAllWithData(returnDeleted);
  res.status(200).json(books);
});

function sendMarkdown(res: Response, fileName: string, markdown: string) {
  // `attachment` encodes a non-Latin name; the type must be set after it.
  res.attachment(fileName).type('text/markdown; charset=utf-8').send(markdown);
}

/**
 * Notes and highlights of all visible books as one Markdown file.
 * Declared before `/:bookId`, which would take "export" for an ID.
 */
router.get('/export', async (_: Request, res: Response) => {
  const markdown = await ExportService.books(await BooksRepository.getAll());
  sendMarkdown(res, 'koinsight-highlights.md', markdown);
});

/**
 * Notes and highlights of one book as a Markdown file
 */
router.get('/:bookId/export', getBookById, async (req: Request, res: Response) => {
  const book = req.book!;
  sendMarkdown(res, exportFileName(book.title), await ExportService.book(book));
});

/**
 * Get a book with attached entity data by ID
 */
router.get('/:bookId', getBookById, async (req: Request, res: Response, next: NextFunction) => {
  const book = req.book!;
  const includeDeleted = req.query.includeDeleted === 'true';
  const bookWithData = await BooksService.withData(book, includeDeleted);
  res.status(200).json(bookWithData);
});

/**
 * Delete a book by ID
 */
router.delete('/:bookId', getBookById, async (req: Request, res: Response) => {
  const book = req.book!;

  try {
    await BooksRepository.delete(book);
    res.status(200).json({ message: 'Book deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to delete book' });
  }
});

router.put('/:bookId/hide', getBookById, async (req: Request, res: Response) => {
  const book = req.book!;
  const hidden = req.body.hidden;

  if (hidden === undefined || hidden === null) {
    res.status(400).json({ error: 'Missing required fields' });
    return;
  }

  try {
    await BooksRepository.softDelete(book.id, hidden);
    res.status(200).json({ message: `Book ${hidden ? 'hidden' : 'shown'}` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update book visibility' });
  }
});

/**
 * Adds a new genre to a book
 */
router.post('/:bookId/genres', getBookById, async (req: Request, res: Response) => {
  const book = req.book!;
  const { genreName } = req.body;

  if (!genreName) {
    res.status(400).json({ error: 'Missing required fields' });
    return;
  }

  try {
    await BooksRepository.addGenre(book.md5, genreName);
    res.status(200).json({ message: 'Genre added' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to add genre' });
  }
});

/**
 * Corrects a book's title, authors and series
 */
router.put('/:bookId/details', getBookById, async (req: Request, res: Response) => {
  const book = req.book!;
  const { title, authors, series } = req.body;

  if ([title, authors, series].some((value) => typeof value !== 'string')) {
    res.status(400).json({ error: 'Missing required fields' });
    return;
  }

  if (!title.trim()) {
    res.status(400).json({ error: 'Title must not be empty' });
    return;
  }

  try {
    await BooksRepository.setDetails(book.id, {
      title: title.trim(),
      authors: authors.trim() || MISSING_VALUE,
      series: series.trim() || MISSING_VALUE,
    });
    res.status(200).json({ message: 'Book details updated' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update book details' });
  }
});

/**
 * Updates a book's reference pages
 */
router.put('/:bookId/reference_pages', getBookById, async (req: Request, res: Response) => {
  const book = req.book!;
  const { reference_pages } = req.body;

  if (reference_pages === undefined || reference_pages === null) {
    res.status(400).json({ error: 'Missing required fields' });
    return;
  }

  try {
    await BooksRepository.setReferencePages(book.id, reference_pages);
    res.status(200).json({ message: 'Reference pages updated' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update reference pages' });
  }
});

/**
 * Overrides a book's reading status. `null` clears the override and falls back
 * to the status derived from the reading statistics.
 */
router.put('/:bookId/status', getBookById, async (req: Request, res: Response) => {
  const book = req.book!;
  const { status } = req.body;

  if (status !== null && !READING_STATUSES.includes(status)) {
    res.status(400).json({ error: 'Invalid status' });
    return;
  }

  try {
    await BooksRepository.setStatusOverride(book.id, status);
    res.status(200).json({ message: 'Book status updated' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update book status' });
  }
});

export { router as booksRouter };
