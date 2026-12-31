/**
 * @module use-vendor-stats
 *
 * Query hook for the vendor figures the server makes.
 */
import { useQuery } from '@tanstack/react-query';
import { vendorService } from '../../services/vendor-service';
import type { VendorStats } from '../../types/vendor/vendor-stats';
import { shouldRetry } from '../../lib/query/retry';
import { vendorKeys } from './keys';

/**
 * Vendor counts by status and type, with what was ordered and what is owed
 * over the records the caller can see. `GET /vendors/web/stats`.
 *
 * @returns A TanStack `UseQueryResult` wrapping {@link VendorStats}.
 */
export function useVendorStats() {
  return useQuery<VendorStats>({
    queryKey: vendorKeys.stats(),
    queryFn: () => vendorService.getStats(),
    staleTime: 60 * 1000,
    retry: shouldRetry,
  });
}
