/**
 * @module payment-reversals-service
 *
 * API client for payment reversal requests, against
 * `/finance/payment-reversals/web`. Every read and write is scoped to the
 * caller's tenant by the server, and each is guarded on the access matrix
 * with a grant on any project:
 *
 * - reading: `payment-reversals:read`;
 * - raising and withdrawing: `payment-reversals:create` (withdrawing also
 *   needs the caller to be the requester);
 * - the first approval: `payment-reversals:approve`;
 * - the second approval, on a payment touching more than one bill:
 *   `payment-reversals:approve-multi-bill`;
 * - rejecting: whichever of the two the request is waiting on.
 *
 * The requester can approve at neither stage, and the second approver must
 * differ from the first. The server refuses these with a 400 whose message
 * says so; the screens render that message rather than replace it.
 */
import { api, ApiError } from '../lib/api/api-client';
import { logger } from '../lib/logger';
import { readPageMeta, type PageOf } from '../lib/utils/page';
import {
  type PaymentReversal,
  type PaymentReversalListParams,
  type RejectPaymentReversalRequest,
  type RequestPaymentReversalRequest,
  parsePaymentReversal,
  rejectPaymentReversalToJson,
  requestPaymentReversalToJson,
} from '../types/payment-reversals';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

const BASE = '/finance/payment-reversals/web';

/** A parsed page of payment reversal requests, from the shared page envelope. */
export type PagedPaymentReversals = PageOf<PaymentReversal>;

function safeParsePaymentReversal(data: Raw): PaymentReversal {
  try {
    return parsePaymentReversal(data);
  } catch (error) {
    logger.error('Failed to parse payment reversal:', error);
    throw new ApiError('Failed to process payment reversal data.', 422);
  }
}

function safeParsePage(data: Raw, pageNo: number, pageSize: number): PagedPaymentReversals {
  const items: Raw[] = Array.isArray(data)
    ? data
    : Array.isArray(data?.content)
      ? data.content
      : [];
  let content: PaymentReversal[];
  try {
    content = items.map((item) => parsePaymentReversal(item));
  } catch (error) {
    logger.error('Failed to parse payment reversals:', error);
    throw new ApiError('Failed to process payment reversals data.', 422);
  }
  return {
    content,
    ...readPageMeta(Array.isArray(data) ? undefined : data, content.length, {
      page: pageNo,
      size: pageSize,
    }),
  };
}

export const paymentReversalsService = {
  /**
   * Raises a reversal request on a posted payment. The server refuses a
   * payment that cannot be reversed, or that already has an open request,
   * with a message naming the blocker (400).
   *
   * `POST /finance/payment-reversals/web` → 201 `PaymentReversalDto`.
   */
  async request(dto: RequestPaymentReversalRequest): Promise<PaymentReversal> {
    const data = await api.post<Raw>(BASE, requestPaymentReversalToJson(dto));
    return safeParsePaymentReversal(data);
  },

  /**
   * One page of requests, most recently raised first, optionally narrowed by
   * status, kind of payment or one payment.
   *
   * `GET /finance/payment-reversals/web` → `Page<PaymentReversalDto>`.
   */
  async list(params: PaymentReversalListParams = {}): Promise<PagedPaymentReversals> {
    const pageNo = params.pageNo ?? 0;
    const pageSize = params.pageSize ?? 10;
    const query: Record<string, string | number> = { pageNo, pageSize };
    if (params.status) query.status = params.status;
    if (params.paymentType) query.paymentType = params.paymentType;
    if (params.paymentId) query.paymentId = params.paymentId;
    const data = await api.get<Raw>(BASE, query);
    return safeParsePage(data, pageNo, pageSize);
  },

  /** A single request by id. `GET /finance/payment-reversals/web/{id}`. */
  async getById(id: string): Promise<PaymentReversal> {
    const data = await api.get<Raw>(`${BASE}/${id}`);
    return safeParsePaymentReversal(data);
  },

  /**
   * The first approval of a pending request. A payment touching one bill is
   * reversed there and then; one touching several moves to
   * `AWAITING_SECOND_APPROVAL`.
   *
   * `POST /finance/payment-reversals/web/{id}/approve`, no body.
   */
  async approve(id: string): Promise<PaymentReversal> {
    const data = await api.post<Raw>(`${BASE}/${id}/approve`);
    return safeParsePaymentReversal(data);
  },

  /**
   * The second approval of a request waiting for it, which reverses the
   * payment. Must come from someone other than the requester and the first
   * approver.
   *
   * `POST /finance/payment-reversals/web/{id}/second-approval`, no body.
   */
  async secondApprove(id: string): Promise<PaymentReversal> {
    const data = await api.post<Raw>(`${BASE}/${id}/second-approval`);
    return safeParsePaymentReversal(data);
  },

  /**
   * Refuses an open request with a reason. Nothing moves.
   *
   * `POST /finance/payment-reversals/web/{id}/reject`.
   */
  async reject(id: string, dto: RejectPaymentReversalRequest): Promise<PaymentReversal> {
    const data = await api.post<Raw>(`${BASE}/${id}/reject`, rejectPaymentReversalToJson(dto));
    return safeParsePaymentReversal(data);
  },

  /**
   * Withdraws the caller's own open request.
   *
   * `POST /finance/payment-reversals/web/{id}/cancel`, no body.
   */
  async cancel(id: string): Promise<PaymentReversal> {
    const data = await api.post<Raw>(`${BASE}/${id}/cancel`);
    return safeParsePaymentReversal(data);
  },
};
