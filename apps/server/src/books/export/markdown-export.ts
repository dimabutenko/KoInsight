import { Annotation, Book, BookNote } from '@koinsight/common/types';

export type BookExport = {
  book: Book;
  notes: BookNote[];
  highlights: Annotation[];
};

// What KOReader statistics store for a book without authors or series
const MISSING_VALUE = 'N/A';

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

/** Keeps text from the book or the user from being read as Markdown markup. */
export function escapeMarkdown(line: string): string {
  return (
    line
      // Leading white space would turn the line into a code block.
      .trim()
      .replace(/[\\`*_[\]<>&|~]/g, '\\$&')
      .replace(/^([#+\-=])/, '\\$1')
      .replace(/^(\d+)([.)])/, '$1\\$2')
  );
}

/** Each line of the source stays a paragraph of its own. */
function paragraphs(text: string): string[] {
  return text.split(/\r?\n/).map(escapeMarkdown).filter(Boolean);
}

function datePart(value: string): string {
  return /^\d{4}-\d{2}-\d{2}/.exec(value)?.[0] ?? value;
}

/** Devices paginate differently, so the order is by the position within the document. */
function position({ pageno, total_pages }: Annotation): number {
  return pageno && total_pages ? pageno / total_pages : 1;
}

function formatHighlight(highlight: Annotation): string {
  const meta = [
    highlight.chapter && escapeMarkdown(oneLine(highlight.chapter)),
    highlight.pageno && `p. ${highlight.pageno}`,
    highlight.datetime && datePart(highlight.datetime),
  ].filter(Boolean);

  const blocks = [
    paragraphs(highlight.text ?? '')
      .map((line) => `> ${line}`)
      .join('\n>\n'),
    paragraphs(highlight.note ?? '').join('\n\n'),
    meta.length ? `*${meta.join(' · ')}*` : '',
  ];

  return blocks.filter(Boolean).join('\n\n');
}

export function formatBook({ book, notes, highlights }: BookExport): string {
  const blocks = [`# ${escapeMarkdown(oneLine(book.title))}`];

  const authors = (book.authors ?? '')
    .split('\n')
    .map((author) => author.trim())
    .filter((author) => author && author !== MISSING_VALUE);
  if (authors.length) {
    blocks.push(escapeMarkdown(authors.join(', ')));
  }
  if (book.series && book.series !== MISSING_VALUE) {
    blocks.push(`Series: ${escapeMarkdown(oneLine(book.series))}`);
  }

  if (notes.length) {
    blocks.push('## Notes');
    const oldestFirst = [...notes].sort((a, b) => a.id - b.id);
    blocks.push(
      oldestFirst
        .map((note) =>
          [...paragraphs(note.text), `*${datePart(String(note.created_at))}*`].join('\n\n')
        )
        .join('\n\n---\n\n')
    );
  }

  if (highlights.length) {
    blocks.push('## Highlights');
    const inPageOrder = [...highlights].sort(
      (a, b) => position(a) - position(b) || a.datetime.localeCompare(b.datetime)
    );
    blocks.push(inPageOrder.map(formatHighlight).join('\n\n---\n\n'));
  }

  return `${blocks.join('\n\n')}\n`;
}

/** A download name without the characters some file system refuses. */
export function exportFileName(title: string): string {
  const name = oneLine(title.replace(/[\\/:*?"<>|\p{Cc}]/gu, ' '))
    // Short enough for 255 bytes even in a script with 3 bytes per letter
    .slice(0, 80)
    .replace(/^\.+|[. ]+$/g, '')
    .trim();

  return `${name || 'book'}.md`;
}
