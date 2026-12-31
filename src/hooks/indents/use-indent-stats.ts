/**
 * @module use-indent-stats
 *
 * Query hook for the indent counts the server makes.
 */
import { useQuery } from '@tanstack/react-query';
import { indentsService, type IndentStatsParams } from '../../services/indents-service';
import type { IndentStats } from '../../types/indents/indent-stats';
import { shouldRetry } from '../../lib/query/retry';
import { indentsKeys } from './keys';

/**
 * Counts of the indents the caller can see: total, by status, open and
 * overdue. `GET /indents/web/stats`.
 *
 * @param params - Optional filters.
 * @returns A TanStack `UseQueryResult` wrapping {@link IndentStats}.
 */
export function useIndentStats(params: IndentStatsParams = {}) {
  return useQuery<IndentStats>({
    queryKey: indentsKeys.stats(params),
    queryFn: () => indentsService.getStats(params),
    staleTime: 60 * 1000,
    retry: shouldRetry,
  });
}
