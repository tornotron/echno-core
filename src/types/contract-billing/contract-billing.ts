/**
 * @module contract-billing
 *
 * Domain types for running account (RA) and milestone billing in the Work
 * Progress module (`MODULE_WORK_PROGRESS`; echno-backend
 * `docs/specs/2026-10-04-ra-milestone-billing.md`).
 *
 * A contractor's bill is raised on a sub-contract and moves Draft, Submitted
 * (joint measurement), Verified, Certified (deduction rules applied, figures
 * frozen) and Approved (handed to finance as a payable), with Returned for
 * correction and Cancelled beside them. An RA bill has one line per BOQ item;
 * a milestone bill claims a percent of one contract milestone. Money is in
 * rupees to two places and quantities to three, as the backend rounds them.
 * An approved bill is then paid against its payable, one attempt at a time
 * (`docs/specs/2026-11-08-billing-in-inspection-and-payments.md`).
 *
 * The parsers are non-strict: a field the backend adds later never breaks
 * this client. An enum value this client does not know reads as the most
 * cautious member of its set.
 */

import { z } from 'zod';
import {
  backendDate,
  money,
  requiredMoney,
  nullableBoolean,
  nullableNumber,
  nullableString,
} from '../../lib/validation/backend-schema';
import { readPageMeta } from '../../lib/utils/page';

/** How a contract is billed. The first bill on a contract fixes it. */
export enum BillingModel {
  RUNNING_ACCOUNT = 'RUNNING_ACCOUNT',
  MILESTONE = 'MILESTONE',
}

/** Where a bill stands. */
export enum BillStatus {
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
  VERIFIED = 'VERIFIED',
  CERTIFIED = 'CERTIFIED',
  APPROVED = 'APPROVED',
  RETURNED = 'RETURNED',
  CANCELLED = 'CANCELLED',
}

/** What a commercial adjustment is. GST, variations, extra items and escalation add; the rest deduct. */
export enum DeductionKind {
  RETENTION = 'RETENTION',
  ADVANCE_RECOVERY = 'ADVANCE_RECOVERY',
  PENALTY_LD = 'PENALTY_LD',
  TDS = 'TDS',
  GST = 'GST',
  VARIATION = 'VARIATION',
  EXTRA_ITEM = 'EXTRA_ITEM',
  ESCALATION = 'ESCALATION',
  OTHER = 'OTHER',
}

/** Whether an adjustment adds to the bill or deducts from it. */
export enum AdjustmentEffect {
  ADD = 'ADD',
  DEDUCT = 'DEDUCT',
}

/** A percent of the bill's base, or a fixed amount. */
export enum DeductionBasis {
  PERCENT = 'PERCENT',
  FIXED = 'FIXED',
}

/** Where an adjustment line came from. */
export enum AdjustmentSource {
  RULE = 'RULE',
  MANUAL = 'MANUAL',
}

/** The category of a milestone requirement. */
export enum RequirementType {
  SCOPE = 'SCOPE',
  QUALITY_TEST = 'QUALITY_TEST',
  QA_QC = 'QA_QC',
  DOCUMENT = 'DOCUMENT',
  INSPECTION = 'INSPECTION',
}

/** Where a milestone requirement stands. */
export enum RequirementStatus {
  PENDING = 'PENDING',
  UNDER_REVIEW = 'UNDER_REVIEW',
  COMPLETED = 'COMPLETED',
  NOT_APPLICABLE = 'NOT_APPLICABLE',
}

/** Where one RA line stands, derived by the server from its quantities. */
export enum BillLineStatus {
  NOT_CLAIMED = 'NOT_CLAIMED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  VERIFIED = 'VERIFIED',
  PART_ACCEPTED = 'PART_ACCEPTED',
  REJECTED = 'REJECTED',
}

/** What happened to a bill, for its timeline. */
export enum BillEventType {
  CREATED = 'CREATED',
  CLAIM_UPDATED = 'CLAIM_UPDATED',
  SUBMITTED = 'SUBMITTED',
  MEASUREMENT_SAVED = 'MEASUREMENT_SAVED',
  VERIFIED = 'VERIFIED',
  ADJUSTMENTS_UPDATED = 'ADJUSTMENTS_UPDATED',
  CERTIFIED = 'CERTIFIED',
  APPROVED = 'APPROVED',
  RETURNED = 'RETURNED',
  CANCELLED = 'CANCELLED',
  DOCUMENT_ADDED = 'DOCUMENT_ADDED',
  DOCUMENT_REMOVED = 'DOCUMENT_REMOVED',
  NOTE = 'NOTE',
  PAYMENT_REQUESTED = 'PAYMENT_REQUESTED',
  PAYMENT_AUTHORIZED = 'PAYMENT_AUTHORIZED',
  PAYMENT_REJECTED = 'PAYMENT_REJECTED',
  PAYMENT_SENT = 'PAYMENT_SENT',
  PAYMENT_SETTLED = 'PAYMENT_SETTLED',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  PAYMENT_REVERSED = 'PAYMENT_REVERSED',
}

/**
 * How far an approved bill has been paid, worked out from its payable. Not a
 * workflow state: the bill stays Approved, so a part-paid bill does not hold
 * up the next one.
 */
export enum BillPaymentState {
  NOTHING_PAYABLE = 'NOTHING_PAYABLE',
  UNPAID = 'UNPAID',
  PART_PAID = 'PART_PAID',
  PAID = 'PAID',
}

/** Where a project stands on billing, for the home page. */
export enum ProjectBillingState {
  NO_CONTRACTS = 'NO_CONTRACTS',
  NOT_STARTED = 'NOT_STARTED',
  IN_PROGRESS = 'IN_PROGRESS',
  PAYMENT_DUE = 'PAYMENT_DUE',
  SETTLED = 'SETTLED',
}

/** Where one attempt to pay a bill stands. */
export enum BillPaymentStatus {
  REQUESTED = 'REQUESTED',
  AUTHORIZED = 'AUTHORIZED',
  PROCESSING = 'PROCESSING',
  SETTLED = 'SETTLED',
  FAILED = 'FAILED',
  REJECTED = 'REJECTED',
  REVERSED = 'REVERSED',
}

/** What carries a bill payment. `MANUAL`: a person pays from the bank and records the reference. `FAKE`: a test, no money moves. */
export enum BillPaymentProvider {
  MANUAL = 'MANUAL',
  FAKE = 'FAKE',
  RAZORPAY = 'RAZORPAY',
}

/** The capacity a payment's authorization was given in. */
export enum BillPaymentAuthority {
  /** The employee the project names as its payment authorizer. */
  PROJECT_AUTHORIZER = 'PROJECT_AUTHORIZER',
}

