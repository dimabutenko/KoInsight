import { SegmentedControl } from '@mantine/core';
import { JSX } from 'react';

/** What a chart of reading activity shows. The values are keys of its data. */
export type ChartMeasure = 'duration' | 'pages';

export function MeasureControl({
  value,
  onChange,
}: {
  value: ChartMeasure;
  onChange: (value: ChartMeasure) => void;
}): JSX.Element {
  return (
    <SegmentedControl
      size="xs"
      value={value}
      onChange={(next) => onChange(next as ChartMeasure)}
      data={[
        { label: 'Time', value: 'duration' },
        { label: 'Pages', value: 'pages' },
      ]}
    />
  );
}
