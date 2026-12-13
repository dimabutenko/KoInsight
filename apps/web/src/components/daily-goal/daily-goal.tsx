import {
  Button,
  Group,
  Modal,
  NumberInput,
  RingProgress,
  Stack,
  Text,
  UnstyledButton,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconTarget } from '@tabler/icons-react';
import { FormEvent, JSX, useState } from 'react';
import { setDailyGoal, useReadingGoal } from '../../api/goal';

/** Today's reading time against the daily goal, and the way to set it. */
export function DailyGoal(): JSX.Element | null {
  const { data, mutate } = useReadingGoal();
  const [opened, { open, close }] = useDisclosure(false);
  const [value, setValue] = useState<string | number>('');
  const [saving, setSaving] = useState(false);

  if (!data) {
    return null;
  }

  const { minutes, read_seconds } = data;
  const readMinutes = Math.floor(read_seconds / 60);
  // Rounded down, so that 100% means the goal is reached
  const percent = minutes ? Math.floor((read_seconds / (minutes * 60)) * 100) : 0;

  const edit = () => {
    setValue(minutes ?? 30);
    open();
  };

  const save = async (goal: number | null) => {
    setSaving(true);
    try {
      await setDailyGoal(goal);
      await mutate();
      close();
    } catch {
      notifications.show({ title: 'Failed to save the daily goal', message: '', color: 'red' });
    } finally {
      setSaving(false);
    }
  };

  const valid = typeof value === 'number' && Number.isInteger(value) && value >= 1;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (valid) {
      save(value);
    }
  };

  return (
    <>
      {minutes ? (
        <UnstyledButton onClick={edit} aria-label="Change the daily goal">
          <Group gap="xs" wrap="nowrap">
            <RingProgress
              size={64}
              thickness={6}
              roundCaps
              sections={[
                { value: Math.min(100, percent), color: percent >= 100 ? 'green' : 'koinsight' },
              ]}
              label={
                <Text fz={11} fw={700} ta="center">
                  {percent}%
                </Text>
              }
            />
            <Stack gap={0}>
              <Text fz={11} c="dimmed" tt="uppercase" fw="bold" lh={1.2}>
                Today
              </Text>
              <Text size="sm" fw={600}>
                {readMinutes} of {minutes} min
              </Text>
            </Stack>
          </Group>
        </UnstyledButton>
      ) : (
        <Button variant="subtle" size="xs" leftSection={<IconTarget size={14} />} onClick={edit}>
          Set a daily goal
        </Button>
      )}
      <Modal opened={opened} onClose={close} title="Daily reading goal" centered>
        <form onSubmit={submit}>
          <Stack gap="md">
            <NumberInput
              label="Minutes a day"
              description="One goal for all devices"
              min={1}
              max={1440}
              allowDecimal={false}
              allowNegative={false}
              clampBehavior="strict"
              value={value}
              onChange={setValue}
              data-autofocus
            />
            <Group justify="flex-end">
              {minutes && (
                <Button variant="default" onClick={() => save(null)} disabled={saving}>
                  Turn off
                </Button>
              )}
              <Button type="submit" loading={saving} disabled={!valid}>
                Save
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </>
  );
}