/** Why the reader cannot authorize a requested payment, shown in place of the button. */
export enum BillPaymentAuthorizeBlock {
  /** The project has no payment authorizer, or the one named is no longer active. */
  NO_AUTHORIZER = 'NO_AUTHORIZER',
  /** Someone else is the project's payment authorizer. */
  NOT_THE_AUTHORIZER = 'NOT_THE_AUTHORIZER',
  /** The reader is the authorizer and raised it, so someone else has to sign. */
  OWN_REQUEST = 'OWN_REQUEST',
  /** The project's only authorizer raised it; it waits until another is named. */
  RAISED_BY_THE_AUTHORIZER = 'RAISED_BY_THE_AUTHORIZER',
}

/** The document types a bill's supporting documents are filed under. */
export const BILL_DOCUMENT_TYPES = ['photo', 'test-report', 'delivery-challan', 'measurement', 'other'] as const;
export type BillDocumentType = (typeof BILL_DOCUMENT_TYPES)[number];

/** Whether a bill's claim can still be edited. */
export function isBillEditable(status: BillStatus): boolean {
  return status === BillStatus.DRAFT || status === BillStatus.RETURNED;
}

/** Whether a bill is still open (not approved or cancelled). */
export function isBillOpen(status: BillStatus): boolean {
  return status !== BillStatus.APPROVED && status !== BillStatus.CANCELLED;
}

// ---------------------------------------------------------------- shapes

/** Organization-wide billing figures for the home page cards. */
export interface BillingOverview {
  openBills: number;
  drafts: number;
  awaitingVerification: number;
  awaitingCertification: number;
  awaitingApproval: number;
  returned: number;
  approvedBills: number;
  /** Gross certified on certified and approved bills. */
  certifiedToDate: number;
  /** Net payable of approved bills. */
  netApprovedToDate: number;
  /** Projects with at least one bill other than a cancelled one. */
  projectsInBilling: number;
  /** Bills waiting on someone: submitted, verified, certified or returned. */
  pendingActions: number;
  /** Paid against approved bills' payables. */
  paidToDate: number;
  /** Still due on approved bills' payables. */
  amountDue: number;
  /** Payments raised and not yet ended. */
  paymentsInFlight: number;
}

/** One project on the billing home page, with its contracts and bills added up. */
export interface ProjectBillingSummary {
  projectId: number;
  projectName: string;
  city?: string;
  state?: string;
  projectStatus?: string;
  /** The project's inspected progress, as a percent. */
  progress?: number;
  contractCount: number;
  contractValue: number;
  billCount: number;
  openBills: number;
  /** Submitted, verified or certified bills waiting for the next signature. */
  awaitingSignature: number;
  certifiedToDate: number;
  netApprovedToDate: number;
  paidToDate: number;
  amountDue: number;
  /** certifiedToDate as a percent of the contract value. */
  billedPercent?: number;
  billingState: ProjectBillingState;
  lastActivityAt?: string;
}

/** One recent event on a bill, with the bill and project it belongs to. */
export interface BillActivity {
  id: string;
  billId: string;
  billNumber: string;
  billingModel: BillingModel;
  subContractId: number;
  contractName?: string;
  projectId: number;
  projectName?: string;
  type: BillEventType;
  note?: string;
  actorName?: string;
  createdAt?: string;
}

/** One attempt to pay a bill. */
export interface BillPayment {
  id: string;
  billId: string;
  amount: number;
  /** What went onto the payable when it settled. Less than the amount when finance has a difference to reconcile. */
  appliedAmount?: number;
  status: BillPaymentStatus;
  provider: BillPaymentProvider;
  /** True for the test provider: no money moved. */
  test: boolean;
  bankReference?: string;
  paidOn?: string;
  beneficiaryName?: string;
  beneficiaryIfsc?: string;
  /** The last four digits of the account. */
  beneficiaryAccountLast4?: string;
  note?: string;
  /** Why it failed or was rejected. */
  failureReason?: string;
  /** Why the last attempt to reach the provider got no answer. Sync tries again safely. */
  lastError?: string;
  requestedByName?: string;
  requestedAt?: string;
  authorizedByName?: string;
  authorizedAt?: string;
  /**
   * True only on a payment from before the requester was barred from
   * authorizing it, when a system admin raised and authorized it.
   */
  selfAuthorized: boolean;
  /** The capacity it was authorized in; absent until then, and on older payments. */
  authorizedAs?: BillPaymentAuthority;
  settledAt?: string;
  /** Whether the reader may authorize this payment now. */
  readerMayAuthorize: boolean;
  /** On a requested payment the reader may not authorize, why not. */
  authorizeBlock?: BillPaymentAuthorizeBlock;
}

/** A bill's payments and what is left to pay, as the payable has it. */
export interface BillPayments {
  billId: string;
  billNumber: string;
  /** What would carry a new payment. */
  provider: BillPaymentProvider;
  payableId?: number;
  amountRecorded?: number;
  amountPaid?: number;
  amountDue?: number;
  paymentState?: BillPaymentState;
  /** True while a payment on this bill has not ended. A bill has one at a time. */
  inFlight: boolean;
  /** Whether the contract has the account number and IFSC a provider needs. */
  beneficiaryReady: boolean;
  projectId?: number;
  /** The employee the project names as its payment authorizer; absent when it names none. */
  authorizerEmployeeId?: number;
  authorizerName?: string;
  /** False when the employee named is no longer active, which leaves the project without one. */
  authorizerActive: boolean;
  /**
   * Whether the reader is the project's payment authorizer: they authorize,
   * reject, record and check payments, though never one they raised.
   */
  readerIsAuthorizer: boolean;
  /** Newest first. */
  payments: BillPayment[];
}

/** One change to a project's payment authorizer. An absent employee on either side means none. */
export interface PaymentAuthorizerChange {
  id: string;
  previousEmployeeId?: number;
  previousEmployeeName?: string;
  employeeId?: number;
  employeeName?: string;
  changedByName?: string;
  changedAt?: string;
}

/** Who authorizes payments on a project's bills, and the changes to that. */
export interface ProjectPaymentAuthorizer {
  projectId: number;
  projectName?: string;
  /** Absent when the project names none; its payments then wait. */
  employeeId?: number;
  employeeName?: string;
  /** False when the employee named is no longer active. */
  active: boolean;
  setByName?: string;
  setAt?: string;
  /** Whether the reader is this project's payment authorizer. */
  readerIsAuthorizer: boolean;
  /** Whether the reader may name or change it: a system admin or a project manager. */
  readerMayChange: boolean;
  /** Newest first, the latest 20. */
  changes: PaymentAuthorizerChange[];
}

/** Whether a payment attempt still holds the bill's one payment slot. */
export function isBillPaymentInFlight(status: BillPaymentStatus): boolean {
  return status === BillPaymentStatus.REQUESTED || status === BillPaymentStatus.AUTHORIZED || status === BillPaymentStatus.PROCESSING;
}

