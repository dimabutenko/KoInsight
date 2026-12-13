/** A highlight with the book it was made in. */
export type Highlight = {
  id: number;
  text: string;
  note: string | null;
  chapter: string | null;
  book_id: number;
  book_title: string;
  book_authors: string;
};

export type RandomHighlightResponse = {
  /** Null while there is nothing to show. */
  highlight: Highlight | null;
};
