/**
 * @module payment-reversal-request
 *
 * Request payloads and serializers for raising and rejecting a payment
 * reversal, and the filters of the request list.
 */
import type { PaymentReversalStatus, ReversiblePaymentType } from './enums';

/** Longest reason the server accepts on a request. */
export const PAYMENT_REVERSAL_REASON_MAX = 400;

/** Longest reason the server accepts on a rejection. */
export const PAYMENT_REVERSAL_REJECTION_REASON_MAX = 500;

/**
 * Asks for a posted payment to be reversed (`POST /finance/payment-reversals/web`).
 *
 * The requester is taken from the session, never from the body. The reason
 * is required, non-blank and at most {@link PAYMENT_REVERSAL_REASON_MAX}
 * characters.
 */
export interface RequestPaymentReversalRequest {
  /** The kind of payment to reverse. */
  paymentType: ReversiblePaymentType;

  /** UUID of that payment. */
  paymentId: string;

  /** Why it should be reversed. */
  reason: string;
}

/**
 * Serializes a {@link RequestPaymentReversalRequest} into the backend's
 * expected request body.
 *
 * @param dto - The domain request to serialize.
 * @returns A plain object matching the backend's expected JSON shape.
 */
export function requestPaymentReversalToJson(
  dto: RequestPaymentReversalRequest
): Record<string, unknown> {
  return {
    paymentType: dto.paymentType,
    paymentId: dto.paymentId,
    reason: dto.reason,
  };
}

/**
 * Why an approver refused a reversal
 * (`POST /finance/payment-reversals/web/{id}/reject`). Required, non-blank, at
 * most {@link PAYMENT_REVERSAL_REJECTION_REASON_MAX} characters.
 */
export interface RejectPaymentReversalRequest {
  /** Why the reversal is being refused. */
  reason: string;
}

/**
 * Serializes a {@link RejectPaymentReversalRequest} into the backend's
 * expected request body.
 *
 * @param dto - The domain request to serialize.
 * @returns A plain object matching the backend's expected JSON shape.
 */
export function rejectPaymentReversalToJson(
  dto: RejectPaymentReversalRequest
): Record<string, unknown> {
  return { reason: dto.reason };
}

/** Filters and paging of `GET /finance/payment-reversals/web`. Every filter is optional. */
export interface PaymentReversalListParams {
  /** Zero-based page index. Defaults to 0. */
  pageNo?: number;

  /** Rows per page, 1 to 500. Defaults to 10. */
  pageSize?: number;

  /** Only requests in this status. */
  status?: PaymentReversalStatus;

  /** Only requests on this kind of payment. */
  paymentType?: ReversiblePaymentType;

  /** Only requests on this payment. */
  paymentId?: string;
}
