/**
 * @module email-change-requests
 *
 * Requests to change the address a person signs in with (echno-backend
 * `EmailChangeControllerWeb`, `/email-change-requests/web`). The person asks
 * from their profile and a System Admin of the organization approves or
 * rejects. On approval the identity provider is changed first and Echno's
 * record follows, so the request reads `APPROVED` for a minute or two and
 * then `APPLIED`.
 *
 * Request ids are UUID strings; user ids stay numeric.
 */

import { z } from 'zod';
import { backendDate, nullableNumber, nullableString } from '../../lib/validation/backend-schema';
import { parseUTCDate } from '../../lib/utils/date-helpers';

/**
 * Where a request stands (backend `EmailChangeStatus`).
 *
 * - `PENDING`: waiting for a System Admin. The person may cancel it.
 * - `APPROVED`: approved; the sign-in provider is being changed.
 * - `APPLIED`: the new address is what the person signs in with.
 * - `REJECTED`: a System Admin refused it; see `rejectionReason`.
 * - `CANCELLED`: the person withdrew it.
 * - `FAILED`: approved, but the sign-in provider refused the address; see
 *   `failureReason`.
 * - `UNKNOWN`: a status this client does not know yet. It offers no action.
 */
export type EmailChangeStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'APPLIED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'FAILED'
  | 'UNKNOWN';

const KNOWN_STATUSES: readonly EmailChangeStatus[] = [
  'PENDING',
  'APPROVED',
  'APPLIED',
  'REJECTED',
  'CANCELLED',
  'FAILED',
];

/** A sign-in email change request (backend `EmailChangeRequestDto`). */
export interface EmailChangeRequest {
  id: string;
  userId: number;
  /** The person who asked. */
  userName?: string;
  /** The address they signed in with when they asked. */
  currentEmail?: string;
  newEmail: string;
  status: EmailChangeStatus;
  requestedAt?: Date;
  decidedByUserId?: number;
  decidedByName?: string;
  decidedAt?: Date;
  rejectionReason?: string;
  appliedAt?: Date;
  failureReason?: string;
}

/** Query parameters of `GET /email-change-requests/web`. */
export interface EmailChangeRequestListParams {
  /** Only requests in this status. */
  status?: Exclude<EmailChangeStatus, 'UNKNOWN'>;
  /** Zero-based page index. The backend defaults to 0. */
  pageNo?: number;
  /** Rows per page. The backend defaults to 10. */
  pageSize?: number;
}

const EmailChangeRequestResponseSchema = z.object({
  id: z.string(),
  userId: z.number(),
  userName: nullableString,
  currentEmail: nullableString,
  newEmail: z.string(),
  status: nullableString,
  requestedAt: backendDate,
  decidedByUserId: nullableNumber,
  decidedByName: nullableString,
  decidedAt: backendDate,
  rejectionReason: nullableString,
  appliedAt: backendDate,
  failureReason: nullableString,
});

function statusOf(value: string | null | undefined): EmailChangeStatus {
  return KNOWN_STATUSES.includes(value as EmailChangeStatus) ? (value as EmailChangeStatus) : 'UNKNOWN';
}

/**
 * Parses a raw API payload into a typed {@link EmailChangeRequest}.
 *
 * Non-strict: unknown keys are dropped, and a status this client does not
 * know reads as `UNKNOWN`. Timestamps are instants and read as UTC.
 *
 * @throws {Error} If `id`, `userId` or `newEmail` is missing.
 */
export function parseEmailChangeRequest(json: unknown): EmailChangeRequest {
  const raw = EmailChangeRequestResponseSchema.parse(json);
  return {
    id: raw.id,
    userId: raw.userId,
    userName: raw.userName ?? undefined,
    currentEmail: raw.currentEmail ?? undefined,
    newEmail: raw.newEmail,
    status: statusOf(raw.status),
    requestedAt: parseUTCDate(raw.requestedAt) ?? undefined,
    decidedByUserId: raw.decidedByUserId ?? undefined,
    decidedByName: raw.decidedByName ?? undefined,
    decidedAt: parseUTCDate(raw.decidedAt) ?? undefined,
    rejectionReason: raw.rejectionReason ?? undefined,
    appliedAt: parseUTCDate(raw.appliedAt) ?? undefined,
    failureReason: raw.failureReason ?? undefined,
  };
}

/** Whether a request still waits for a decision, so it can be cancelled, approved or rejected. */
export function isEmailChangePending(request: Pick<EmailChangeRequest, 'status'>): boolean {
  return request.status === 'PENDING';
}

/** Whether a request is still open: waiting for a decision, or approved and being applied. */
export function isEmailChangeOpen(request: Pick<EmailChangeRequest, 'status'>): boolean {
  return request.status === 'PENDING' || request.status === 'APPROVED';
}
