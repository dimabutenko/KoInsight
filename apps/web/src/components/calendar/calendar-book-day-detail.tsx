import { BookWithData, PageStat } from '@koinsight/common/types';
import { Stack, Text } from '@mantine/core';
import { sum } from 'ramda';
import { JSX, ReactNode } from 'react';
import { describeReferencePageRange, getReferencePageRange } from '../../utils/book-progress';
import { formatSecondsToHumanReadable } from '../../utils/dates';

type CalendarBookDayDetailProps = {
  book: BookWithData;
  events: PageStat[];
  /** Shown instead of the plain book title, e.g. a link to the book. */
  title?: ReactNode;
};

/** One book of one day, spelled out for the phone drawer (a cell has room for a dot only). */
export function CalendarBookDayDetail({
  book,
  events,
  title,
}: CalendarBookDayDetailProps): JSX.Element {
  const { from, to, count } = describeReferencePageRange(getReferencePageRange(book, events));

  return (
    <Stack gap={2}>
      {title ?? <Text fw={700}>{book.title}</Text>}
      <Text size="sm">
        {formatSecondsToHumanReadable(sum(events.map((event) => event.duration)))}
      </Text>
      <Text size="sm" c="dimmed">
        Pages read: {from} - {to} ({count} {count === 1 ? 'page' : 'pages'})
      </Text>
    </Stack>
  );
}
