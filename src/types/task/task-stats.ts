/**
 * @module types/task/task-stats
 *
 * Task counts as the backend makes them (`GET /tasks/web/stats`): every task
 * the caller may read that matches the filters, counted in the database.
 */

import { z } from 'zod';
import { TaskStatus } from './task-status';

/** Counts of the tasks matching the filters. */
export interface TaskStats {
  /** Every matching task. */
  total: number;
  /** Count per status name; every status is present. */
  byStatus: Record<string, number>;
  /** Upcoming or ongoing. */
  active: number;
  /** Not completed and under 100% progress, with an end date before today. */
  overdue: number;
  /** Status completed, or progress at 100% or more. Absent from older backends. */
  completed?: number;
}

const count = z.number();

const TaskStatsSchema = z.object({
  total: count,
  byStatus: z.object({
    [TaskStatus.upcoming]: count,
    [TaskStatus.onGoing]: count,
    [TaskStatus.onHold]: count,
    [TaskStatus.completed]: count,
  }),
  active: count,
  overdue: count,
  completed: count.optional(),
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
