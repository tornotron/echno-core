/**
 * @module types/labour/labour-stats
 *
 * Labour counts as the backend makes them (`GET /labour/web/stats`): every
 * labour record of the organization that matches the filters, counted in the
 * database.
 */

import { z } from 'zod';

/** Counts of the labour records matching the filters. */
export interface LabourStats {
  /** Every matching labour record. */
  total: number;
  /** Count per status name (`ACTIVE`, `ON_LEAVE`, ...); every status is present. */
  byStatus: Record<string, number>;
  /** Count per employment type name; every type is present. */
  byEmploymentType: Record<string, number>;
  /** Status `ACTIVE`. */
  active: number;
  /** Status `ON_LEAVE`. */
  onLeave: number;
}

const count = z.number();

const LabourStatsSchema = z.object({
  total: count,
  byStatus: z.record(z.string(), count),
  byEmploymentType: z.record(z.string(), count),
  active: count,
  onLeave: count,
});

/**
 * Parses the body of `GET /labour/web/stats`.
 *
 * @param json - The response body.
 * @returns The counts.
 * @throws When a count is missing, so a broken read is never shown as zero.
 */
export function parseLabourStats(json: unknown): LabourStats {
  return LabourStatsSchema.parse(json);
}
