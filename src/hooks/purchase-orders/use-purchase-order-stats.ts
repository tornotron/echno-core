/**
 * @module use-purchase-order-stats
 *
 * Query hook for the purchase order figures the server makes.
 */
import { useQuery } from '@tanstack/react-query';
import {
  purchaseOrdersService,
  type PurchaseOrderStatsParams,
} from '../../services/purchase-orders-service';
import type { PurchaseOrderStats } from '../../types/purchase-orders/purchase-order-stats';
import { shouldRetry } from '../../lib/query/retry';
import { poKeys } from './purchase-order-keys';

/**
 * Counts and ordered value of the purchase orders the caller can see.
 * `GET /purchase-orders/web/stats`.
 *
 * @param params - Optional filters.
 * @returns A TanStack `UseQueryResult` wrapping {@link PurchaseOrderStats}.
 */
export function usePurchaseOrderStats(params: PurchaseOrderStatsParams = {}) {
  return useQuery<PurchaseOrderStats>({
    queryKey: poKeys.stats(params),
    queryFn: () => purchaseOrdersService.getStats(params),
    staleTime: 60 * 1000,
    retry: shouldRetry,
  });
}
