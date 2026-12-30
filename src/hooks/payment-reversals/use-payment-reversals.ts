/**
 * @module use-payment-reversals
 *
 * Query hooks for the payment-reversals domain.
 */
import { useQuery } from '@tanstack/react-query';
import { paymentReversalsService } from '../../services/payment-reversals-service';
import type { PaymentReversalListParams } from '../../types/payment-reversals';
import { paymentReversalKeys } from './keys';

/**
 * One page of payment reversal requests, most recently raised first,
 * optionally narrowed by status, kind of payment or one payment.
 *
 * @param params - Paging and filters.
 * @param options - `enabled: false` holds the query, for a screen that has
 *   not yet confirmed the reader may list reversals.
 */
export const usePaymentReversals = (
  params: PaymentReversalListParams = {},
  options: { enabled?: boolean } = {}
) =>
  useQuery({
    queryKey: paymentReversalKeys.list(params),
    queryFn: () => paymentReversalsService.list(params),
    enabled: options.enabled ?? true,
  });

/** One payment reversal request by id. */
export const usePaymentReversal = (id: string) =>
  useQuery({
    queryKey: paymentReversalKeys.detail(id),
    queryFn: () => paymentReversalsService.getById(id),
    enabled: !!id,
  });
