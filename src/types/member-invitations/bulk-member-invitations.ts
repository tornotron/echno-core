/**
 * @module bulk-member-invitations
 *
 * Invitations for a list of people uploaded as a sheet (echno-backend
 * `BulkInvitationControllerWeb`, `/invitations/web/bulk`). The sheet has the
 * columns Name, Email, Designation and Phone; Name and Email are required.
 *
 * Two steps. The preview reads the sheet and says row by row who can be
 * invited; it writes nothing. The confirm sends the rows back with one role
 * and one reporting manager for all of them, and each ready row is invited
 * exactly as a single invitation is: the identity provider emails the link,
 * and nobody becomes an employee until they accept. A repeated confirm sends
 * nothing twice; rows already sent come back as `ALREADY_INVITED`.
 */

import { z } from 'zod';
import { nullableNumber, nullableString } from '../../lib/validation/backend-schema';

/** The most people one upload may list. */
export const BULK_MEMBER_INVITATION_MAX_ROWS = 500;

/** The largest file the backend reads, in bytes (2 MB). */
export const BULK_MEMBER_INVITATION_MAX_FILE_BYTES = 2 * 1024 * 1024;

/** The template's header row, in order. */
export const BULK_MEMBER_INVITATION_COLUMNS = ['Name', 'Email', 'Designation', 'Phone'] as const;

/**
 * Where a listed person stands before anything is sent (backend
 * `BulkInvitationRowStatus`).
 *
 * - `READY`: a confirm invites the row.
 * - `INVALID`: the row has a problem to fix in the sheet.
 * - `ALREADY_MEMBER`: already an employee here; skipped.
 * - `ALREADY_INVITED`: already has an open invitation here; skipped.
 * - `UNKNOWN`: a status this client does not know yet. Treated as not ready.
 */
export type BulkMemberInvitationRowStatus =
  | 'READY'
  | 'INVALID'
  | 'ALREADY_MEMBER'
  | 'ALREADY_INVITED'
  | 'UNKNOWN';

/**
 * What a confirm did with a listed person (backend `BulkInvitationOutcome`).
 * `UNKNOWN` is an outcome this client does not know yet.
 */
export type BulkMemberInvitationOutcome =
  | 'SENT'
  | 'ALREADY_MEMBER'
  | 'ALREADY_INVITED'
  | 'FAILED'
  | 'UNKNOWN';

const ROW_STATUSES: readonly BulkMemberInvitationRowStatus[] = [
  'READY',
  'INVALID',
  'ALREADY_MEMBER',
  'ALREADY_INVITED',
];

const OUTCOMES: readonly BulkMemberInvitationOutcome[] = [
  'SENT',
  'ALREADY_MEMBER',
  'ALREADY_INVITED',
  'FAILED',
];

/** One person read from the sheet (backend `BulkInvitationPreviewRowDto`). */
export interface BulkMemberInvitationPreviewRow {
  /** The row's number in the sheet, from 1, header included. */
  rowNumber: number;
  name?: string;
  /** Trimmed and in lower case. */
  email?: string;
  designation?: string;
  /** Spaces and dashes removed. */
  phone?: string;
  status: BulkMemberInvitationRowStatus;
  /** What is wrong with the row, or why it is skipped. Empty when ready. */
  errors: string[];
}

/** An uploaded list read row by row (backend `BulkInvitationPreviewDto`). */
export interface BulkMemberInvitationPreview {
  /** Absent for a CSV, or when the file could not be read. */
  sheetName?: string;
  rows: BulkMemberInvitationPreviewRow[];
  /**
   * Why the file as a whole cannot be used (no header row, more than the row
   * limit). When present, `rows` is empty.
   */
  fileErrors: string[];
  readyCount: number;
  invalidCount: number;
  /** Rows already an employee here or already invited. */
  skippedCount: number;
  maxRows: number;
}

/** One person to invite, as the preview returned them (backend `BulkInvitationRowDto`). */
export interface BulkMemberInvitationRow {
  rowNumber: number;
  name?: string;
  email?: string;
  designation?: string;
  phone?: string;
}

/** Body of `POST /invitations/web/bulk` (backend `BulkInvitationRequestDto`). */
export interface BulkMemberInvitationRequest {
  /**
   * One role every person gets across the organization. Absent for Employee:
   * the person holds only what every employee holds.
   */
  roleId?: string;
  /**
   * The reporting manager every person gets. Absent for the caller, when the
   * caller is an active employee here.
   */
  managerId?: number;
  /** At most {@link BULK_MEMBER_INVITATION_MAX_ROWS}. */
  rows: BulkMemberInvitationRow[];
}

/** What a confirm did with one row (backend `BulkInvitationResultRowDto`). */
export interface BulkMemberInvitationResultRow {
  rowNumber: number;
  email?: string;
  outcome: BulkMemberInvitationOutcome;
  /** The invitation recorded for a `SENT` row. */
  invitationId?: string;
  /** Why the row was skipped or failed. Empty when sent. */
  errors: string[];
}

