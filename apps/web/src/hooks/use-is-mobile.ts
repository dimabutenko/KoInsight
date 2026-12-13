import { useMediaQuery } from '@mantine/hooks';

/**
 * The phone breakpoint: Mantine's `md`, the same value as in `hiddenFrom`/`visibleFrom` and
 * `$mantine-breakpoint-md`. Resolved on the first render, so phones do not flash the desktop layout.
 */
export function useIsMobile(): boolean {
  return useMediaQuery('(max-width: 62em)', false, { getInitialValueInEffect: false }) ?? false;
}