/** A bill as a row in a list. */
export interface BillSummary {
  id: string;
  subContractId: number;
  contractName: string;
  contractorName: string;
  projectId: number;
  projectName?: string;
  billNumber: string;
  billingModel: BillingModel;
  status: BillStatus;
  periodFrom?: string;
  periodTo?: string;
  contractMilestoneId?: number;
  milestoneName?: string;
  grossClaimed: number;
  /** Present once certified. */
  grossCertified?: number;
  /** Present once certified. */
  netPayable?: number;
  submittedAt?: string;
  approvedAt?: string;
  createdAt?: string;
  /** Paid against the payable, once approved. */
  amountPaid?: number;
  /** Still due on the payable, once approved. */
  amountDue?: number;
  /** How far it has been paid, once approved. */
  paymentState?: BillPaymentState;
}

/** One contract on the billing home page. */
export interface ContractBillingSummary {
  subContractId: number;
  contractRef?: string;
  contractName: string;
  contractorName: string;
  projectId?: number;
  projectName?: string;
  contractValue?: number;
  contractStatus?: string;
  /** Absent until the first bill is opened. */
  billingModel?: BillingModel;
  billCount: number;
  approvedBillCount: number;
  certifiedToDate: number;
  netApprovedToDate: number;
  /** certifiedToDate as a percent of the contract value. */
  billedPercent?: number;
  openBill?: BillSummary;
  lastApprovedAt?: string;
  /** Paid against approved bills' payables. */
  paidToDate: number;
  /** Still due on approved bills' payables. */
  amountDue: number;
}

/** One line of a contract's bill of quantities. */
export interface BoqItem {
  id: string;
  subContractId: number;
  itemCode: string;
  description: string;
  unit: string;
  contractQuantity: number;
  rate: number;
  amount: number;
  wbsElementId?: number;
  wbsCode?: string;
  sortOrder: number;
  /** Accepted on certified and approved bills so far. */
  certifiedQuantity: number;
  /** A bill uses it, so it cannot be deleted. */
  inUse: boolean;
}

/** A commercial adjustment a contract applies to each certified bill. */
export interface DeductionRule {
  id: string;
  subContractId: number;
  kind: DeductionKind;
  label: string;
  effect: AdjustmentEffect;
  basis: DeductionBasis;
  rate?: number;
  fixedAmount?: number;
  capAmount?: number;
  enabled: boolean;
  sortOrder: number;
  /** Taken (or added) on certified and approved bills so far. */
  appliedToDate: number;
}

/** One thing a contract milestone needs before it can be certified. */
export interface MilestoneRequirement {
  id: string;
  subContractId: number;
  contractMilestoneId: number;
  title: string;
  type: RequirementType;
  description?: string;
  mandatory: boolean;
  dueDate?: string;
  status: RequirementStatus;
  remarks?: string;
  sortOrder: number;
}

/** A contract milestone as billing sees it. */
export interface BillingMilestone {
  id: number;
  name: string;
  description?: string;
  targetDate?: string;
  completionDate?: string;
  status?: string;
  paymentPercentage?: number;
  /** The milestone amount, or its payment percentage of the contract value. */
  value?: number;
  /** Percent certified on certified and approved bills. */
  certifiedPercent: number;
  requirements: MilestoneRequirement[];
}

/** Everything billing holds for one contract. */
export interface ContractBillingDetail {
  summary: ContractBillingSummary;
  retentionPercentage?: number;
  mobilizationAdvance?: number;
  boqItems: BoqItem[];
  boqTotal: number;
  deductionRules: DeductionRule[];
  milestones: BillingMilestone[];
  bills: BillSummary[];
}

/** One BOQ item on an RA bill, with the running account worked out. */
export interface BillLine {
  id: string;
  boqItemId: string;
  itemCode: string;
  description: string;
  unit: string;
  contractQuantity: number;
  rate: number;
  previousQuantity: number;
  claimedQuantity: number;
  measuredQuantity?: number;
  acceptedQuantity?: number;
  cumulativeQuantity: number;
  balanceQuantity: number;
  percentComplete: number;
  thisAmount: number;
  cumulativeAmount: number;
  status: BillLineStatus;
  /** From the inspected progress of the item's schedule activity. */
  suggestedQuantity?: number;
  remarks?: string;
}

/** One commercial adjustment on a bill. */
export interface BillAdjustment {
  /** Absent on a preview line. */
  id?: string;
  ruleId?: string;
  kind: DeductionKind;
  label: string;
  effect: AdjustmentEffect;
  basis: DeductionBasis;
  rate?: number;
  amount: number;
  source: AdjustmentSource;
  /** A rule line worked out on read, before certification freezes it. */
  preview: boolean;
}

/** A running account or milestone bill. */
export interface Bill {
  id: string;
  projectId: number;
  projectName?: string;
  subContractId: number;
  contractRef?: string;
  contractName: string;
  contractorName: string;
  contractValue?: number;
  billingModel: BillingModel;
  billNumber: string;
  status: BillStatus;
  periodFrom?: string;
  periodTo?: string;
  contractMilestoneId?: number;
  milestoneName?: string;
  milestoneTargetDate?: string;
  milestoneValue?: number;
  milestoneCertifiedBeforePercent?: number;
  claimedPercent?: number;
  certifiedPercent?: number;
  contractorReference?: string;
  location?: string;
  measurementDate?: string;
  measuredBy?: string;
  clientRepresentative?: string;
  remarks?: string;
  returnReason?: string;
  lines: BillLine[];
  requirements: MilestoneRequirement[];
  adjustments: BillAdjustment[];
  grossClaimed: number;
  /** Accepted where measured, claimed otherwise; as certified once certified. */
  grossAmount: number;
  additionsTotal: number;
  deductionsTotal: number;
  netPayable: number;
  previousCertified: number;
  cumulativeCertified: number;
  /** True once certified and the figures are frozen. */
  amountsFinal: boolean;
  preparedByName?: string;
  submittedByName?: string;
  submittedAt?: string;
  verifiedByName?: string;
  verifiedAt?: string;
  certifiedByName?: string;
  certifiedAt?: string;
  approvedByName?: string;
  approvedAt?: string;
  selfApproved: boolean;
  payableId?: number;
  createdAt?: string;
  updatedAt?: string;
  /** Paid against the payable, once approved. */
  amountPaid?: number;
  /** Still due on the payable, once approved. */
  amountDue?: number;
  /** How far it has been paid, once approved. */
  paymentState?: BillPaymentState;
}

/** One entry on a bill's timeline. */
export interface BillEvent {
  id: string;
  type: BillEventType;
  fromStatus?: BillStatus;
  toStatus?: BillStatus;
  note?: string;
  actorName?: string;
  createdAt?: string;
}

/** A Spring-style page. */
export interface BillingPage<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  /** Whether a page follows this one, from `totalPages`. Optional so a page built by hand still fits. */
  hasMore?: boolean;
}

// ---------------------------------------------------------------- requests

