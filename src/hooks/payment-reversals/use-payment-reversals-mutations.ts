/**
 * @module use-payment-reversals-mutations
 *
 * Mutation hooks for the payment-reversals domain.
 *
 * Cache strategy. A request or a decision changes the request itself and the
 * list it sits in; an executed reversal also changes the payment (its status
 * becomes `REVERSED`), the invoices or bill it was applied to, the payables,
 * and the ledger. None of that can be replayed from the one response, so
 * every mutation invalidates the whole reversal namespace and, once a
 * reversal has executed, the finance and contract billing namespaces. The
 * response is written into the detail cache so a page already open on the
 * request refreshes without a round trip.
 *
 * Screens that keep their own caches for the payments (construction payment
 * vouchers, payables) invalidate those in their own `onSuccess`.
 */
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { paymentReversalsService } from '../../services/payment-reversals-service';
import {
  PaymentReversalStatus,
  type PaymentReversal,
  type RejectPaymentReversalRequest,
  type RequestPaymentReversalRequest,
} from '../../types/payment-reversals';
import { logger } from '../../lib/logger';
import { financeKeys } from '../finance/keys';
import { contractBillingKeys } from '../contract-billing/keys';
import { paymentReversalKeys } from './keys';

function settle(queryClient: QueryClient, reversal: PaymentReversal) {
  queryClient.setQueryData<PaymentReversal>(paymentReversalKeys.detail(reversal.id), reversal);
  queryClient.invalidateQueries({ queryKey: paymentReversalKeys.all });
  if (reversal.status === PaymentReversalStatus.approved) {
    // The payment, the invoices or bill it was applied to, and the ledger.
    queryClient.invalidateQueries({ queryKey: financeKeys.all });
    queryClient.invalidateQueries({ queryKey: contractBillingKeys.all });
  }
}

/** Raises a reversal request on a posted payment. */
export const useRequestPaymentReversal = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: RequestPaymentReversalRequest) => paymentReversalsService.request(dto),
    onSuccess: (reversal) => settle(queryClient, reversal),
    onError: (error) => logger.error('Failed to request payment reversal:', error),
  });
};

/**
 * Gives the first approval on a pending request. Executes it when the
 * payment touches one bill; otherwise it waits for the second approval.
 */
export const useApprovePaymentReversal = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => paymentReversalsService.approve(id),
    onSuccess: (reversal) => settle(queryClient, reversal),
    onError: (error) => logger.error('Failed to approve payment reversal:', error),
  });
};

/** Gives the second approval on a request waiting for it, which executes it. */
export const useSecondApprovePaymentReversal = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => paymentReversalsService.secondApprove(id),
    onSuccess: (reversal) => settle(queryClient, reversal),
    onError: (error) => logger.error('Failed to give the second approval on payment reversal:', error),
  });
};

/** Rejects an open request with a reason. Nothing moves. */
export const useRejectPaymentReversal = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: RejectPaymentReversalRequest }) =>
      paymentReversalsService.reject(id, dto),
    onSuccess: (reversal) => settle(queryClient, reversal),
    onError: (error) => logger.error('Failed to reject payment reversal:', error),
  });
};

/** Withdraws the caller's own open request. */
export const useCancelPaymentReversal = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => paymentReversalsService.cancel(id),
    onSuccess: (reversal) => settle(queryClient, reversal),
    onError: (error) => logger.error('Failed to cancel payment reversal:', error),
  });
};

