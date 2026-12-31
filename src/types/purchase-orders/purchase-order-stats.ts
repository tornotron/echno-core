/**
 * @module types/purchase-orders/purchase-order-stats
 *
 * Purchase order figures as the backend makes them
 * (`GET /purchase-orders/web/stats`): every order the caller may read that
 * matches the filters, counted in the database.
 */

import { z } from 'zod';

/** Counts and value of the purchase orders matching the filters. */
export interface PurchaseOrderStats {
  /** Every matching order, cancelled and reversed ones included. */
  total: number;
  /** Count per status name (`DRAFT`, `APPROVED`, ...); every status is present. */
  byStatus: Record<string, number>;
  /** Approved, sent to the vendor or partially received. */
  open: number;
  /** Open, with an expected delivery date before today. */
  overdueDeliveries: number;
  /** Sum of the order totals, cancelled and reversed orders excluded. */
  orderedValue: number;
}

const count = z.number();

const PurchaseOrderStatsSchema = z.object({
  total: count,
  byStatus: z.record(z.string(), count),
  open: count,
  overdueDeliveries: count,
  orderedValue: count,
});

/**
 * Parses the body of `GET /purchase-orders/web/stats`.
 *
 * @param json - The response body.
 * @returns The figures.
 * @throws When a figure is missing, so a broken read is never shown as zero.
 */
export function parsePurchaseOrderStats(json: unknown): PurchaseOrderStats {
  return PurchaseOrderStatsSchema.parse(json);
}