export interface BoqItemRequest {
  itemCode: string;
  description: string;
  unit: string;
  contractQuantity: number;
  rate: number;
  wbsElementId?: number;
  sortOrder?: number;
}

export interface DeductionRuleRequest {
  kind: DeductionKind;
  label: string;
  /** Defaults by kind. */
  effect?: AdjustmentEffect;
  basis: DeductionBasis;
  /** For a PERCENT rule. */
  rate?: number;
  /** For a FIXED rule. */
  fixedAmount?: number;
  capAmount?: number;
  enabled?: boolean;
  sortOrder?: number;
}

export interface MilestoneRequirementRequest {
  title: string;
  type: RequirementType;
  description?: string;
  mandatory?: boolean;
  dueDate?: string;
  status?: RequirementStatus;
  remarks?: string;
  sortOrder?: number;
}

/** Body of `POST /contract-billing/web/bills`. */
export interface CreateBillRequest {
  subContractId: number;
  billingModel: BillingModel;
  /** RA only. */
  periodFrom?: string;
  /** RA only. */
  periodTo?: string;
  /** Milestone only. */
  contractMilestoneId?: number;
  /** Milestone only. */
  claimedPercent?: number;
  contractorReference?: string;
  location?: string;
  remarks?: string;
  /** RA only: start each line's claimed quantity from the inspected progress of its linked activity, instead of zero. */
  draftFromInspections?: boolean;
}

export interface ClaimLineRequest {
  lineId: string;
  claimedQuantity: number;
  remarks?: string;
}

/** Body of `PUT /contract-billing/web/bills/{id}`: replaces the claim. */
export interface UpdateBillRequest {
  periodFrom?: string;
  periodTo?: string;
  claimedPercent?: number;
  contractorReference?: string;
  location?: string;
  remarks?: string;
  /** Lines to change; a line not named keeps its claim. */
  lines?: ClaimLineRequest[];
}

export interface MeasurementLineRequest {
  lineId: string;
  measuredQuantity?: number;
  acceptedQuantity?: number;
  remarks?: string;
}

/** Body of `PUT /contract-billing/web/bills/{id}/measurement`. */
export interface MeasurementRequest {
  measurementDate?: string;
  measuredBy?: string;
  clientRepresentative?: string;
  /** Milestone only. */
  certifiedPercent?: number;
  /** RA only. */
  lines?: MeasurementLineRequest[];
}

export interface ManualAdjustmentRequest {
  kind: DeductionKind;
  label: string;
  /** Defaults by kind. */
  effect?: AdjustmentEffect;
  amount: number;
}

/** Query parameters of `GET /contract-billing/web/bills`. */
export interface BillListParams {
  projectId?: number;
  subContractId?: number;
  status?: BillStatus;
  billingModel?: BillingModel;
  pageNo?: number;
  pageSize?: number;
}

/** Query parameters of `GET /contract-billing/web/projects`. */
export interface ProjectBillingListParams {
  /** Part of the project name. */
  search?: string;
  pageNo?: number;
  pageSize?: number;
}

/** Body of `POST /contract-billing/web/bills/{id}/payments`. */
export interface RaiseBillPaymentRequest {
  /** Rupees, up to the amount due. Less than that is a part payment. */
  amount: number;
  note?: string;
}

/** Body of `PUT /contract-billing/web/projects/{id}/payment-authorizer`. */
export interface SetPaymentAuthorizerRequest {
  /** An active employee of the organization with a sign-in account. */
  employeeId: number;
}

/** Body of `POST /contract-billing/web/bill-payments/{id}/record`. */
export interface RecordBillPaymentRequest {
  /** The bank's reference for the transfer. */
  bankReference: string;
  /** `YYYY-MM-DD`; not in the future. */
  paidOn: string;
}

/** Query parameters of `GET /contract-billing/web/contracts`. */
export interface ContractBillingListParams {
  projectId?: number;
  pageNo?: number;
  pageSize?: number;
}

// ---------------------------------------------------------------- parsers

const id = z.union([z.string(), z.number()]);
const numeric = z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]);

function oneOf<E extends Record<string, string>>(values: E, fallback: E[keyof E]) {
  return (raw: string | null | undefined): E[keyof E] =>
    Object.values(values).includes(raw as E[keyof E]) ? (raw as E[keyof E]) : fallback;
}

function optionalOneOf<E extends Record<string, string>>(values: E) {
  return (raw: string | null | undefined): E[keyof E] | undefined =>
    raw && Object.values(values).includes(raw as E[keyof E]) ? (raw as E[keyof E]) : undefined;
}

const parseModel = oneOf(BillingModel, BillingModel.RUNNING_ACCOUNT);
const parseOptionalModel = optionalOneOf(BillingModel);
// An unknown status reads as DRAFT: the client then offers no action that
// needs a later stage, and the server still refuses anything out of turn.
const parseStatus = oneOf(BillStatus, BillStatus.DRAFT);
const parseOptionalStatus = optionalOneOf(BillStatus);
const parseKind = oneOf(DeductionKind, DeductionKind.OTHER);
const parseEffect = oneOf(AdjustmentEffect, AdjustmentEffect.DEDUCT);
const parseBasis = oneOf(DeductionBasis, DeductionBasis.FIXED);
const parseSource = oneOf(AdjustmentSource, AdjustmentSource.MANUAL);
const parseRequirementType = oneOf(RequirementType, RequirementType.SCOPE);
const parseRequirementStatus = oneOf(RequirementStatus, RequirementStatus.PENDING);
const parseLineStatus = oneOf(BillLineStatus, BillLineStatus.UNDER_REVIEW);
const parseEventType = oneOf(BillEventType, BillEventType.NOTE);
const parseOptionalPaymentState = optionalOneOf(BillPaymentState);
// An unknown billing state reads as in progress, which claims nothing about money.
const parseProjectState = oneOf(ProjectBillingState, ProjectBillingState.IN_PROGRESS);
// An unknown payment status reads as processing: the client offers no action that
// would start another payment, and the server refuses anything out of turn.
const parsePaymentStatus = oneOf(BillPaymentStatus, BillPaymentStatus.PROCESSING);
const parsePaymentProvider = oneOf(BillPaymentProvider, BillPaymentProvider.MANUAL);
const parseOptionalAuthority = optionalOneOf(BillPaymentAuthority);
const parseOptionalAuthorizeBlock = optionalOneOf(BillPaymentAuthorizeBlock);

const OverviewSchema = z.object({
  openBills: nullableNumber,
  drafts: nullableNumber,
  awaitingVerification: nullableNumber,
  awaitingCertification: nullableNumber,
  awaitingApproval: nullableNumber,
  returned: nullableNumber,
  approvedBills: nullableNumber,
  certifiedToDate: requiredMoney,
  netApprovedToDate: requiredMoney,
  projectsInBilling: nullableNumber,
  pendingActions: nullableNumber,
  paidToDate: requiredMoney,
  amountDue: requiredMoney,
  paymentsInFlight: nullableNumber,
});

