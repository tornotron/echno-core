/**
 * @module payment-reversals/enums
 *
 * Enumerated values shared by the payment-reversals domain.
 */

/**
 * The kinds of posted payment a reversal request can name. A closed set: the
 * server resolves each within the caller's organization and refuses any other
 * value.
 */
export enum ReversiblePaymentType {
  /**
   * A payment received from a customer and allocated across one or more
   * invoices (`PaymentDto`, `/finance/payments/web`). It sits on no project.
   */
  customerReceipt = 'CUSTOMER_RECEIPT',

  /**
   * An outgoing construction payment voucher (`/finance/construction-payments/web`),
   * charged to one project and naming at most one bill.
   */
  constructionPayment = 'CONSTRUCTION_PAYMENT',

  /**
   * A settled payment of one contractor bill in the Work Progress billing
   * module (`/contract-billing/web/bills/{id}/payments`), on the bill's project.
   */
  contractBillPayment = 'CONTRACT_BILL_PAYMENT',
}

/** Human-readable label for each {@link ReversiblePaymentType}. */
export const reversiblePaymentTypeLabels: Record<ReversiblePaymentType, string> = {
  [ReversiblePaymentType.customerReceipt]: 'Customer receipt',
  [ReversiblePaymentType.constructionPayment]: 'Construction payment',
  [ReversiblePaymentType.contractBillPayment]: 'Contractor bill payment',
};

/**
 * Where a payment reversal request stands.
 *
 * A request is written {@link PaymentReversalStatus.pending}. An approver
 * holding `payment-reversals:approve` either executes it straight away
 * ({@link PaymentReversalStatus.approved}) or, when the payment touches more
 * than one bill, gives the first of two approvals
 * ({@link PaymentReversalStatus.awaitingSecondApproval}). The second comes
 * from a different person holding `payment-reversals:approve-multi-bill`.
 * Rejected and cancelled requests stay on record.
 */
export enum PaymentReversalStatus {
  /** Raised and waiting for the first approver. */
  pending = 'PENDING',

  /** Approved once; the payment touches several bills and needs a second approval. */
  awaitingSecondApproval = 'AWAITING_SECOND_APPROVAL',

  /** Executed: the payment's journal was countered and the payment is marked reversed. */
  approved = 'APPROVED',

  /** Refused by an approver, with the reason kept on the record. */
  rejected = 'REJECTED',

  /** Withdrawn by the requester before a decision. */
  cancelled = 'CANCELLED',
}

/** The statuses a request can still be decided or withdrawn in. */
export const OPEN_PAYMENT_REVERSAL_STATUSES: readonly PaymentReversalStatus[] = [
  PaymentReversalStatus.pending,
  PaymentReversalStatus.awaitingSecondApproval,
];

/** Human-readable label for each {@link PaymentReversalStatus}. */
export const paymentReversalStatusLabels: Record<PaymentReversalStatus, string> = {
  [PaymentReversalStatus.pending]: 'Pending',
  [PaymentReversalStatus.awaitingSecondApproval]: 'Awaiting second approval',
  [PaymentReversalStatus.approved]: 'Approved',
  [PaymentReversalStatus.rejected]: 'Rejected',
  [PaymentReversalStatus.cancelled]: 'Cancelled',
};

/**
 * Tailwind badge utility classes (background + text, with dark-mode
 * variants) for each {@link PaymentReversalStatus}.
 */
export const paymentReversalStatusBadgeColors: Record<PaymentReversalStatus, string> = {
  [PaymentReversalStatus.pending]:
    'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-400',
  [PaymentReversalStatus.awaitingSecondApproval]:
    'bg-blue-100 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400',
  [PaymentReversalStatus.approved]:
    'bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400',
  [PaymentReversalStatus.rejected]:
    'bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-400',
  [PaymentReversalStatus.cancelled]:
    'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400',
};

/**
 * The payment statuses a reversal can be requested from, one per kind: a
 * customer receipt that is `POSTED`, a construction payment voucher that is
 * `COMPLETED`, a contractor bill payment that is `SETTLED`. The server makes
 * the final call (a payment with an open request, or whose journal is no
 * longer posted, is refused with a message naming the blocker); this is what
 * a screen asks before offering the control.
 */
export const REVERSIBLE_PAYMENT_STATUS: Record<ReversiblePaymentType, string> = {
  [ReversiblePaymentType.customerReceipt]: 'POSTED',
  [ReversiblePaymentType.constructionPayment]: 'COMPLETED',
  [ReversiblePaymentType.contractBillPayment]: 'SETTLED',
};

/**
 * Whether a payment of this kind, in this status, can have a reversal
 * requested on it.
 *
 * @param type - The kind of payment.
 * @param status - The payment's own status, as its DTO carries it.
 * @returns True for `POSTED`, `COMPLETED` or `SETTLED` on the matching kind.
 */
export function isPaymentReversible(
  type: ReversiblePaymentType,
  status: string | undefined | null
): boolean {
  return !!status && REVERSIBLE_PAYMENT_STATUS[type] === status;
}
