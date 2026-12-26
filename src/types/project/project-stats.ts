/**
 * @module types/project/project-stats
 *
 * Headline figures for the projects a caller can see, as the backend counts
 * them (`GET /project/web/stats`): every project the caller may read that
 * matches the search, counted in the database, so no figure stops at a page or
 * a cap. Active and completed are the backend's groupings.
 */

import { z } from 'zod';

/** Headline figures for the projects matching a search. */
export interface ProjectStats {
  /** Every project the caller can see that matches the search. */
  total: number;
  /** Count per status name; every status is present. */
  byStatus: Record<string, number>;
  /** Open or approved. */
  active: number;
  /** Completed or closed. */
  completed: number;
  /** Distinct cities, compared trimmed and ignoring case. */
  cities: number;
  /** Distinct employees on the projects' teams. */
  workforce: number;
  /** Mean project progress, or `null` when no project matches. */
  averageProgress: number | null;
  /** Projects with at least one employee on their team. */
  teams?: number;
  /** Projects with an end date. */
  withEndDate?: number;
  /** Projects whose end date is still ahead. */
  endingLater?: number;
  /**
   * Mean share of completed tasks over the projects with tasks, as a
   * percentage; `null` when none has tasks. `teams` onwards are absent from an
   * older backend.
   */
  taskCompletion?: number | null;
}

const count = z.coerce.number().catch(0);

const ProjectStatsSchema = z.object({
  total: count,
  byStatus: z.record(z.string(), z.coerce.number()).catch({}),
  active: count,
  completed: count,
  cities: count,
  workforce: count,
  averageProgress: z.coerce.number().nullish().catch(null),
  teams: z.number().optional().catch(undefined),
  withEndDate: z.number().optional().catch(undefined),
  endingLater: z.number().optional().catch(undefined),
  taskCompletion: z.number().nullish().catch(null),
});

/**
 * Parses the body of `GET /project/web/stats`.
 *
 * @param json - The response body.
 * @returns The figures, with any missing count read as zero.
 */
export function parseProjectStats(json: unknown): ProjectStats {
  const raw = ProjectStatsSchema.parse(json ?? {});
  return { ...raw, averageProgress: raw.averageProgress ?? null };
}
