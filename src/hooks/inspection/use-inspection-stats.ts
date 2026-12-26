/**
 * @module use-inspection-stats
 *
 * TanStack Query hooks for the headline figures of the inspection and NCR
 * screens. The backend counts every matching row under the caller's project
 * reach, so these replace counting the rows a page happens to have loaded.
 * The keys sit under the `['inspections', 'list']` and `['ncrs', 'list']`
 * prefixes, so every write that refreshes those lists refreshes the figures
 * too.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  inspectionService,
  type InspectionStatsParams,
} from '../../services/inspection-service';
import { ncrService, type NcrStatsParams } from '../../services/ncr-service';
import type { InspectionStats, NcrStats } from '../../types/inspection/stats';
import { shouldRetry } from '../../lib/query/retry';
import { inspectionKeys, ncrKeys } from './keys';

/**
 * The figures for every inspection matching the filter: total, counts by
 * status, category and result, open, overdue, pass rate and compliance.
 *
 * @param params - The listing's filters; `status` and `result` are ignored.
 * @returns A TanStack `UseQueryResult` wrapping {@link InspectionStats}.
 */
export function useInspectionStats(params: InspectionStatsParams = {}) {
  return useQuery<InspectionStats>({
    queryKey: inspectionKeys.stats(params),
    queryFn: () => inspectionService.getStats(params),
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
    retry: shouldRetry,
  });
}

/**
 * The figures for every NCR matching the filter: total, open, awaiting
 * action, overdue, counts by status and severity, and the average days to
 * close.
 *
 * @param params - The register's filters, plus `category`, `from` and `to`.
 * @returns A TanStack `UseQueryResult` wrapping {@link NcrStats}.
 */
export function useNcrStats(params: NcrStatsParams = {}) {
  return useQuery<NcrStats>({
    queryKey: ncrKeys.stats(params),
    queryFn: () => ncrService.getStats(params),
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
    retry: shouldRetry,
  });
}
