/**
 * @module types/task/task-stats
 *
 * Task counts as the backend makes them (`GET /tasks/web/stats`): every task
 * the caller may read that matches the filters, counted in the database.
 */

import { z } from 'zod';

/** Counts of the tasks matching the filters. */
export interface TaskStats {
  /** Every matching task. */
  total: number;
  /** Count per status name; every status is present. */
  byStatus: Record<string, number>;
  /** Upcoming or ongoing. */
  active: number;
  /** Not completed, with an end date before today. */
  overdue: number;
}

const count = z.coerce.number();

const TaskStatsSchema = z.object({
  total: count,
  byStatus: z.record(z.string(), count),
  active: count,
  overdue: count,
});

/**
 * Parses the body of `GET /tasks/web/stats`.
 *
 * @param json - The response body.
 * @returns The counts.
 * @throws When a count is missing, so a broken read is never shown as zero.
 */
export function parseTaskStats(json: unknown): TaskStats {
  return TaskStatsSchema.parse(json);
}
