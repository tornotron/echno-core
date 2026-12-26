/**
 * @module types/inspection/stats
 *
 * Headline figures for the inspections and non-conformance reports a caller
 * can see, as the backend counts them (`GET /inspections/web/stats`,
 * `GET /ncrs/web/stats`). The backend counts every matching row in the
 * database, under the caller's project reach, so a client never works a figure
 * out from the rows it happens to have loaded. The definitions behind the
 * derived figures (what counts as open, overdue, passed) are the backend's;
 * clients only display them.
 *
 * The parsers are deliberately lenient: an unknown extra field is ignored and
 * a missing count reads as zero, so an additive backend change never breaks a
 * screen.
 */

import { z } from 'zod';

const count = z.coerce.number().catch(0);
const percent = z.coerce.number().nullish().catch(null);
const breakdown = z.record(z.string(), z.coerce.number()).catch({});
const date = z.string().nullish().catch(null);

/** Headline figures for the inspections matching a filter. */
export interface InspectionStats {
  /** Every matching inspection, whatever its status, suggested and cancelled included. */
  total: number;
  /** Count per status wire value; every status is present. */
  byStatus: Record<string, number>;
  /** Count per category wire value; every category is present. */
  byCategory: Record<string, number>;
  /** Count per recorded result wire value; inspections with no result are not in it. */
  byResult: Record<string, number>;
  /** Scheduled or in progress. */
  open: number;
  /** Open, with a scheduled date before today in the sites' zone. */
  overdue: number;
  /** Completed, passed, passed with remarks or failed. */
  concluded: number;
  /** Completed but not yet given a verdict. */
  awaitingVerdict: number;
  /** Passed, passed with remarks included. */
  passed: number;
  /** Failed. */
  failed: number;
  /**
   * `passed / (passed + failed)` as a percentage to one decimal place, or
   * `null` when nothing has a verdict. An unreviewed inspection neither raises
   * nor lowers it.
   */
  passRate: number | null;
  /** Defects recorded across every matching inspection. */
  defectsFound: number;
  /** Mean checklist compliance of the concluded inspections, as a percentage, or `null` when none is concluded. */
  averageCompliance: number | null;
  /** Start of the period counted (`yyyy-MM-dd`), or `null`. */
  from: string | null;
  /** End of the period counted (`yyyy-MM-dd`), or `null`. */
  to: string | null;
  /** The same figures for the period of equal length just before, when both `from` and `to` were given. */
  previousPeriod: InspectionStats | null;
}

/** Headline figures for the non-conformance reports matching a filter. */
export interface NcrStats {
  /** Every matching report, whatever its status. */
  total: number;
  /** Not closed: the register's `open=true` set and the punch list. */
  open: number;
  /** Neither verified nor closed: corrective work still to be done or accepted. */
  awaitingAction: number;
  /** Awaiting action and past its target date. */
  overdue: number;
  /** Count per status wire value; every status is present. */
  byStatus: Record<string, number>;
  /** Count per severity wire value; every severity is present. */
  bySeverity: Record<string, number>;
  /** As `bySeverity`, over the reports awaiting action only. */
  awaitingActionBySeverity: Record<string, number>;
  /** Mean days from raising to closing over the closed reports, or `null` when none is closed. */
  averageDaysToClose: number | null;
  /** Earliest raised date counted (`yyyy-MM-dd`), or `null`. */
  from: string | null;
  /** Latest raised date counted (`yyyy-MM-dd`), or `null`. */
  to: string | null;
  /** The same figures for the period of equal length just before, when both `from` and `to` were given. */
  previousPeriod: NcrStats | null;
}

const InspectionStatsSchema = z.object({
  total: count,
  byStatus: breakdown,
  byCategory: breakdown,
  byResult: breakdown,
  open: count,
  overdue: count,
  concluded: count,
  awaitingVerdict: count,
  passed: count,
  failed: count,
  passRate: percent,
  defectsFound: count,
  averageCompliance: percent,
  from: date,
  to: date,
  previousPeriod: z.unknown().nullish(),
});

const NcrStatsSchema = z.object({
  total: count,
  open: count,
  awaitingAction: count,
  overdue: count,
  byStatus: breakdown,
  bySeverity: breakdown,
  awaitingActionBySeverity: breakdown,
  averageDaysToClose: percent,
  from: date,
  to: date,
  previousPeriod: z.unknown().nullish(),
});

/**
 * Parses the body of `GET /inspections/web/stats`.
 *
 * @param json - The response body.
 * @returns The figures, with any missing count read as zero.
 */
export function parseInspectionStats(json: unknown): InspectionStats {
  const raw = InspectionStatsSchema.parse(json ?? {});
  return {
    ...raw,
    passRate: raw.passRate ?? null,
    averageCompliance: raw.averageCompliance ?? null,
    from: raw.from ?? null,
    to: raw.to ?? null,
    previousPeriod:
      raw.previousPeriod && typeof raw.previousPeriod === 'object'
        ? parseInspectionStats(raw.previousPeriod)
        : null,
  };
}

/**
 * Parses the body of `GET /ncrs/web/stats`.
 *
 * @param json - The response body.
 * @returns The figures, with any missing count read as zero.
 */
export function parseNcrStats(json: unknown): NcrStats {
  const raw = NcrStatsSchema.parse(json ?? {});
  return {
    ...raw,
    averageDaysToClose: raw.averageDaysToClose ?? null,
    from: raw.from ?? null,
    to: raw.to ?? null,
    previousPeriod:
      raw.previousPeriod && typeof raw.previousPeriod === 'object'
        ? parseNcrStats(raw.previousPeriod)
        : null,
  };
}