/** Parses the home page figures. */
export function parseBillingOverview(json: unknown): BillingOverview {
  const raw = OverviewSchema.parse(json);
  return {
    openBills: raw.openBills ?? 0,
    drafts: raw.drafts ?? 0,
    awaitingVerification: raw.awaitingVerification ?? 0,
    awaitingCertification: raw.awaitingCertification ?? 0,
    awaitingApproval: raw.awaitingApproval ?? 0,
    returned: raw.returned ?? 0,
    approvedBills: raw.approvedBills ?? 0,
    certifiedToDate: raw.certifiedToDate,
    netApprovedToDate: raw.netApprovedToDate,
    projectsInBilling: raw.projectsInBilling ?? 0,
    pendingActions: raw.pendingActions ?? 0,
    paidToDate: raw.paidToDate,
    amountDue: raw.amountDue,
    paymentsInFlight: raw.paymentsInFlight ?? 0,
  };
}

const ProjectSummarySchema = z.object({
  projectId: numeric,
  projectName: nullableString,
  city: nullableString,
  state: nullableString,
  projectStatus: nullableString,
  progress: money,
  contractCount: nullableNumber,
  contractValue: requiredMoney,
  billCount: nullableNumber,
  openBills: nullableNumber,
  awaitingSignature: nullableNumber,
  certifiedToDate: requiredMoney,
  netApprovedToDate: requiredMoney,
  paidToDate: requiredMoney,
  amountDue: requiredMoney,
  billedPercent: money,
  billingState: nullableString,
  lastActivityAt: backendDate,
});

/** Parses one project's billing summary. `projectId` is required. */
export function parseProjectBillingSummary(json: unknown): ProjectBillingSummary {
  const raw = ProjectSummarySchema.parse(json);
  return {
    projectId: raw.projectId,
    projectName: raw.projectName ?? '',
    city: raw.city ?? undefined,
    state: raw.state ?? undefined,
    projectStatus: raw.projectStatus ?? undefined,
    progress: raw.progress ?? undefined,
    contractCount: raw.contractCount ?? 0,
    contractValue: raw.contractValue,
    billCount: raw.billCount ?? 0,
    openBills: raw.openBills ?? 0,
    awaitingSignature: raw.awaitingSignature ?? 0,
    certifiedToDate: raw.certifiedToDate,
    netApprovedToDate: raw.netApprovedToDate,
    paidToDate: raw.paidToDate,
    amountDue: raw.amountDue,
    billedPercent: raw.billedPercent ?? undefined,
    billingState: parseProjectState(raw.billingState),
    lastActivityAt: raw.lastActivityAt ?? undefined,
  };
}

const ActivitySchema = z.object({
  id,
  billId: id,
  billNumber: nullableString,
  billingModel: nullableString,
  subContractId: numeric.nullish(),
  contractName: nullableString,
  projectId: numeric.nullish(),
  projectName: nullableString,
  type: nullableString,
  note: nullableString,
  actorName: nullableString,
  createdAt: backendDate,
});

/** Parses a recent bill event. `id` and `billId` are required. */
export function parseBillActivity(json: unknown): BillActivity {
  const raw = ActivitySchema.parse(json);
  return {
    id: String(raw.id),
    billId: String(raw.billId),
    billNumber: raw.billNumber ?? '',
    billingModel: parseModel(raw.billingModel),
    subContractId: raw.subContractId ?? 0,
    contractName: raw.contractName ?? undefined,
    projectId: raw.projectId ?? 0,
    projectName: raw.projectName ?? undefined,
    type: parseEventType(raw.type),
    note: raw.note ?? undefined,
    actorName: raw.actorName ?? undefined,
    createdAt: raw.createdAt ?? undefined,
  };
}

const PaymentSchema = z.object({
  id,
  billId: id,
  amount: requiredMoney,
  appliedAmount: money,
  status: nullableString,
  provider: nullableString,
  test: nullableBoolean,
  bankReference: nullableString,
  paidOn: backendDate,
  beneficiaryName: nullableString,
  beneficiaryIfsc: nullableString,
  beneficiaryAccountLast4: nullableString,
  note: nullableString,
  failureReason: nullableString,
  lastError: nullableString,
  requestedByName: nullableString,
  requestedAt: backendDate,
  authorizedByName: nullableString,
  authorizedAt: backendDate,
  selfAuthorized: nullableBoolean,
  authorizedAs: nullableString,
  settledAt: backendDate,
  readerMayAuthorize: nullableBoolean,
  authorizeBlock: nullableString,
});

function parseBillPayment(json: unknown): BillPayment {
  const raw = PaymentSchema.parse(json);
  return {
    id: String(raw.id),
    billId: String(raw.billId),
    amount: raw.amount,
    appliedAmount: raw.appliedAmount ?? undefined,
    status: parsePaymentStatus(raw.status),
    provider: parsePaymentProvider(raw.provider),
    test: raw.test ?? false,
    bankReference: raw.bankReference ?? undefined,
    paidOn: raw.paidOn ?? undefined,
    beneficiaryName: raw.beneficiaryName ?? undefined,
    beneficiaryIfsc: raw.beneficiaryIfsc ?? undefined,
    beneficiaryAccountLast4: raw.beneficiaryAccountLast4 ?? undefined,
    note: raw.note ?? undefined,
    failureReason: raw.failureReason ?? undefined,
    lastError: raw.lastError ?? undefined,
    requestedByName: raw.requestedByName ?? undefined,
    requestedAt: raw.requestedAt ?? undefined,
    authorizedByName: raw.authorizedByName ?? undefined,
    authorizedAt: raw.authorizedAt ?? undefined,
    selfAuthorized: raw.selfAuthorized ?? false,
    authorizedAs: parseOptionalAuthority(raw.authorizedAs),
    settledAt: raw.settledAt ?? undefined,
    // Absent reads as no: the page then offers no signature the server would refuse.
    readerMayAuthorize: raw.readerMayAuthorize ?? false,
    authorizeBlock: parseOptionalAuthorizeBlock(raw.authorizeBlock),
  };
}

const PaymentsSchema = z.object({
  billId: id,
  billNumber: nullableString,
  provider: nullableString,
  payableId: numeric.nullish(),
  amountRecorded: money,
  amountPaid: money,
  amountDue: money,
  paymentState: nullableString,
  inFlight: nullableBoolean,
  beneficiaryReady: nullableBoolean,
  projectId: numeric.nullish(),
  authorizerEmployeeId: numeric.nullish(),
  authorizerName: nullableString,
  authorizerActive: nullableBoolean,
  readerIsAuthorizer: nullableBoolean,
  payments: z.array(z.unknown()).nullish(),
});

