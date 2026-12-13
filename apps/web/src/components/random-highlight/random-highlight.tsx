import { Highlight } from '@koinsight/common/types';
import { ActionIcon, Anchor, Group, Paper, Spoiler, Stack, Text, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconRefresh, IconX } from '@tabler/icons-react';
import { JSX, useEffect, useState } from 'react';
import { NavLink } from 'react-router';
import { fetchRandomHighlight } from '../../api/highlights';
import { getBookPath } from '../../routes';

import style from './random-highlight.module.css';

/** One of the highlights with its book; nothing while there are none. */
export function RandomHighlight({ onHide }: { onHide: () => void }): JSX.Element | null {
  const [highlight, setHighlight] = useState<Highlight | null>(null);
  const [loading, setLoading] = useState(false);

  // Not cached: a new one on every visit, and it stays until asked for another
  useEffect(() => {
    let active = true;
    fetchRandomHighlight()
      .then((response) => active && setHighlight(response.highlight))
      // The books are what the page is for: without a highlight it just stays away
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!highlight) {
    return null;
  }

  const another = async () => {
    setLoading(true);
    try {
      setHighlight((await fetchRandomHighlight(highlight.id)).highlight);
    } catch {
      notifications.show({ title: 'Failed to load a highlight', message: '', color: 'red' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Paper withBorder radius="md" p="md" mb="xl" component="section" aria-label="Random highlight">
      <Group align="flex-start" wrap="nowrap" gap="sm">
        <Stack gap="xs" className={style.Body}>
          {/* The key folds a long quote again when the next one is shown */}
          <Spoiler key={highlight.id} maxHeight={120} showLabel="Show more" hideLabel="Show less">
            <Text component="blockquote" className={style.Quote}>
              {highlight.text}
            </Text>
            {highlight.note && (
              <Text size="sm" c="dimmed" mt="xs" className={style.Note}>
                {highlight.note}
              </Text>
            )}
          </Spoiler>
          <Text size="sm" c="dimmed">
            <Anchor component={NavLink} to={getBookPath(highlight.book_id)} inherit>
              {highlight.book_title}
            </Anchor>
            {highlight.book_authors !== 'N/A' && ` — ${highlight.book_authors}`}
            {highlight.chapter && ` · ${highlight.chapter}`}
          </Text>
        </Stack>
        <Group gap={4} wrap="nowrap">
          <Tooltip label="Another highlight" withArrow>
            <ActionIcon
              variant="subtle"
              onClick={another}
              loading={loading}
              aria-label="Another highlight"
            >
              <IconRefresh size={16} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Hide (turn on again in the advanced filters)" withArrow>
            <ActionIcon variant="subtle" color="gray" onClick={onHide} aria-label="Hide highlight">
              <IconX size={16} />
            </ActionIcon>
          </Tooltip>
        </Group>
      </Group>
    </Paper>
  );
}
