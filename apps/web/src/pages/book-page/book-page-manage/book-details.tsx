import { Book } from '@koinsight/common/types';
import { Button, Stack, Text, Textarea, TextInput, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { FormEvent, useState } from 'react';
import { mutate } from 'swr';
import { updateBookDetails } from '../../../api/books';

export type BookDetailsProps = {
  book: Book;
};

// KOReader stores a missing value as "N/A": show it as an empty field.
const toField = (value: string | null) => (!value || value === 'N/A' ? '' : value);

export function BookDetails({ book }: BookDetailsProps) {
  const [title, setTitle] = useState(book.title);
  const [authors, setAuthors] = useState(toField(book.authors));
  const [series, setSeries] = useState(toField(book.series));

  const [updateLoading, setUpdateLoading] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      setUpdateLoading(true);
      await updateBookDetails(book.id, { title, authors, series });

      // useBooks is keyed by ['books', showHidden], so a plain 'books' key would not match it.
      await mutate((key) => Array.isArray(key) && key[0] === 'books');
      await mutate(`books/${book.id}`);

      notifications.show({
        title: 'Book details updated',
        message: `"${title.trim()}" updated successfully.`,
        color: 'green',
        position: 'top-center',
      });
    } catch (error) {
      notifications.show({
        title: 'Failed to update book details',
        message: '',
        color: 'red',
        position: 'top-center',
      });
    } finally {
      setUpdateLoading(false);
    }
  };

  return (
    <form onSubmit={onSubmit} style={{ width: '100%', maxWidth: 480 }}>
      <Title order={3} mb="md">
        Book details
      </Title>
      <Text size="sm" mb="md" lh="xl">
        Changed only in KoInsight. The next sync keeps your values, and the file on the reader stays
        as it is.
      </Text>
      <Stack gap="sm" align="flex-start">
        <TextInput
          w="100%"
          label="Title"
          value={title}
          error={title.trim() ? undefined : 'Title must not be empty'}
          onChange={(e) => setTitle(e.currentTarget.value)}
        />
        {/* KOReader separates several authors with line breaks. */}
        <Textarea
          w="100%"
          label="Authors"
          description="One author per line"
          autosize
          value={authors}
          onChange={(e) => setAuthors(e.currentTarget.value)}
        />
        <TextInput
          w="100%"
          label="Series"
          value={series}
          onChange={(e) => setSeries(e.currentTarget.value)}
        />
        <Button type="submit" variant="subtle" loading={updateLoading} disabled={!title.trim()}>
          Save details
        </Button>
      </Stack>
    </form>
  );
}
