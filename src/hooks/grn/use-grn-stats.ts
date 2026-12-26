/**
 * @module use-grn-stats
 *
 * Query hook for the goods receipt figures the server makes.
 */
import { useQuery } from '@tanstack/react-query';
import { grnService, type GrnStatsParams } from '../../services/grn-service';
import type { GrnStats } from '../../types/grn/grn-stats';
import { shouldRetry } from '../../lib/query/retry';
import { grnKeys } from './keys';

/**
 * Figures for the receipts the caller can see, with the previous period when
 * `from` and `to` are given. `GET /grns/web/stats`.
 *
 * @param params - Optional filters.
 * @returns A TanStack `UseQueryResult` wrapping {@link GrnStats}.
 */
export function useGrnStats(params: GrnStatsParams = {}) {
  return useQuery<GrnStats>({
    queryKey: grnKeys.stats(params),
    queryFn: () => grnService.getStats(params),
    staleTime: 60 * 1000,
    retry: shouldRetry,
  });
}
