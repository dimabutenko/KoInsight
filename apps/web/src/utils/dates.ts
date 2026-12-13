import { Duration } from 'date-fns';
import { format } from 'date-fns/format';
import { formatDistanceToNow } from 'date-fns/formatDistanceToNow';
import { formatDuration } from 'date-fns/formatDuration';
import { intervalToDuration } from 'date-fns/intervalToDuration';
import { isValid } from 'date-fns/isValid';

export function getDuration(seconds: number): Duration {
  const totalSeconds = Math.max(0, Math.floor(seconds));

  return {
    hours: Math.floor(totalSeconds / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

export function shortDuration(duration: Duration): string {
  const hours = String(duration.hours ?? 0).padStart(2, '0');
  const minutes = String(duration.minutes ?? 0).padStart(2, '0');

  return `${hours}:${minutes}`;
}

export function formatSecondsToHumanReadable(seconds: number, hideSeconds = true): string {
  const duration = intervalToDuration({ start: 0, end: seconds * 1000 });

  if (!hideSeconds) {
    return formatDuration(duration);
  }

  // Not by duration fields: a whole number of days has zero hours and minutes
  if (!seconds) {
    return 'N/A';
  }

  if (seconds < 60) {
    return 'Less than a minute';
  }

  return formatDuration(duration, { format: ['months', 'days', 'hours', 'minutes'] });
}

/** A date stored by another program: shown as it is when it cannot be parsed. */
export function formatStoredDate(value: string, pattern: string): string {
  const date = new Date(value);
  return isValid(date) ? format(date, pattern) : value;
}

export function formatRelativeDate(date: number): string {
  return formatDistanceToNow(new Date(date), { addSuffix: true });
}