/** Parses a bill's payments and what is left to pay. `billId` is required. */
export function parseBillPayments(json: unknown): BillPayments {
  const raw = PaymentsSchema.parse(json);
  return {
    billId: String(raw.billId),
    billNumber: raw.billNumber ?? '',
    provider: parsePaymentProvider(raw.provider),
    payableId: raw.payableId ?? undefined,
    amountRecorded: raw.amountRecorded ?? undefined,
    amountPaid: raw.amountPaid ?? undefined,
    amountDue: raw.amountDue ?? undefined,
    paymentState: parseOptionalPaymentState(raw.paymentState),
    inFlight: raw.inFlight ?? false,
    beneficiaryReady: raw.beneficiaryReady ?? false,
    projectId: raw.projectId ?? undefined,
    authorizerEmployeeId: raw.authorizerEmployeeId ?? undefined,
    authorizerName: raw.authorizerName ?? undefined,
    authorizerActive: raw.authorizerActive ?? false,
    readerIsAuthorizer: raw.readerIsAuthorizer ?? false,
    payments: (raw.payments ?? []).map(parseBillPayment),
  };
}

const AuthorizerChangeSchema = z.object({
  id,
  previousEmployeeId: numeric.nullish(),
  previousEmployeeName: nullableString,
  employeeId: numeric.nullish(),
  employeeName: nullableString,
  changedByName: nullableString,
  changedAt: backendDate,
});

const ProjectAuthorizerSchema = z.object({
  projectId: numeric,
  projectName: nullableString,
  employeeId: numeric.nullish(),
  employeeName: nullableString,
  active: nullableBoolean,
  setByName: nullableString,
  setAt: backendDate,
  readerIsAuthorizer: nullableBoolean,
  readerMayChange: nullableBoolean,
  changes: z.array(z.unknown()).nullish(),
});

/** Parses who authorizes payments on a project's bills. `projectId` is required. */
export function parseProjectPaymentAuthorizer(json: unknown): ProjectPaymentAuthorizer {
  const raw = ProjectAuthorizerSchema.parse(json);
  return {
    projectId: raw.projectId,
    projectName: raw.projectName ?? undefined,
    employeeId: raw.employeeId ?? undefined,
    employeeName: raw.employeeName ?? undefined,
    active: raw.active ?? false,
    setByName: raw.setByName ?? undefined,
    setAt: raw.setAt ?? undefined,
    readerIsAuthorizer: raw.readerIsAuthorizer ?? false,
    readerMayChange: raw.readerMayChange ?? false,
    changes: (raw.changes ?? []).map((change) => {
      const c = AuthorizerChangeSchema.parse(change);
      return {
        id: String(c.id),
        previousEmployeeId: c.previousEmployeeId ?? undefined,
        previousEmployeeName: c.previousEmployeeName ?? undefined,
        employeeId: c.employeeId ?? undefined,
        employeeName: c.employeeName ?? undefined,
        changedByName: c.changedByName ?? undefined,
        changedAt: c.changedAt ?? undefined,
      };
    }),
  };
}

const BillSummarySchema = z.object({
  id,
  subContractId: numeric.nullish(),
  contractName: nullableString,
  contractorName: nullableString,
  projectId: numeric.nullish(),
  projectName: nullableString,
  billNumber: nullableString,
  billingModel: nullableString,
  status: nullableString,
  periodFrom: backendDate,
  periodTo: backendDate,
  contractMilestoneId: numeric.nullish(),
  milestoneName: nullableString,
  grossClaimed: requiredMoney,
  grossCertified: money,
  netPayable: money,
  submittedAt: backendDate,
  approvedAt: backendDate,
  createdAt: backendDate,
  amountPaid: money,
  amountDue: money,
  paymentState: nullableString,
});

/** Parses a bill list row. Only `id` is required. */
export function parseBillSummary(json: unknown): BillSummary {
  const raw = BillSummarySchema.parse(json);
  return {
    id: String(raw.id),
    subContractId: raw.subContractId ?? 0,
    contractName: raw.contractName ?? '',
    contractorName: raw.contractorName ?? '',
    projectId: raw.projectId ?? 0,
    projectName: raw.projectName ?? undefined,
    billNumber: raw.billNumber ?? '',
    billingModel: parseModel(raw.billingModel),
    status: parseStatus(raw.status),
    periodFrom: raw.periodFrom ?? undefined,
    periodTo: raw.periodTo ?? undefined,
    contractMilestoneId: raw.contractMilestoneId ?? undefined,
    milestoneName: raw.milestoneName ?? undefined,
    grossClaimed: raw.grossClaimed,
    grossCertified: raw.grossCertified ?? undefined,
    netPayable: raw.netPayable ?? undefined,
    submittedAt: raw.submittedAt ?? undefined,
    approvedAt: raw.approvedAt ?? undefined,
    createdAt: raw.createdAt ?? undefined,
    amountPaid: raw.amountPaid ?? undefined,
    amountDue: raw.amountDue ?? undefined,
    paymentState: parseOptionalPaymentState(raw.paymentState),
  };
}

const ContractSummarySchema = z.object({
  subContractId: numeric,
  contractRef: nullableString,
  contractName: nullableString,
  contractorName: nullableString,
  projectId: numeric.nullish(),
  projectName: nullableString,
  contractValue: money,
  contractStatus: nullableString,
  billingModel: nullableString,
  billCount: nullableNumber,
  approvedBillCount: nullableNumber,
  certifiedToDate: requiredMoney,
  netApprovedToDate: requiredMoney,
  billedPercent: money,
  openBill: z.unknown().nullish(),
  lastApprovedAt: backendDate,
  paidToDate: requiredMoney,
  amountDue: requiredMoney,
});

/** Parses one contract's billing summary. `subContractId` is required. */
export function parseContractBillingSummary(json: unknown): ContractBillingSummary {
  const raw = ContractSummarySchema.parse(json);
  return {
    subContractId: raw.subContractId,
    contractRef: raw.contractRef ?? undefined,
    contractName: raw.contractName ?? '',
    contractorName: raw.contractorName ?? '',
    projectId: raw.projectId ?? undefined,
    projectName: raw.projectName ?? undefined,
    contractValue: raw.contractValue ?? undefined,
    contractStatus: raw.contractStatus ?? undefined,
    billingModel: parseOptionalModel(raw.billingModel),
    billCount: raw.billCount ?? 0,
    approvedBillCount: raw.approvedBillCount ?? 0,
    certifiedToDate: raw.certifiedToDate,
    netApprovedToDate: raw.netApprovedToDate,
    billedPercent: raw.billedPercent ?? undefined,
    openBill: raw.openBill ? parseBillSummary(raw.openBill) : undefined,
    lastApprovedAt: raw.lastApprovedAt ?? undefined,
    paidToDate: raw.paidToDate,
    amountDue: raw.amountDue,
  };
}

const BoqItemSchema = z.object({
  id,
  subContractId: numeric.nullish(),
  itemCode: nullableString,
  description: nullableString,
  unit: nullableString,
  contractQuantity: money,
  rate: requiredMoney,
  amount: requiredMoney,
  wbsElementId: numeric.nullish(),
  wbsCode: nullableString,
  sortOrder: nullableNumber,
  certifiedQuantity: money,
  inUse: nullableBoolean,
});

