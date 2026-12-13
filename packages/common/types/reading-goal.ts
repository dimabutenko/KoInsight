export type ReadingGoal = {
  /** Daily goal in minutes; null while none is set. */
  minutes: number | null;
};

export type ReadingGoalResponse = ReadingGoal & {
  /** Reading time of all devices since the moment asked about. */
  read_seconds: number;
};
