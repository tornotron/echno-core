/**
 * @module purchase-orders-service
 *
 * Typed client for the purchase-orders backend endpoints under
 * `/purchase-orders/web`. Wraps `api.*` calls and parses raw JSON into
 * strongly-typed {@link PurchaseOrder} domain objects (each one carrying
 * its embedded {@link PurchaseOrderItem} array).
 *
 * All exported functions throw {@link ApiError} on non-2xx responses or
 * when the response payload fails parsing.
 */

import { api, ApiError } from '../lib/api/api-client';
import { safeParse } from '../lib/utils/safe-parse';
import {
  type PurchaseOrderStats,
  parsePurchaseOrderStats,
} from '../types/purchase-orders/purchase-order-stats';
import { logger } from './../lib/logger';
import {
  PurchaseOrder,
  PurchaseOrderStatus,
  parsePurchaseOrder,
  CreatePurchaseOrderRequest,
  UpdatePurchaseOrderRequest,
  createPurchaseOrderToJson,
  updatePurchaseOrderToJson,
} from '../types/purchase-orders';
import { parsePage, readAllPages } from '../lib/utils/page';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

/**
 * Backend response shape audit:
 *
 *   POST   /purchase-orders/web                              → PurchaseOrderDto    (full; items array embedded)
 *   GET    /purchase-orders/web                              → PurchaseOrderDto[]  (full list)
 *   GET    /purchase-orders/web/all?pageNo&pageSize          → PurchaseOrderDto[]  (paginated; returned as plain array, no envelope)
 *   GET    /purchase-orders/web/{id}                         → PurchaseOrderDto    (full)
 *   GET    /purchase-orders/web/vendor/{vendorId}            → PurchaseOrderDto[]  (full; filtered server-side by vendor)
 *   GET    /purchase-orders/web/indent/{indentId}            → PurchaseOrderDto[]  (full; filtered server-side by indent)
 *   GET    /purchase-orders/web/status/{status}              → PurchaseOrderDto[]  (full; filtered server-side by status)
 *   PATCH  /purchase-orders/web                              → PurchaseOrderDto    (full; the id is in the body, and there is no per-id route)
 *   PATCH  /purchase-orders/web/{id}/status?status           → ApiResponse         (ack per spec; status comes from a query-string parameter, body empty)
 *   DELETE /purchase-orders/web/{id}                         → (not implemented server-side)
 *
 * The PATCH status endpoint's spec-defined response is `ApiResponse`, but
 * the service parses it through {@link parsePurchaseOrder} on the
 * tolerant assumption the server may upgrade to returning the full
 * entity. The status mutation hook ({@link useUpdatePOStatus}) guards
 * against both shapes at runtime.
 *
 * Backend has no DELETE endpoint — {@link useDeletePurchaseOrder} fails
 * fast rather than issuing a request.
 */

/**
 * Parses a single purchase-order payload, wrapping parser failures in
 * {@link ApiError} so callers receive a uniform error shape.
 *
 * @param data - The raw JSON object from the backend.
 * @returns The parsed {@link PurchaseOrder}.
 * @throws {ApiError} When parsing fails (HTTP 422).
 */
function safeParsePurchaseOrder(data: Raw): PurchaseOrder {
  try {
    return parsePurchaseOrder(data);
  } catch (error) {
    logger.error('Failed to parse purchase order:', error);
    throw new ApiError('Failed to process purchase order data.', 422);
  }
}

/**
 * Parses an array of purchase-order payloads. Returns `[]` for any
 * non-array input (defensive against backend shape drift).
 *
 * @param data - The raw JSON array from the backend.
 * @returns An array of parsed {@link PurchaseOrder} objects.
 * @throws {ApiError} When any item fails parsing (HTTP 422).
 */
function safeParsePurchaseOrders(data: Raw[]): PurchaseOrder[] {
  if (!Array.isArray(data)) return [];
  try {
    return data.map((item) => parsePurchaseOrder(item));
  } catch (error) {
    logger.error('Failed to parse purchase orders:', error);
    throw new ApiError('Failed to process purchase orders data.', 422);
  }
}

