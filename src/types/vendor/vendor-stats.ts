/**
 * @module types/vendor/vendor-stats
 *
 * Vendor figures as the backend makes them (`GET /vendors/web/stats`): every
 * vendor of the organization, with what was ordered from them and what is
 * owed, counted in the database.
 */

import { z } from 'zod';

/** Counts of vendors, with their money figures. */
export interface VendorStats {
  /** Every vendor of the organization. */
  total: number;
  /** Count per status name (`ACTIVE`, `INACTIVE`, ...); every status is present. */
  byStatus: Record<string, number>;
  /** Count per vendor type name; every type is present. */
  byType: Record<string, number>;
  /** Status `ACTIVE`. */
  active: number;
  /**
   * Sum of the purchase order totals the caller can see, cancelled and
   * reversed orders excluded. `null` when the caller may read no purchase
   * orders, which is not the same as nothing ordered.
   */
  purchaseValue: number | null;
  /**
   * Recorded minus paid over the outstanding payables the caller can see.
   * `null` when the caller may read no payables.
   */
  outstanding: number | null;
}

const count = z.number();

const VendorStatsSchema = z.object({
  total: count,
  byStatus: z.record(z.string(), count),
  byType: z.record(z.string(), count),
  active: count,
  purchaseValue: count.nullable(),
  outstanding: count.nullable(),
});

/**
 * Parses the body of `GET /vendors/web/stats`.
 *
 * @param json - The response body.
 * @returns The figures.
 * @throws When a count is missing, so a broken read is never shown as zero.
 *   A money figure may be `null`, but it must be present.
 */
export function parseVendorStats(json: unknown): VendorStats {
  return VendorStatsSchema.parse(json);
}
