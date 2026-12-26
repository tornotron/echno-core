/**
 * @module types/grn/grn-stats
 *
 * Goods receipt figures as the backend counts them (`GET /grns/web/stats`).
 */

import { z } from 'zod';

/** Figures for the receipts of a period. */
export interface GrnStats {
  /** Receipts in the period, reversed ones included. */
  total: number;
  /** Receipts among them that were reversed. */
  reversed: number;
  /** Standing receipts acknowledged as over their purchase order. */
  overReceipts: number;
  /** Sum of the invoice amounts of the standing receipts. */
  invoiceAmount: number;
  /** The same figures for the period just before; set when `from` and `to` are. */
  previousPeriod: GrnStats | null;
}

const count = z.coerce.number();

const figures = z.object({
  total: count,
  reversed: count,
  overReceipts: count,
  invoiceAmount: count,
});

const GrnStatsSchema = figures.extend({
  previousPeriod: figures.nullish(),
});

/**
 * Parses the body of `GET /grns/web/stats`.
 *
 * @param json - The response body.
 * @returns The figures.
 * @throws When a figure is missing, so a broken read is never shown as zero.
 */
export function parseGrnStats(json: unknown): GrnStats {
  const { previousPeriod, ...current } = GrnStatsSchema.parse(json);
  return {
    ...current,
    previousPeriod: previousPeriod
      ? { ...previousPeriod, previousPeriod: null }
      : null,
  };
}
