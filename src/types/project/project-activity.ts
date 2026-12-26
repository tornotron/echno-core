/**
 * @module types/project/project-activity
 *
 * Projects started and completed over a year or a month, as the backend
 * counts them (`GET /project/web/stats/activity`).
 */

import { z } from 'zod';

/** One month of a year, or one week of a month. */
export interface ProjectActivityBucket {
  /** Month number, or week number within the month, from 1. */
  number: number;
  started: number;
  completed: number;
}

/** Projects started and completed over a year or a month. */
export interface ProjectActivity {
  year: number;
  /** The month counted, 1 to 12; `null` when the whole year is. */
  month: number | null;
  buckets: ProjectActivityBucket[];
  /** The current year and every year a project started in, newest first. */
  years: number[];
}

const count = z.coerce.number();

const ProjectActivitySchema = z.object({
  year: count,
  month: z.number().nullish(),
  buckets: z.array(
    z.object({ number: count, started: count, completed: count })
  ),
  years: z.array(count),
});

/**
 * Parses the body of `GET /project/web/stats/activity`.
 *
 * @param json - The response body.
 * @returns The activity.
 * @throws When a figure is missing, so a broken read is never shown as zero.
 */
export function parseProjectActivity(json: unknown): ProjectActivity {
  const raw = ProjectActivitySchema.parse(json);
  return { ...raw, month: raw.month ?? null };
}
