/**
 * @module types/attendance/attendance-stats
 *
 * A project's attendance figures for a day as the backend makes them
 * (`GET /attendance/web/stats`, echno-backend#1273): counted in the database
 * over every record matching the list's filters, not over one loaded page.
 */

import { z } from 'zod';

/** Figures for a project's attendance on a day. */
export interface AttendanceStats {
  /** Every matching record, whatever its status. */
  total: number;
  /**
   * Count per backend status name (`PRESENT`, `LATE`, `HALF_DAY`, `ABSENT`,
   * ...); every status is present, zero when none match.
   */
  byStatus: Record<string, number>;
  /** Status `PRESENT` or `OVERTIME`. */
  present: number;
  /** Records whose approval status is pending. */
  pendingApproval: number;
  /**
   * Mean work time over every matching record, in hours to one decimal place;
   * a record with no work time counts as zero. `null` when nothing matches.
   */
  averageWorkHours: number | null;
  /**
   * (present + late + half of the half days) / total as a percentage to one
   * decimal place. `null` when nothing matches.
   */
  attendanceRate: number | null;
}

const count = z.number();

const AttendanceStatsSchema = z.object({
  total: count,
  byStatus: z.record(z.string(), count),
  present: count,
  pendingApproval: count,
  averageWorkHours: z.number().nullish(),
  attendanceRate: z.number().nullish(),
});

/**
 * Parses the body of `GET /attendance/web/stats`.
 *
 * @param json - The response body.
 * @returns The figures.
 * @throws When a count is missing, so a broken read is never shown as zero.
 */
export function parseAttendanceStats(json: unknown): AttendanceStats {
  const raw = AttendanceStatsSchema.parse(json);
  return {
    ...raw,
    averageWorkHours: raw.averageWorkHours ?? null,
    attendanceRate: raw.attendanceRate ?? null,
  };
}