/** Parses a BOQ item. Only `id` is required. */
export function parseBoqItem(json: unknown): BoqItem {
  const raw = BoqItemSchema.parse(json);
  return {
    id: String(raw.id),
    subContractId: raw.subContractId ?? 0,
    itemCode: raw.itemCode ?? '',
    description: raw.description ?? '',
    unit: raw.unit ?? '',
    contractQuantity: raw.contractQuantity ?? 0,
    rate: raw.rate,
    amount: raw.amount,
    wbsElementId: raw.wbsElementId ?? undefined,
    wbsCode: raw.wbsCode ?? undefined,
    sortOrder: raw.sortOrder ?? 0,
    certifiedQuantity: raw.certifiedQuantity ?? 0,
    inUse: raw.inUse ?? false,
  };
}

const RuleSchema = z.object({
  id,
  subContractId: numeric.nullish(),
  kind: nullableString,
  label: nullableString,
  effect: nullableString,
  basis: nullableString,
  rate: money,
  fixedAmount: money,
  capAmount: money,
  enabled: nullableBoolean,
  sortOrder: nullableNumber,
  appliedToDate: requiredMoney,
});

/** Parses a deduction rule. Only `id` is required. */
export function parseDeductionRule(json: unknown): DeductionRule {
  const raw = RuleSchema.parse(json);
  return {
    id: String(raw.id),
    subContractId: raw.subContractId ?? 0,
    kind: parseKind(raw.kind),
    label: raw.label ?? '',
    effect: parseEffect(raw.effect),
    basis: parseBasis(raw.basis),
    rate: raw.rate ?? undefined,
    fixedAmount: raw.fixedAmount ?? undefined,
    capAmount: raw.capAmount ?? undefined,
    enabled: raw.enabled ?? true,
    sortOrder: raw.sortOrder ?? 0,
    appliedToDate: raw.appliedToDate,
  };
}

const RequirementSchema = z.object({
  id,
  subContractId: numeric.nullish(),
  contractMilestoneId: numeric.nullish(),
  title: nullableString,
  type: nullableString,
  description: nullableString,
  mandatory: nullableBoolean,
  dueDate: backendDate,
  status: nullableString,
  remarks: nullableString,
  sortOrder: nullableNumber,
});

/** Parses a milestone requirement. Only `id` is required. */
export function parseMilestoneRequirement(json: unknown): MilestoneRequirement {
  const raw = RequirementSchema.parse(json);
  return {
    id: String(raw.id),
    subContractId: raw.subContractId ?? 0,
    contractMilestoneId: raw.contractMilestoneId ?? 0,
    title: raw.title ?? '',
    type: parseRequirementType(raw.type),
    description: raw.description ?? undefined,
    mandatory: raw.mandatory ?? true,
    dueDate: raw.dueDate ?? undefined,
    status: parseRequirementStatus(raw.status),
    remarks: raw.remarks ?? undefined,
    sortOrder: raw.sortOrder ?? 0,
  };
}

const MilestoneSchema = z.object({
  id: numeric,
  name: nullableString,
  description: nullableString,
  targetDate: backendDate,
  completionDate: backendDate,
  status: nullableString,
  paymentPercentage: money,
  value: money,
  certifiedPercent: money,
  requirements: z.array(z.unknown()).nullish(),
});

/** Parses a billing milestone. `id` is required. */
export function parseBillingMilestone(json: unknown): BillingMilestone {
  const raw = MilestoneSchema.parse(json);
  return {
    id: raw.id,
    name: raw.name ?? '',
    description: raw.description ?? undefined,
    targetDate: raw.targetDate ?? undefined,
    completionDate: raw.completionDate ?? undefined,
    status: raw.status ?? undefined,
    paymentPercentage: raw.paymentPercentage ?? undefined,
    value: raw.value ?? undefined,
    certifiedPercent: raw.certifiedPercent ?? 0,
    requirements: (raw.requirements ?? []).map(parseMilestoneRequirement),
  };
}

const DetailSchema = z.object({
  summary: z.unknown(),
  retentionPercentage: money,
  mobilizationAdvance: money,
  boqItems: z.array(z.unknown()).nullish(),
  boqTotal: requiredMoney,
  deductionRules: z.array(z.unknown()).nullish(),
  milestones: z.array(z.unknown()).nullish(),
  bills: z.array(z.unknown()).nullish(),
});

/** Parses one contract's billing. `summary` is required. */
export function parseContractBillingDetail(json: unknown): ContractBillingDetail {
  const raw = DetailSchema.parse(json);
  return {
    summary: parseContractBillingSummary(raw.summary),
    retentionPercentage: raw.retentionPercentage ?? undefined,
    mobilizationAdvance: raw.mobilizationAdvance ?? undefined,
    boqItems: (raw.boqItems ?? []).map(parseBoqItem),
    boqTotal: raw.boqTotal,
    deductionRules: (raw.deductionRules ?? []).map(parseDeductionRule),
    milestones: (raw.milestones ?? []).map(parseBillingMilestone),
    bills: (raw.bills ?? []).map(parseBillSummary),
  };
}

const LineSchema = z.object({
  id,
  boqItemId: id.nullish(),
  itemCode: nullableString,
  description: nullableString,
  unit: nullableString,
  contractQuantity: money,
  rate: requiredMoney,
  previousQuantity: money,
  claimedQuantity: money,
  measuredQuantity: money,
  acceptedQuantity: money,
  cumulativeQuantity: money,
  balanceQuantity: money,
  percentComplete: money,
  thisAmount: requiredMoney,
  cumulativeAmount: requiredMoney,
  status: nullableString,
  suggestedQuantity: money,
  remarks: nullableString,
});

function parseLine(json: unknown): BillLine {
  const raw = LineSchema.parse(json);
  return {
    id: String(raw.id),
    boqItemId: raw.boqItemId == null ? '' : String(raw.boqItemId),
    itemCode: raw.itemCode ?? '',
    description: raw.description ?? '',
    unit: raw.unit ?? '',
    contractQuantity: raw.contractQuantity ?? 0,
    rate: raw.rate,
    previousQuantity: raw.previousQuantity ?? 0,
    claimedQuantity: raw.claimedQuantity ?? 0,
    measuredQuantity: raw.measuredQuantity ?? undefined,
    acceptedQuantity: raw.acceptedQuantity ?? undefined,
    cumulativeQuantity: raw.cumulativeQuantity ?? 0,
    balanceQuantity: raw.balanceQuantity ?? 0,
    percentComplete: raw.percentComplete ?? 0,
    thisAmount: raw.thisAmount,
    cumulativeAmount: raw.cumulativeAmount,
    status: parseLineStatus(raw.status),
    suggestedQuantity: raw.suggestedQuantity ?? undefined,
    remarks: raw.remarks ?? undefined,
  };
}

