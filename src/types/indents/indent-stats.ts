/**
 * @module types/indents/indent-stats
 *
 * Indent counts as the backend makes them (`GET /indents/web/stats`): every
 * indent the caller may read that matches the filters, counted in the database.
 */

import { z } from 'zod';

/** Counts of the indents matching the filters. */
export interface IndentStats {
  /** Every matching indent, cancelled ones included. */
  total: number;
  /** Count per status name (`PENDING`, `ORDERED`, ...); every status is present. */
  byStatus: Record<string, number>;
  /** Pending, ordered or delayed: still waiting for the material. */
  open: number;
  /** Open, with an expected date before today. */
  overdue: number;
}

const count = z.number();

const IndentStatsSchema = z.object({
  total: count,
  byStatus: z.record(z.string(), count),
  open: count,
  overdue: count,
});

/**
 * Parses the body of `GET /indents/web/stats`.
 *
 * @param json - The response body.
 * @returns The counts.
 * @throws When a count is missing, so a broken read is never shown as zero.
 */
export function parseIndentStats(json: unknown): IndentStats {
  return IndentStatsSchema.parse(json);
}
