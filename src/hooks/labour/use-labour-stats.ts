/**
 * @module use-labour-stats
 *
 * Query hook for the labour counts the server makes.
 */
import { useQuery } from '@tanstack/react-query';
import { labourService, type LabourStatsParams } from '../../services/labour-service';
import type { LabourStats } from '../../types/labour/labour-stats';
import { shouldRetry } from '../../lib/query/retry';
import { labourKeys } from './keys';

/**
 * Counts of the organization's labour records: total, by status, by
 * employment type, active and on leave. `GET /labour/web/stats`.
 *
 * @param params - Optional filters.
 * @returns A TanStack `UseQueryResult` wrapping {@link LabourStats}.
 */
export function useLabourStats(params: LabourStatsParams = {}) {
  return useQuery<LabourStats>({
    queryKey: labourKeys.stats(params),
    queryFn: () => labourService.getStats(params),
    staleTime: 60 * 1000,
    retry: shouldRetry,
  });
}