const AdjustmentSchema = z.object({
  id: id.nullish(),
  ruleId: id.nullish(),
  kind: nullableString,
  label: nullableString,
  effect: nullableString,
  basis: nullableString,
  rate: money,
  amount: requiredMoney,
  source: nullableString,
  preview: nullableBoolean,
});

function parseAdjustment(json: unknown): BillAdjustment {
  const raw = AdjustmentSchema.parse(json);
  return {
    id: raw.id == null ? undefined : String(raw.id),
    ruleId: raw.ruleId == null ? undefined : String(raw.ruleId),
    kind: parseKind(raw.kind),
    label: raw.label ?? '',
    effect: parseEffect(raw.effect),
    basis: parseBasis(raw.basis),
    rate: raw.rate ?? undefined,
    amount: raw.amount,
    source: parseSource(raw.source),
    preview: raw.preview ?? false,
  };
}

const BillSchema = BillSummarySchema.extend({
  contractRef: nullableString,
  contractValue: money,
  milestoneTargetDate: backendDate,
  milestoneValue: money,
  milestoneCertifiedBeforePercent: money,
  claimedPercent: money,
  certifiedPercent: money,
  contractorReference: nullableString,
  location: nullableString,
  measurementDate: backendDate,
  measuredBy: nullableString,
  clientRepresentative: nullableString,
  remarks: nullableString,
  returnReason: nullableString,
  lines: z.array(z.unknown()).nullish(),
  requirements: z.array(z.unknown()).nullish(),
  adjustments: z.array(z.unknown()).nullish(),
  grossAmount: requiredMoney,
  netPayable: requiredMoney,
  additionsTotal: requiredMoney,
  deductionsTotal: requiredMoney,
  previousCertified: requiredMoney,
  cumulativeCertified: requiredMoney,
  amountsFinal: nullableBoolean,
  preparedByName: nullableString,
  submittedByName: nullableString,
  verifiedByName: nullableString,
  verifiedAt: backendDate,
  certifiedByName: nullableString,
  certifiedAt: backendDate,
  approvedByName: nullableString,
  selfApproved: nullableBoolean,
  payableId: numeric.nullish(),
  updatedAt: backendDate,
  amountPaid: money,
  amountDue: money,
  paymentState: nullableString,
});

/** Parses a full bill. Only `id` is required. */
export function parseBill(json: unknown): Bill {
  const raw = BillSchema.parse(json);
  return {
    id: String(raw.id),
    projectId: raw.projectId ?? 0,
    projectName: raw.projectName ?? undefined,
    subContractId: raw.subContractId ?? 0,
    contractRef: raw.contractRef ?? undefined,
    contractName: raw.contractName ?? '',
    contractorName: raw.contractorName ?? '',
    contractValue: raw.contractValue ?? undefined,
    billingModel: parseModel(raw.billingModel),
    billNumber: raw.billNumber ?? '',
    status: parseStatus(raw.status),
    periodFrom: raw.periodFrom ?? undefined,
    periodTo: raw.periodTo ?? undefined,
    contractMilestoneId: raw.contractMilestoneId ?? undefined,
    milestoneName: raw.milestoneName ?? undefined,
    milestoneTargetDate: raw.milestoneTargetDate ?? undefined,
    milestoneValue: raw.milestoneValue ?? undefined,
    milestoneCertifiedBeforePercent: raw.milestoneCertifiedBeforePercent ?? undefined,
    claimedPercent: raw.claimedPercent ?? undefined,
    certifiedPercent: raw.certifiedPercent ?? undefined,
    contractorReference: raw.contractorReference ?? undefined,
    location: raw.location ?? undefined,
    measurementDate: raw.measurementDate ?? undefined,
    measuredBy: raw.measuredBy ?? undefined,
    clientRepresentative: raw.clientRepresentative ?? undefined,
    remarks: raw.remarks ?? undefined,
    returnReason: raw.returnReason ?? undefined,
    lines: (raw.lines ?? []).map(parseLine),
    requirements: (raw.requirements ?? []).map(parseMilestoneRequirement),
    adjustments: (raw.adjustments ?? []).map(parseAdjustment),
    grossClaimed: raw.grossClaimed,
    grossAmount: raw.grossAmount,
    additionsTotal: raw.additionsTotal,
    deductionsTotal: raw.deductionsTotal,
    netPayable: raw.netPayable,
    previousCertified: raw.previousCertified,
    cumulativeCertified: raw.cumulativeCertified,
    amountsFinal: raw.amountsFinal ?? false,
    preparedByName: raw.preparedByName ?? undefined,
    submittedByName: raw.submittedByName ?? undefined,
    submittedAt: raw.submittedAt ?? undefined,
    verifiedByName: raw.verifiedByName ?? undefined,
    verifiedAt: raw.verifiedAt ?? undefined,
    certifiedByName: raw.certifiedByName ?? undefined,
    certifiedAt: raw.certifiedAt ?? undefined,
    approvedByName: raw.approvedByName ?? undefined,
    approvedAt: raw.approvedAt ?? undefined,
    selfApproved: raw.selfApproved ?? false,
    payableId: raw.payableId ?? undefined,
    createdAt: raw.createdAt ?? undefined,
    updatedAt: raw.updatedAt ?? undefined,
    amountPaid: raw.amountPaid ?? undefined,
    amountDue: raw.amountDue ?? undefined,
    paymentState: parseOptionalPaymentState(raw.paymentState),
  };
}

const EventSchema = z.object({
  id,
  type: nullableString,
  fromStatus: nullableString,
  toStatus: nullableString,
  note: nullableString,
  actorName: nullableString,
  createdAt: backendDate,
});

/** Parses a timeline entry. Only `id` is required. */
export function parseBillEvent(json: unknown): BillEvent {
  const raw = EventSchema.parse(json);
  return {
    id: String(raw.id),
    type: parseEventType(raw.type),
    fromStatus: parseOptionalStatus(raw.fromStatus),
    toStatus: parseOptionalStatus(raw.toStatus),
    note: raw.note ?? undefined,
    actorName: raw.actorName ?? undefined,
    createdAt: raw.createdAt ?? undefined,
  };
}

const PageSchema = z.object({
  content: z.array(z.unknown()).nullish(),
  page: nullableNumber,
  number: nullableNumber,
  size: nullableNumber,
  totalElements: nullableNumber,
  totalPages: nullableNumber,
});

/** Parses a Spring-style page with the given row parser. Accepts `page` or `number` for the index. */
export function parseBillingPage<T>(json: unknown, parseRow: (raw: unknown) => T): BillingPage<T> {
  const raw = PageSchema.parse(json);
  const content = (raw.content ?? []).map(parseRow);
  const { number, ...meta } = readPageMeta(raw, content.length);
  return { content, page: number, ...meta };
}
