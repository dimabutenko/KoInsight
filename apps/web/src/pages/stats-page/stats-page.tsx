import { Book } from '@koinsight/common/types/book';
import { countPages, readingStreaks } from '@koinsight/common/utils/reading-stats';
import { BarChart } from '@mantine/charts';
import {
  Box,
  Flex,
  Group,
  Loader,
  Text,
  Title,
  useComputedColorScheme,
  useMantineTheme,
} from '@mantine/core';
import { IconClock, IconFlame, IconMaximize, IconPageBreak, IconTrophy } from '@tabler/icons-react';
import { format } from 'date-fns';
import { groupBy } from 'ramda';
import { JSX, useMemo, useState } from 'react';
import { BarProps } from 'recharts';
import { useBooks } from '../../api/books';
import { usePageStats } from '../../api/use-page-stats';
import { CustomBar } from '../../components/charts/custom-bar';
import { ChartMeasure, MeasureControl } from '../../components/statistics/measure-control';
import { ReadingCalendar } from '../../components/statistics/reading-calendar';
import { Statistics } from '../../components/statistics/statistics';
import { formatSecondsToHumanReadable } from '../../utils/dates';
import { WeekStats } from './week-stats';

const formatDays = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`;

export function StatsPage(): JSX.Element {
  const colorScheme = useComputedColorScheme();
  const { colors } = useMantineTheme();
  const { data: books, isLoading: booksLoading } = useBooks();

  const {
    data: {
      stats,
      perMonth,
      perDayOfTheWeek,
      mostPagesInADay,
      totalReadingTime,
      longestDay,
      last7DaysReadTime,
      totalPagesRead,
    },
    isLoading: statsLoading,
  } = usePageStats();

  const booksByMd5 = useMemo(() => {
    return books?.reduce(
      (acc, book) => {
        acc[book.md5] = book;
        return acc;
      },
      {} as Record<string, Book>
    );
  }, [books]);

  // Days and months below are those of the browser's time zone, as in the calendar.
  const streaks = useMemo(() => readingStreaks(stats.map((stat) => stat.start_time)), [stats]);

  const pagesPerMonth = useMemo(() => {
    const inOrder = [...stats].sort((a, b) => a.start_time - b.start_time);
    const months = groupBy(
      (stat: (typeof stats)[number]) => format(stat.start_time, 'MMMM yyyy'),
      inOrder
    );

    return Object.entries(months).map(([month, monthStats]) => ({
      month,
      pages: Math.round(countPages(monthStats ?? [], booksByMd5 ?? {})),
    }));
  }, [stats, booksByMd5]);

  const [monthMeasure, setMonthMeasure] = useState<ChartMeasure>('duration');

  if (booksLoading || statsLoading) {
    return (
      <Flex justify="center" align="center" h="100%">
        <Loader />
      </Flex>
    );
  }

  return (
    <>
      <Title mb="sm">Reading statistics</Title>
      <Text
        mt={4}
        mb="md"
        style={{ display: 'inline' }}
        variant="gradient"
        gradient={{
          from: colorScheme === 'dark' ? 'violet.4' : 'violet.8',
          to: colorScheme === 'dark' ? 'koinsight.5' : 'koinsight.8',
          deg: 120,
        }}
        fw={900}
      >
        {last7DaysReadTime > 0 ? (
          <>
            You read for {formatSecondsToHumanReadable(last7DaysReadTime)} in the last 7 days. Keep
            it up!
          </>
        ) : (
          <>You haven't read in the last 7 days. No better time to start!</>
        )}
      </Text>
      <Box my="xl">
        <Statistics
          data={[
            {
              label: 'Total read time',
              value: formatSecondsToHumanReadable(totalReadingTime),
              icon: IconClock,
            },
            {
              label: 'Total pages read',
              value: totalPagesRead,
              icon: IconPageBreak,
            },
            {
              label: 'Longest time reading in a day',
              value: formatSecondsToHumanReadable(longestDay),
              icon: IconMaximize,
            },
            {
              label: 'Most pages in a day',
              value: mostPagesInADay ?? 'N/A',
              icon: IconMaximize,
            },
            {
              label: 'Current reading streak',
              value: formatDays(streaks.current),
              icon: IconFlame,
            },
            {
              label: 'Longest reading streak',
              value: formatDays(streaks.longest),
              icon: IconTrophy,
            },
          ]}
        />
      </Box>
      <Title mb="xl" order={3}>
        Reading history
      </Title>
      <Box mb="xl">
        <ReadingCalendar />
      </Box>
      <Title mt="xl" mb={4} order={3}>
        Weekly stats
      </Title>
      <WeekStats stats={stats} booksByMd5={booksByMd5} />
      <Title mt="xl" order={3}>
        Per day of the week
      </Title>
      <BarChart
        h={300}
        data={perDayOfTheWeek}
        dataKey="name"
        series={[
          {
            name: 'value',
            label: 'Reading time',
            color: colorScheme === 'dark' ? 'koinsight.7' : 'koinsight.1',
          },
        ]}
        gridAxis="none"
        withYAxis={false}
        barProps={{
          maxBarSize: 100,
          shape: (props: BarProps) => (
            <CustomBar
              {...props}
              accent={colorScheme === 'dark' ? colors.koinsight[2] : colors.koinsight[8]}
            />
          ),
        }}
        valueFormatter={(value) => formatSecondsToHumanReadable(value)}
      />
      <Group justify="space-between" mt="xl" gap="sm">
        <Title order={3}>Monthly reading</Title>
        <MeasureControl value={monthMeasure} onChange={setMonthMeasure} />
      </Group>
      <BarChart
        h={300}
        mt="sm"
        data={monthMeasure === 'pages' ? pagesPerMonth : perMonth}
        dataKey="month"
        gridAxis="none"
        withYAxis={false}
        barProps={{
          maxBarSize: 100,
          shape: (props: BarProps) => (
            <CustomBar
              {...props}
              accent={colorScheme === 'dark' ? colors.violet[2] : colors.violet[8]}
            />
          ),
        }}
        valueFormatter={(value) =>
          monthMeasure === 'pages' ? String(value) : formatSecondsToHumanReadable(value)
        }
        series={[
          {
            name: monthMeasure,
            label: monthMeasure === 'pages' ? 'Pages read' : 'Reading time',
            color: colorScheme === 'dark' ? 'violet.7' : 'violet.1',
          },
        ]}
      />
    </>
  );
}
