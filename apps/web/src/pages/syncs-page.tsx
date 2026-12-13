import { ProgressWithUsername } from '@koinsight/common/types/progress';
import {
  ActionIcon,
  Anchor,
  Card,
  Code,
  Flex,
  Progress,
  Text,
  Title,
  Tooltip,
} from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import {
  IconCode,
  IconDeviceTablet,
  IconNote,
  IconPercentage,
  IconProgress,
  IconTrash,
  IconUser,
} from '@tabler/icons-react';
import { groupBy } from 'ramda';
import { useCallback, useMemo } from 'react';
import { generatePath, NavLink } from 'react-router';
import { deleteProgress, useProgresses } from '../api/kosync';
import { useBooks } from '../api/books';
import { EmptyState } from '../components/empty-state/empty-state';
import { RoutePath } from '../routes';

export function SyncsPage() {
  const { data: progresses, isLoading, mutate } = useProgresses();
  const { data: books } = useBooks();

  const byDevice = useMemo(
    () => groupBy((progress: ProgressWithUsername) => progress.device_id)(progresses),
    [progresses]
  );

  const findBook = useCallback((md5: string) => books.find((book) => book.md5 === md5), [books]);

  const onDelete = async (id: ProgressWithUsername['id']) => {
    try {
      await deleteProgress(id);
    } catch (error) {
      notifications.show({
        title: 'Failed to delete the progress sync',
        message: '',
        color: 'red',
        position: 'top-center',
      });
    }
    await mutate();
  };

  const confirmDelete = (progress: ProgressWithUsername) =>
    modals.openConfirmModal({
      title: 'Delete progress sync?',
      centered: true,
      children: (
        <Text size="sm" style={{ wordBreak: 'break-word' }}>
          Delete the progress of <strong>{progress.username}</strong> in{' '}
          <strong>{findBook(progress.document)?.title ?? progress.document}</strong> from{' '}
          <strong>{progress.device}</strong>? A reader that syncs this book again creates the record
          again.
        </Text>
      ),
      labels: { confirm: 'Delete', cancel: 'Cancel' },
      confirmProps: { color: 'red' },
      onConfirm: () => onDelete(progress.id),
    });

  if (isLoading) {
    return <div>Loading...</div>;
  }

  return (
    <div>
      <Title mb="sm">Progress syncs</Title>
      {progresses.length === 0 ? (
        <EmptyState
          title="No progress syncs"
          description="It seems like no one has synced their progress yet."
        />
      ) : (
        <>
          {Object.entries(byDevice).map(([deviceId, progresses]) => (
            <div key={deviceId}>
              <Tooltip
                position="top-start"
                withArrow
                label={`Device ID: ${progresses?.[0].device_id}`}
              >
                <Title order={3} mb="sm" mt="xl">
                  <Flex align="center" gap={4}>
                    <IconDeviceTablet /> {progresses?.[0].device}
                  </Flex>
                </Title>
              </Tooltip>

              <Flex gap="sm" wrap="wrap">
                {progresses?.map((progress) => (
                  <Card key={progress.id} padding="lg" radius="md" maw="100%" withBorder>
                    <Flex direction="column" gap="xs">
                      <Flex gap="xs" align="center">
                        <Tooltip withArrow label="Username">
                          <IconUser size={18} />
                        </Tooltip>
                        <strong>{progress.username}</strong>
                        <ActionIcon
                          ml="auto"
                          variant="subtle"
                          color="red"
                          aria-label="Delete progress sync"
                          onClick={() => confirmDelete(progress)}
                        >
                          <IconTrash size={16} />
                        </ActionIcon>
                      </Flex>
                      <Flex gap="xs" align="center">
                        <Tooltip withArrow label="Document">
                          <IconNote size={18} />
                        </Tooltip>
                        {findBook(progress.document) ? (
                          <>
                            <Anchor
                              component={NavLink}
                              to={generatePath(RoutePath.BOOK, {
                                id: findBook(progress.document)!.id.toString(),
                              })}
                            >
                              {findBook(progress.document)!.title}
                            </Anchor>
                            <Tooltip withArrow label={`MD5: ${progress.document}`} position="top">
                              <IconCode size={18} />
                            </Tooltip>
                          </>
                        ) : (
                          <>
                            MD5: <Code style={{ wordBreak: 'break-all' }}>{progress.document}</Code>
                          </>
                        )}
                      </Flex>
                      <Flex gap="xs" align="center">
                        <Tooltip withArrow label="Progress">
                          <IconProgress size={18} />
                        </Tooltip>
                        <Code style={{ wordBreak: 'break-all' }}>{progress.progress}</Code>
                      </Flex>
                      <Flex gap="xs" align="center">
                        <Tooltip withArrow label="Percentage">
                          <IconPercentage size={18} />
                        </Tooltip>
                        <Progress w="100" value={(progress.percentage * 100).toFixed(2)} />{' '}
                        {(progress.percentage * 100).toFixed(2)}%
                      </Flex>
                    </Flex>
                  </Card>
                ))}
              </Flex>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