/** Filters of the purchase order figures. */
export interface PurchaseOrderStatsParams {
  projectId?: number;
  vendorId?: number;
  /** Count only the orders the caller raised. */
  mine?: boolean;
}

export const purchaseOrdersService = {
  /**
   * Fetches the figures of the purchase orders the caller can see.
   *
   * `GET /purchase-orders/web/stats`, counted on the server over every
   * order, not a loaded page.
   *
   * @param params - Optional filters.
   * @returns The {@link PurchaseOrderStats}.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async getStats(params: PurchaseOrderStatsParams = {}): Promise<PurchaseOrderStats> {
    const query: Record<string, string | number | boolean> = {};
    if (params.projectId !== undefined) query.projectId = params.projectId;
    if (params.vendorId !== undefined) query.vendorId = params.vendorId;
    if (params.mine) query.mine = true;
    const data = await api.get<Raw>('/purchase-orders/web/stats', query);
    return safeParse(data, parsePurchaseOrderStats, 'purchase order figures');
  },

  /**
   * Creates a new purchase order together with its line items in one
   * round-trip.
   *
   * `POST /purchase-orders/web` → `PurchaseOrderDto` (full, with `items`
   * array populated).
   *
   * @param dto - The PO and inline line items to create.
   * @returns The created {@link PurchaseOrder}.
   * @throws {ApiError} On non-2xx HTTP responses or parser failure.
   */
  async create(dto: CreatePurchaseOrderRequest): Promise<PurchaseOrder> {
    const data = await api.post<Raw>(
      '/purchase-orders/web',
      createPurchaseOrderToJson(dto)
    );
    return safeParsePurchaseOrder(data);
  },

  /**
   * Fetches every purchase order (unpaginated).
   *
   * `GET /purchase-orders/web/all`, page by page: the unpaged
   * `GET /purchase-orders/web` stops at 500 rows.
   *
   * @returns An array of {@link PurchaseOrder} objects.
   * @throws {ApiError} On non-2xx HTTP responses or parser failure.
   */
  async getAll(): Promise<PurchaseOrder[]> {
    const data = (await readAllPages((page, size) =>
      api.get<Raw>('/purchase-orders/web/all', {
        pageNo: page,
        pageSize: size,
      })
    )) as Raw[];
    return safeParsePurchaseOrders(data);
  },

  /**
   * Fetches a page of purchase orders. The backend returns a plain array
   * for this endpoint (no paged envelope).
   *
   * `GET /purchase-orders/web/all?pageNo&pageSize` →
   * `PurchaseOrderDto[]` (full).
   *
   * @param pageNo - Zero-based page number. Defaults to `0`.
   * @param pageSize - Number of POs per page. Defaults to `10`.
   * @returns An array of {@link PurchaseOrder} objects for the page.
   * @throws {ApiError} On non-2xx HTTP responses or parser failure.
   */
  async getAllPaginated(pageNo = 0, pageSize = 10): Promise<PurchaseOrder[]> {
    const data = await api.get<Raw>('/purchase-orders/web/all', {
      pageNo,
      pageSize,
    });
    return parsePage(data, safeParsePurchaseOrders, {
      page: pageNo,
      size: pageSize,
    }).content;
  },

  /**
   * Fetches a single purchase order by ID.
   *
   * `GET /purchase-orders/web/{id}` → `PurchaseOrderDto` (full).
   *
   * @param id - Surrogate ID of the PO.
   * @returns The {@link PurchaseOrder}.
   * @throws {ApiError} On non-2xx HTTP responses or parser failure.
   */
  async getById(id: number): Promise<PurchaseOrder> {
    const data = await api.get<Raw>(`/purchase-orders/web/${id}`);
    return safeParsePurchaseOrder(data);
  },

  /**
   * Fetches every purchase order issued to the given vendor.
   *
   * `GET /purchase-orders/web/vendor/{vendorId}` →
   * `PurchaseOrderDto[]` (full).
   *
   * @param vendorId - Surrogate ID of the vendor.
   * @returns The matching {@link PurchaseOrder} array.
   * @throws {ApiError} On non-2xx HTTP responses or parser failure.
   */
  async getByVendor(vendorId: number): Promise<PurchaseOrder[]> {
    const data = await api.get<Raw[]>(
      `/purchase-orders/web/vendor/${vendorId}`
    );
    return safeParsePurchaseOrders(data);
  },

  /**
   * Fetches every purchase order originating from the given indent.
   *
   * `GET /purchase-orders/web/indent/{indentId}` →
   * `PurchaseOrderDto[]` (full).
   *
   * @param indentId - Surrogate ID of the indent.
   * @returns The matching {@link PurchaseOrder} array.
   * @throws {ApiError} On non-2xx HTTP responses or parser failure.
   */
  async getByIndent(indentId: number): Promise<PurchaseOrder[]> {
    const data = await api.get<Raw[]>(
      `/purchase-orders/web/indent/${indentId}`
    );
    return safeParsePurchaseOrders(data);
  },

  /**
   * Fetches every purchase order currently in the given lifecycle state.
   *
   * `GET /purchase-orders/web/status/{status}` →
   * `PurchaseOrderDto[]` (full).
   *
   * @param status - The {@link PurchaseOrderStatus} to filter by.
   * @returns The matching {@link PurchaseOrder} array.
   * @throws {ApiError} On non-2xx HTTP responses or parser failure.
   */
  async getByStatus(status: PurchaseOrderStatus): Promise<PurchaseOrder[]> {
    const data = await api.get<Raw[]>(`/purchase-orders/web/status/${status}`);
    return safeParsePurchaseOrders(data);
  },

  /**
   * Updates a purchase order. The id travels in the body; there is no
   * per-id PATCH route, and appending the id to the path produced a 404
   * on every edit of a PO's header or remarks.
   *
   * `PATCH /purchase-orders/web` → `PurchaseOrderDto` (full).
   *
   * @param dto - The patch request. Must include `id`.
   * @returns The updated {@link PurchaseOrder}.
   * @throws {ApiError} On non-2xx HTTP responses or parser failure.
   */
  async update(dto: UpdatePurchaseOrderRequest): Promise<PurchaseOrder> {
    const data = await api.patch<Raw>(
      '/purchase-orders/web',
      updatePurchaseOrderToJson(dto)
    );
    return safeParsePurchaseOrder(data);
  },

  /**
   * Moves a purchase order to a new status and returns the saved order.
   *
   * `PATCH /purchase-orders/web/{id}/status?status={status}` → `ApiResponse`
   * (`{ message }`), then `GET /purchase-orders/web/{id}` → `PurchaseOrderDto`.
   *
   * The PATCH acknowledges the change without echoing the order, so the order
   * is read back. Parsing the acknowledgement as an order used to fail with a
   * 422 after the status had already changed.
   *
   * @param id - Surrogate ID of the PO.
   * @param status - The target {@link PurchaseOrderStatus}.
   * @returns The {@link PurchaseOrder} as stored after the change.
   * @throws {ApiError} When the PATCH or the read-back fails, or the
   *   read-back cannot be parsed (status 422).
   */
  async updateStatus(
    id: number,
    status: PurchaseOrderStatus
  ): Promise<PurchaseOrder> {
    await api.patch<Raw>(`/purchase-orders/web/${id}/status`, {}, { status });
    return purchaseOrdersService.getById(id);
  },

  /**
   * Deletes a purchase order.
   *
   * `DELETE /purchase-orders/web/{id}` — **not implemented server-side**.
   * Calling this method issues the request and will produce a 404; use
   * a status transition to {@link PurchaseOrderStatus.cancelled} via
   * {@link useUpdatePOStatus} instead. The companion hook
   * {@link useDeletePurchaseOrder} fails fast with a clear message rather
   * than hitting the backend.
   *
   * @param id - Surrogate ID of the PO to delete.
   * @throws {ApiError} Will produce a 404 since the endpoint does not exist.
   * @deprecated Backend does not expose a delete endpoint; use a status
   *   transition to `CANCELLED` instead.
   */
  async delete(id: number): Promise<void> {
    await api.delete(`/purchase-orders/web/${id}`);
  },
};
