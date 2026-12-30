/**
 * @module payment-reversal
 *
 * Domain type and parser for a payment reversal request: the record that a
 * posted payment was asked to be undone, the approvals given on it and what
 * became of the ask.
 *
 * Nothing is deleted. A project manager asks for the reversal of a posted
 * payment (`POST /finance/payment-reversals/web`), a finance manager approves
 * it, and on approval the server counters the payment's journal and marks the
 * payment reversed. A payment touching more than one bill needs a second
 * approval from a different person. The requester can approve at neither
 * stage.
 */
import { z } from 'zod';
import { parseUuid } from '../../lib/utils/parse-id';
import {
  money,
  nullableBoolean,
  nullableNumber,
  nullableString,
  opaque,
  optionalNumericId,
} from '../../lib/validation/backend-schema';
import { PaymentReversalStatus, ReversiblePaymentType } from './enums';

/**
 * Shape of the backend `PaymentReversalDto` at the parse boundary.
 * Non-strict: a field the server adds later parses through untouched.
 */
const PaymentReversalResponseSchema = z.object({
  id: opaque,
  organizationId: optionalNumericId,
  paymentType: opaque,
  paymentId: opaque,
  paymentNumber: nullableString,
  projectId: optionalNumericId,
  amount: money,
  billCount: nullableNumber,
  needsSecondApproval: nullableBoolean,
  status: opaque,
  reason: nullableString,
  requestedBy: optionalNumericId,
  requestedByName: nullableString,
  requestedAt: nullableString,
  firstApprovedBy: optionalNumericId,
  firstApprovedByName: nullableString,
  firstApprovedAt: nullableString,
  decidedBy: optionalNumericId,
  decidedByName: nullableString,
  decidedAt: nullableString,
  decisionNote: nullableString,
  reversalJournalEntryId: nullableString,
  createdAt: nullableString,
  updatedAt: nullableString,
  billId: nullableString,
});

/** A request to reverse one posted payment, with the approvals and decision taken on it. */
export interface PaymentReversal {
  /** UUID of the request. */
  id: string;

  /** Owning organization. */
  organizationId?: number;

  /** The kind of payment the request names. */
  paymentType: ReversiblePaymentType;

  /** UUID of that payment, within its own kind. */
  paymentId: string;

  /** The payment's number as it was when the request was raised. */
  paymentNumber: string;

  /** Project the payment is charged to. Absent for a customer receipt, which sits on no project. */
  projectId?: number;

  /** Amount the reversal takes back. */
  amount: number;

  /** How many bills the payment is applied to. */
  billCount: number;

  /** Whether the reversal needs a second approval, because it touches more than one bill. */
  needsSecondApproval: boolean;

  /** Where the request stands. */
  status: PaymentReversalStatus;

  /** Why the reversal was asked for. */
  reason: string;

  /** User id of the requester. */
  requestedBy?: number;

  /** Display name of the requester. */
  requestedByName?: string;

  /** ISO 8601 timestamp the request was raised. */
  requestedAt?: string;

  /** User id of whoever gave the first of two approvals. Absent unless a second approval is needed and the first was given. */
  firstApprovedBy?: number;

  /** Display name of the first approver. */
  firstApprovedByName?: string;

  /** ISO 8601 timestamp of the first approval. */
  firstApprovedAt?: string;

  /** User id of whoever executed, rejected or withdrew the request. Absent while it is open. */
  decidedBy?: number;

  /** Display name of the decider. Absent while the request is open. */
  decidedByName?: string;

  /** ISO 8601 timestamp of the decision. Absent while the request is open. */
  decidedAt?: string;

  /** The reason on a rejection, or a note on the other decisions. */
  decisionNote?: string;

  /** Journal entry that countered the payment's own. Absent until executed, and on a payment with no journal. */
  reversalJournalEntryId?: string;

  /** ISO 8601 timestamp the row was created. */
  createdAt?: string;

  /** ISO 8601 timestamp the row was last written. */
  updatedAt?: string;

  /**
   * The contractor bill a `CONTRACT_BILL_PAYMENT` pays, for a link to the
   * bill. Absent for the other kinds, which name no single bill, and from a
   * backend that predates the field.
   */
  billId?: string;
}

function asPaymentType(raw: unknown): ReversiblePaymentType {
  return Object.values(ReversiblePaymentType).includes(raw as ReversiblePaymentType)
    ? (raw as ReversiblePaymentType)
    : ReversiblePaymentType.customerReceipt;
}

function asStatus(raw: unknown): PaymentReversalStatus {
  return Object.values(PaymentReversalStatus).includes(raw as PaymentReversalStatus)
    ? (raw as PaymentReversalStatus)
    : PaymentReversalStatus.pending;
}

/**
 * Parses a raw `PaymentReversalDto` into a typed {@link PaymentReversal}.
 *
 * An unknown `status` falls back to {@link PaymentReversalStatus.pending} and
 * an unknown `paymentType` to {@link ReversiblePaymentType.customerReceipt},
 * so an unexpected backend value does not break list rendering. Optional
 * fields resolve to `undefined`.
 *
 * @param json - The raw JSON object from the backend.
 * @returns The parsed {@link PaymentReversal}.
 * @throws {TypeError} When `id` or `paymentId` is missing or empty.
 */
export function parsePaymentReversal(json: unknown): PaymentReversal {
  const raw = PaymentReversalResponseSchema.parse(json);
  return {
    id: parseUuid(raw.id, 'parsePaymentReversal.id'),
    organizationId: raw.organizationId ?? undefined,
    paymentType: asPaymentType(raw.paymentType),
    paymentId: parseUuid(raw.paymentId, 'parsePaymentReversal.paymentId'),
    paymentNumber: raw.paymentNumber ?? '',
    projectId: raw.projectId ?? undefined,
    amount: raw.amount ?? 0,
    billCount: raw.billCount ?? 0,
    needsSecondApproval: raw.needsSecondApproval ?? false,
    status: asStatus(raw.status),
    reason: raw.reason ?? '',
    requestedBy: raw.requestedBy ?? undefined,
    requestedByName: raw.requestedByName ?? undefined,
    requestedAt: raw.requestedAt ?? undefined,
    firstApprovedBy: raw.firstApprovedBy ?? undefined,
    firstApprovedByName: raw.firstApprovedByName ?? undefined,
    firstApprovedAt: raw.firstApprovedAt ?? undefined,
    decidedBy: raw.decidedBy ?? undefined,
    decidedByName: raw.decidedByName ?? undefined,
    decidedAt: raw.decidedAt ?? undefined,
    decisionNote: raw.decisionNote ?? undefined,
    reversalJournalEntryId: raw.reversalJournalEntryId ?? undefined,
    createdAt: raw.createdAt ?? undefined,
    updatedAt: raw.updatedAt ?? undefined,
    billId: raw.billId ?? undefined,
  };
}
