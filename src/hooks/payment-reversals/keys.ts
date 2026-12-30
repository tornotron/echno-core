/**
 * @module payment-reversal-keys
 *
 * TanStack Query key factory for the payment-reversals domain.
 *
 * Key shapes:
 * - `['payment-reversals']`: namespace root, invalidation prefix only.
 * - `['payment-reversals', 'list', params]`: one filtered page of requests,
 *   consumed by {@link usePaymentReversals}. The filters are part of the key
 *   so a filtered page is never served back to the unfiltered list.
 * - `['payment-reversals', 'detail', id]`: one request, consumed by
 *   {@link usePaymentReversal}.
 *
 * Every decision changes what more than one screen shows (the list, the
 * payment's badge, the request control on the payment), so the mutations
 * invalidate the whole namespace rather than patching one key.
 */
import type { PaymentReversalListParams } from '../../types/payment-reversals';

export const paymentReversalKeys = {
  /** Invalidation prefix only. */
  all: ['payment-reversals'] as const,

  /** Prefix of every list variant. */
  lists: () => [...paymentReversalKeys.all, 'list'] as const,

  /** One filtered page of requests. */
  list: (params: PaymentReversalListParams = {}) =>
    [
      ...paymentReversalKeys.lists(),
      {
        pageNo: params.pageNo ?? 0,
        pageSize: params.pageSize ?? 10,
        status: params.status ?? null,
        paymentType: params.paymentType ?? null,
        paymentId: params.paymentId ?? null,
      },
    ] as const,

  /** One request by id. */
  detail: (id: string) => [...paymentReversalKeys.all, 'detail', id] as const,
};
