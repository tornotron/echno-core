/**
 * @module finance-payment-service
 *
 * Typed client for the customer-payment (receipt) endpoints
 * (`/finance/payments/web`, resolved against the `/api/v1` base).
 *
 * Endpoint audit (response DTO label → classification):
 * - `GET  /finance/payments/web`      → `PageResponse<PaymentDto>` (page)
 * - `POST /finance/payments/web`      → `PaymentDto` (full; accepts an `Idempotency-Key` header)
 * - `GET  /finance/payments/web/{id}` → `PaymentDto` (query)
 *
 * The listing comes back newest payment date first, with the id breaking a
 * same-day tie. The order is fixed on the server, so paging is stable between
 * requests and there is no sort to choose here. Each row carries its
 * allocations with the invoice numbers, as the detail does.
 */

import { api, ApiError } from '../lib/api/api-client';
import { logger } from '../lib/logger';
import { readPageMeta, type PageOf } from '../lib/utils/page';
import {
  CustomerPaymentStatus,
  Payment,
  parsePayment,
  RecordPaymentRequest,
  recordPaymentToJson,
} from '../types/finance';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ApiResponse = any;

const BASE = '/finance/payments/web';

/** A parsed page of customer payments, from the shared page envelope. */
export type PagedPayment = PageOf<Payment>;

/** Rows per page when the caller names none, as for the invoice listing. */
export const PAYMENT_PAGE_SIZE = 20;

/** Paging and filter options for the payment listing. They combine with AND. */
export interface PaymentListParams {
  /** 0-based page index. */
  pageNo?: number;
  /** Rows per page. Defaults to {@link PAYMENT_PAGE_SIZE}; the server caps it at 500. */
  pageSize?: number;
  /** Restrict to payments with an allocation to this invoice. */
  invoiceId?: string;
  /** Restrict to payments received from this customer. */
  customerId?: string;
  /** Restrict to `POSTED` or `REVERSED` payments. */
  status?: CustomerPaymentStatus;
  /** Earliest payment date, inclusive (`YYYY-MM-DD`). */
  from?: string;
  /** Latest payment date, inclusive (`YYYY-MM-DD`). The server refuses a `from` after it with a 400. */
  to?: string;
}

/** Safely parse a payment, converting parse failures into a 422 ApiError. */
function safeParsePayment(data: ApiResponse): Payment {
  try {
    return parsePayment(data);
  } catch (error) {
    logger.error('Failed to parse payment data:', error);
    throw new ApiError('Failed to process payment data. Please try again.', 422);
  }
}

/**
 * Normalizes the page envelope. A row that is present but unreadable becomes
 * a 422 rather than being dropped, as for the invoice listing.
 */
function safeParsePaymentPage(data: ApiResponse, pageNo: number, pageSize: number): PagedPayment {
  const items: ApiResponse[] = Array.isArray(data)
    ? data
    : Array.isArray(data?.content)
      ? data.content
      : [];
  let content: Payment[];
  try {
    content = items.map((item) => parsePayment(item));
  } catch (error) {
    logger.error('Failed to parse payment listing data:', error);
    throw new ApiError('Failed to process payment data. Please try again.', 422);
  }
  return {
    content,
    ...readPageMeta(Array.isArray(data) ? undefined : data, content.length, {
      page: pageNo,
      size: pageSize,
    }),
  };
}

/**
 * Finance Payment Service — recording and reading incoming customer receipts.
 */
export const financePaymentService = {
  /**
   * Lists customer payments for the current tenant.
   *
   * `GET /finance/payments/web` → `PageResponse<PaymentDto>`, normalized to a
   * {@link PagedPayment}. A filter left unset is not sent, so that dimension
   * stays unfiltered on the server.
   *
   * @param params - Optional page plus invoice, customer, status and date filters.
   * @returns The requested {@link PagedPayment}.
   * @throws {ApiError} On non-2xx responses, or 422 if a row fails to parse.
   */
  async list(params: PaymentListParams = {}): Promise<PagedPayment> {
    const pageNo = params.pageNo ?? 0;
    const pageSize = params.pageSize ?? PAYMENT_PAGE_SIZE;
    const query: Record<string, string | number> = { pageNo, pageSize };
    if (params.invoiceId) query.invoiceId = params.invoiceId;
    if (params.customerId) query.customerId = params.customerId;
    if (params.status) query.status = params.status;
    if (params.from) query.from = params.from;
    if (params.to) query.to = params.to;
    const data = await api.get<ApiResponse>(BASE, query);
    return safeParsePaymentPage(data, pageNo, pageSize);
  },

  /**
   * Fetches a single payment by id.
   *
   * `GET /finance/payments/web/{id}`
   *
   * @param id - UUID of the payment.
   * @returns The {@link Payment}.
   * @throws {ApiError} On non-2xx responses or if the response fails to parse.
   */
  async getById(id: string): Promise<Payment> {
    const data = await api.get<ApiResponse>(`${BASE}/${id}`);
    return safeParsePayment(data);
  },

  /**
   * Records a customer payment, allocating it across invoices.
   *
   * `POST /finance/payments/web` → `PaymentDto` (full).
   *
   * When `idempotencyKey` is provided it is sent as the `Idempotency-Key`
   * header so retries of the same logical payment are de-duplicated by the
   * backend (guards against double-recording on network retries).
   *
   * @param dto - Payment fields ({@link RecordPaymentRequest}); its
   *   `allocations` should sum to `amount`.
   * @param idempotencyKey - Optional dedupe key for safe retries.
   * @returns The recorded {@link Payment}.
   * @throws {ApiError} On non-2xx responses or if the response fails to parse.
   */
  async record(
    dto: RecordPaymentRequest,
    idempotencyKey?: string
  ): Promise<Payment> {
    const data = await api.post<ApiResponse>(
      BASE,
      recordPaymentToJson(dto),
      undefined,
      idempotencyKey
        ? { headers: { 'Idempotency-Key': idempotencyKey } }
        : undefined
    );
    return safeParsePayment(data);
  },
};