/** The outcome of a confirm (backend `BulkInvitationResultDto`). */
export interface BulkMemberInvitationResult {
  rows: BulkMemberInvitationResultRow[];
  sentCount: number;
  skippedCount: number;
  failedCount: number;
}

const PreviewRowSchema = z.object({
  rowNumber: z.number(),
  name: nullableString,
  email: nullableString,
  designation: nullableString,
  phone: nullableString,
  status: nullableString,
  errors: z.array(z.string()).nullish(),
});

const PreviewSchema = z.object({
  sheetName: nullableString,
  rows: z.array(PreviewRowSchema).nullish(),
  fileErrors: z.array(z.string()).nullish(),
  readyCount: nullableNumber,
  invalidCount: nullableNumber,
  skippedCount: nullableNumber,
  maxRows: nullableNumber,
});

const ResultRowSchema = z.object({
  rowNumber: z.number(),
  email: nullableString,
  outcome: nullableString,
  invitationId: nullableString,
  errors: z.array(z.string()).nullish(),
});

const ResultSchema = z.object({
  rows: z.array(ResultRowSchema).nullish(),
  sentCount: nullableNumber,
  skippedCount: nullableNumber,
  failedCount: nullableNumber,
});

function known<T extends string>(value: string | null | undefined, values: readonly T[]): T | 'UNKNOWN' {
  return values.includes(value as T) ? (value as T) : 'UNKNOWN';
}

/**
 * Parses `POST /invitations/web/bulk/preview` into a typed
 * {@link BulkMemberInvitationPreview}. Non-strict: unknown keys are dropped,
 * and a status this client does not know reads as `UNKNOWN`, which is never
 * sent.
 *
 * @throws {Error} If a row has no `rowNumber`.
 */
export function parseBulkMemberInvitationPreview(json: unknown): BulkMemberInvitationPreview {
  const raw = PreviewSchema.parse(json);
  const rows = (raw.rows ?? []).map((row) => ({
    rowNumber: row.rowNumber,
    name: row.name ?? undefined,
    email: row.email ?? undefined,
    designation: row.designation ?? undefined,
    phone: row.phone ?? undefined,
    status: known(row.status, ROW_STATUSES),
    errors: row.errors ?? [],
  }));
  return {
    sheetName: raw.sheetName ?? undefined,
    rows,
    fileErrors: raw.fileErrors ?? [],
    readyCount: raw.readyCount ?? rows.filter((row) => row.status === 'READY').length,
    invalidCount: raw.invalidCount ?? rows.filter((row) => row.status === 'INVALID').length,
    skippedCount:
      raw.skippedCount ??
      rows.filter((row) => row.status === 'ALREADY_MEMBER' || row.status === 'ALREADY_INVITED').length,
    maxRows: raw.maxRows ?? BULK_MEMBER_INVITATION_MAX_ROWS,
  };
}

/**
 * Parses `POST /invitations/web/bulk` into a typed
 * {@link BulkMemberInvitationResult}. Non-strict, like the preview.
 *
 * @throws {Error} If a row has no `rowNumber`.
 */
export function parseBulkMemberInvitationResult(json: unknown): BulkMemberInvitationResult {
  const raw = ResultSchema.parse(json);
  const rows = (raw.rows ?? []).map((row) => ({
    rowNumber: row.rowNumber,
    email: row.email ?? undefined,
    outcome: known(row.outcome, OUTCOMES),
    invitationId: row.invitationId ?? undefined,
    errors: row.errors ?? [],
  }));
  return {
    rows,
    sentCount: raw.sentCount ?? rows.filter((row) => row.outcome === 'SENT').length,
    skippedCount:
      raw.skippedCount ??
      rows.filter((row) => row.outcome === 'ALREADY_MEMBER' || row.outcome === 'ALREADY_INVITED').length,
    failedCount: raw.failedCount ?? rows.filter((row) => row.outcome === 'FAILED').length,
  };
}

/**
 * The rows of a preview a confirm should send: the `READY` ones, as read.
 */
export function readyBulkMemberInvitationRows(preview: BulkMemberInvitationPreview): BulkMemberInvitationRow[] {
  return preview.rows
    .filter((row) => row.status === 'READY')
    .map((row) => ({
      rowNumber: row.rowNumber,
      name: row.name,
      email: row.email,
      designation: row.designation,
      phone: row.phone,
    }));
}

/**
 * Serializes a {@link BulkMemberInvitationRequest} into the body of
 * `POST /invitations/web/bulk`. An absent role or manager is left out rather
 * than sent as null, and so is an absent cell.
 */
export function bulkMemberInvitationRequestToJson(
  request: BulkMemberInvitationRequest
): Record<string, unknown> {
  const json: Record<string, unknown> = {
    rows: request.rows.map((row) => {
      const out: Record<string, unknown> = { rowNumber: row.rowNumber };
      if (row.name !== undefined) out.name = row.name;
      if (row.email !== undefined) out.email = row.email;
      if (row.designation !== undefined) out.designation = row.designation;
      if (row.phone !== undefined) out.phone = row.phone;
      return out;
    }),
  };
  if (request.roleId !== undefined) json.roleId = request.roleId;
  if (request.managerId !== undefined) json.managerId = request.managerId;
  return json;
}
