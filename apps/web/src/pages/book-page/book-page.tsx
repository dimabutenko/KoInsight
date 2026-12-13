import { BookWithData } from '@koinsight/common/types';
import { finishForecast } from '@koinsight/common/utils/reading-stats';
import {
  Badge,
  Box,
  Button,
  Flex,
  Group,
  Loader,
  Menu,
  Paper,
  RingProgress,
  Stack,
  Tabs,
  Text,
  UnstyledButton,
} from '@mantine/core';
import {
  IconCalendar,
  IconChevronDown,
  IconClock,
  IconClockHour4,
  IconDownload,
  IconFile,
  IconFlag,
  IconHighlight,
  IconNotes,
  IconRefresh,
  IconSettings,
  IconTable,
} from '@tabler/icons-react';
import { format } from 'date-fns/format';
import { sum } from 'ramda';
import { JSX, useState } from 'react';
import { useParams } from 'react-router';
import { API_URL } from '../../api/api';
import { useBookNotes } from '../../api/book-notes';
import { useBookWithData } from '../../api/use-book-with-data';
import { BookStatusBadge } from '../../components/book-status-badge/book-status-badge';
import { formatSecondsToHumanReadable } from '../../utils/dates';
import { BookCard } from './book-card';
import { BookPageAnnotations } from './book-page-annotations';
import { BookPageCalendar } from './book-page-calendar';
import { BookPageManage } from './book-page-manage/book-page-manage';
import { BookPageNotes } from './book-page-notes';
import { BookPageRaw } from './book-page-raw';

export function BookPage(): JSX.Element {
  const { id } = useParams() as { id: string };
  const { data: book, isLoading, mutate } = useBookWithData(Number(id));
  const { data: notes } = useBookNotes(Number(id));

  const [tabValue, setTabValue] = useState<string | null>('calendar');

  if (isLoading || !book) {
    return (
      <Flex justify="center" align="center" h="100%">
        <Loader />
      </Flex>
    );
  }

  return (
    <Stack gap="md">
      <Group justify="space-between" gap="md">
        <BookCard book={book} />
        <StatsCard book={book} />
      </Group>

      <Group justify="space-between" gap="xs">
        <Group gap="xs">
          {book.genres?.map((genre) => (
            <Badge radius="sm" variant="outline" key={genre.id}>
              {genre.name}
            </Badge>
          ))}
        </Group>
        <Button
          component="a"
          href={`${API_URL}/books/${book.id}/export`}
          download
          variant="default"
          size="xs"
          leftSection={<IconDownload size={14} />}
        >
          Export to Markdown
        </Button>
      </Group>

      <Tabs value={tabValue} onChange={(value) => setTabValue(value)}>
        <Tabs.List style={{ display: 'flex', justifyContent: 'space-between' }}>
          <Flex wrap="wrap">
            <Tabs.Tab value="calendar" leftSection={<IconCalendar size={16} />}>
              Calendar
            </Tabs.Tab>
            <Tabs.Tab value="annotations" leftSection={<IconHighlight size={16} />}>
              <Flex align="center" gap="xs">
                Annotations{' '}
                {book.annotations.length > 0 && (
                  <Badge color="gray" size="xs">
                    {book.annotations.length}
                  </Badge>
                )}
              </Flex>
            </Tabs.Tab>
            <Tabs.Tab value="notes" leftSection={<IconNotes size={16} />}>
              <Flex align="center" gap="xs">
                Notes{' '}
                {notes.length > 0 && (
                  <Badge color="gray" size="xs">
                    {notes.length}
                  </Badge>
                )}
              </Flex>
            </Tabs.Tab>
            <Tabs.Tab value="manage" leftSection={<IconSettings size={16} />}>
              Manage data
            </Tabs.Tab>
            {tabValue === 'raw-values' && (
              <Tabs.Tab value="raw-values" leftSection={<IconTable size={16} />}>
                Raw Values
              </Tabs.Tab>
            )}
          </Flex>
          <Menu position="bottom-end" withArrow>
            <Menu.Target>
              <UnstyledButton
                fz={13}
                px="md"
                py="xs"
                style={{ transition: 'background-color 100ms ease' }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--tab-hover-color)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '';
                }}
              >
                <Flex align="center" gap="xs">
                  <span>Advanced</span>
                  <IconChevronDown size={16} />
                </Flex>
              </UnstyledButton>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item
                leftSection={<IconTable size={16} />}
                onClick={() => setTabValue('raw-values')}
              >
                Raw Values
              </Menu.Item>
              <Menu.Item leftSection={<IconRefresh size={16} />} onClick={() => mutate()}>
                Reload book data
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Tabs.List>

        <Tabs.Panel value="calendar">
          <Box py={20}>
            <BookPageCalendar book={book} />
          </Box>
        </Tabs.Panel>

        <Tabs.Panel value="annotations">
          <Box py={20}>
            <BookPageAnnotations book={book} />
          </Box>
        </Tabs.Panel>

        <Tabs.Panel value="notes">
          <Box py={20}>
            <BookPageNotes book={book} />
          </Box>
        </Tabs.Panel>

        <Tabs.Panel value="raw-values">
          <Box py={20}>
            <BookPageRaw book={book} />
          </Box>
        </Tabs.Panel>

        <Tabs.Panel value="manage">
          <Box py={20}>
            <BookPageManage book={book} />
          </Box>
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}

