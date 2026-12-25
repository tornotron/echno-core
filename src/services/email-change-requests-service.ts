/**
 * @module email-change-requests-service
 *
 * Typed client for sign-in email change requests (echno-backend
 * `EmailChangeControllerWeb`).
 *
 * | Method | Path | Response |
 * | --- | --- | --- |
 * | POST | `/email-change-requests/web` | `EmailChangeRequestDto` (201) |
 * | GET | `/email-change-requests/web/mine` | `EmailChangeRequestDto[]`, newest first |
 * | POST | `/email-change-requests/web/{id}/cancel` | `EmailChangeRequestDto` |
 * | GET | `/email-change-requests/web?status&pageNo&pageSize` | `EmailChangeRequestDto[]`, newest first |
 * | POST | `/email-change-requests/web/{id}/approve` | `EmailChangeRequestDto` |
 * | POST | `/email-change-requests/web/{id}/reject` | `EmailChangeRequestDto` |
 *
 * Any member asks for, lists and cancels their own change. Listing all
 * requests and deciding them needs `team:manage-user-accounts` across the
 * organization, which the System Admin holds. Asking answers 400 for an
 * address that is already the caller's and 409 when another account uses it
 * or the caller has a request still open. Deciding or cancelling answers 400
 * once the request is decided.
 *
 * All functions throw {@link ApiError} on non-2xx responses or parse failures.
 */

import { api, ApiError } from '../lib/api/api-client';
import { logger } from '../lib/logger';
import {
  EmailChangeRequest,
  EmailChangeRequestListParams,
  parseEmailChangeRequest,
} from '../types/email-change-requests/email-change-requests';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ApiResponse = any;

const BASE = '/email-change-requests/web';

function safeParse(data: ApiResponse): EmailChangeRequest {
  try {
    return parseEmailChangeRequest(data);
  } catch (error) {
    logger.error('Failed to parse email change request:', error);
    throw new ApiError('Failed to process email change data. Please try again.', 422);
  }
}

function safeParseList(data: ApiResponse): EmailChangeRequest[] {
  if (!Array.isArray(data)) {
    logger.error('Expected a list of email change requests, got:', data);
    throw new ApiError('Failed to process email change data. Please try again.', 422);
  }
  return data.map(safeParse);
}

export const emailChangeRequestsService = {
  /**
   * Asks to sign in with a different address. Nothing changes until a System
   * Admin approves it.
   *
   * `POST /email-change-requests/web` → `EmailChangeRequestDto`
   *
   * @throws {ApiError} 400 or 409 as described on the module.
   */
  async request(newEmail: string): Promise<EmailChangeRequest> {
    return safeParse(await api.post<ApiResponse>(BASE, { newEmail: newEmail.trim() }));
  },

  /**
   * The caller's own requests in the current organization, newest first.
   *
   * `GET /email-change-requests/web/mine` → `EmailChangeRequestDto[]`
   */
  async mine(): Promise<EmailChangeRequest[]> {
    return safeParseList(await api.get<ApiResponse>(`${BASE}/mine`));
  },

  /**
   * Withdraws the caller's own request while it waits for a decision.
   *
   * `POST /email-change-requests/web/{id}/cancel` → `EmailChangeRequestDto`
   *
   * @throws {ApiError} 400 once decided; 404 for someone else's request.
   */
  async cancel(id: string): Promise<EmailChangeRequest> {
    return safeParse(await api.post<ApiResponse>(`${BASE}/${id}/cancel`));
  },

  /**
   * One page of the organization's requests, newest first. System Admin only.
   *
   * `GET /email-change-requests/web` → `EmailChangeRequestDto[]`
   */
  async list(params: EmailChangeRequestListParams = {}): Promise<EmailChangeRequest[]> {
    const query: Record<string, string | number> = {};
    if (params.status !== undefined) query.status = params.status;
    if (params.pageNo !== undefined) query.pageNo = params.pageNo;
    if (params.pageSize !== undefined) query.pageSize = params.pageSize;
    return safeParseList(await api.get<ApiResponse>(BASE, query));
  },

  /**
   * Approves a request. The sign-in provider is changed within a minute or
   * two, then Echno's record.
   *
   * `POST /email-change-requests/web/{id}/approve` → `EmailChangeRequestDto`
   *
   * @throws {ApiError} 400 once decided; 409 when another account now uses the address.
   */
  async approve(id: string): Promise<EmailChangeRequest> {
    return safeParse(await api.post<ApiResponse>(`${BASE}/${id}/approve`));
  },

  /**
   * Rejects a request. The person is told, with the reason when one is given.
   *
   * `POST /email-change-requests/web/{id}/reject` → `EmailChangeRequestDto`
   *
   * @throws {ApiError} 400 once decided.
   */
  async reject(id: string, reason?: string): Promise<EmailChangeRequest> {
    const payload: { reason?: string } = {};
    const trimmed = reason?.trim();
    if (trimmed) payload.reason = trimmed;
    return safeParse(await api.post<ApiResponse>(`${BASE}/${id}/reject`, payload));
  },
};