function StatsCard({ book }: { book: BookWithData }): JSX.Element {
  const bookPages = book.total_pages;
  const progressPages = book.current_page;
  const progressPercent = book.read_percentage;

  const readingDays = book ? Object.keys(book.read_per_day).length : 0;
  const avgPerDay = readingDays > 0 ? (book?.total_read_time ?? 0) / readingDays : 0;

  const forecast = book.status === 'reading' ? finishForecast(book.stats) : null;

  return (
    <Paper
      withBorder
      px={{ base: 'sm', md: 'lg' }}
      py="md"
      radius="md"
      w={{ base: '100%', md: 'auto' }}
      style={{
        background:
          'linear-gradient(135deg, var(--mantine-color-default) 0%, var(--mantine-color-body) 100%)',
      }}
    >
      <Stack gap={0} align="center">
        <Group gap="xs" align="center" mb="xs">
          <Text size="sm" c="dimmed" tt="uppercase" fw={700}>
            Reading progress
          </Text>
          <BookStatusBadge status={book.status} />
        </Group>
        {/* On a phone the ring takes its own row and the figures go below it. */}
        <Flex align="center" justify="space-between" gap="md" wrap={{ base: 'wrap', md: 'nowrap' }}>
          <Stack align="center" gap="xs" w={{ base: '100%', md: 'auto' }}>
            <RingProgress
              size={180}
              thickness={9}
              roundCaps
              label={
                <Stack gap={0} align="center">
                  <Text size="xl" fw={700} ta="center">
                    {progressPercent}%
                  </Text>
                  <Text size="xs" c="dimmed" ta="center" fw="bold">
                    {progressPages} / {bookPages} <br /> pages read
                  </Text>
                </Stack>
              }
              sections={[
                {
                  value: book.read_percentage,
                  color: 'koinsight',
                },
              ]}
            />
          </Stack>

          <Stack gap="md" flex={1}>
            <Group gap="sm" wrap="nowrap">
              <IconClock size={18} style={{ flexShrink: 0, opacity: 0.6 }} />
              <Stack gap={0}>
                <Text fz={11} c="dimmed" lh={1.2} tt="uppercase" fw="bold">
                  Total read time
                </Text>
                <Text size="md" fw={600}>
                  {formatSecondsToHumanReadable(book.total_read_time)}
                </Text>
              </Stack>
            </Group>

            <Group gap="sm" wrap="nowrap">
              <IconClockHour4 size={18} style={{ flexShrink: 0, opacity: 0.6 }} />
              <Stack gap={0}>
                <Text fz={11} c="dimmed" lh={1.2} tt="uppercase" fw="bold">
                  Average per day
                </Text>
                <Text size="md" fw={600}>
                  {formatSecondsToHumanReadable(avgPerDay)}
                </Text>
              </Stack>
            </Group>
          </Stack>

          <Stack gap="md" flex={1}>
            <Group gap="sm" wrap="nowrap">
              <IconCalendar size={18} style={{ flexShrink: 0, opacity: 0.6 }} />
              <Stack gap={0}>
                <Text fz={11} c="dimmed" lh={1.2} tt="uppercase" fw="bold">
                  Days reading
                </Text>
                <Text size="md" fw={600}>
                  {Object.keys(book.read_per_day).length}
                </Text>
              </Stack>
            </Group>

            <Group gap="sm" wrap="nowrap">
              <IconFile size={18} style={{ flexShrink: 0, opacity: 0.6 }} />
              <Stack gap={0}>
                <Text fz={11} c="dimmed" lh={1.2} tt="uppercase" fw="bold">
                  Avg time per page
                </Text>
                <Text size="md" fw={600}>
                  {book.stats.length > 0
                    ? Math.round(sum(book.stats.map((p) => p.duration)) / book.stats.length)
                    : 0}
                  s
                </Text>
              </Stack>
            </Group>
          </Stack>
        </Flex>

        {forecast && (
          <Group gap="sm" wrap="nowrap" mt="md">
            <IconFlag size={18} style={{ flexShrink: 0, opacity: 0.6 }} />
            <Stack gap={0}>
              <Text fz={11} c="dimmed" lh={1.2} tt="uppercase" fw="bold">
                Expected finish
              </Text>
              <Text size="md" fw={600}>
                {format(forecast.finishDate, 'd MMM yyyy')}
              </Text>
              <Text size="xs" c="dimmed">
                at about {Math.max(1, Math.round(forecast.sharePerDay * bookPages))} pages a day
              </Text>
            </Stack>
          </Group>
        )}
      </Stack>
    </Paper>
  );
}
