/**
 * @module types/leave/earned-leave
 *
 * Earned Leave accrual by days worked, and encashment. An organization names
 * one leave policy as its Earned Leave. While accrual by days worked is on,
 * each closed month credits `accrualDays` for every `accrualPerDaysWorked`
 * days worked, and the policy's own monthly accrual stops. Once the Earned
 * Leave balance reaches the encashment threshold, an employee may ask to be
 * paid for some of it; approval takes the days off the balance as one
 * `ENCASHMENT` ledger row. The payment itself happens outside Echno.
 *
 * Holds the settings ({@link EarnedLeaveSettings}), an accrual month
 * ({@link EarnedLeaveAccrual}), an encashment request ({@link LeaveEncashment})
 * and the payloads that write them, with their parsers and serializers.
 */

import { z } from 'zod';
import { parsePositiveInt } from '../../lib/utils/parse-id';
import { parseUTCDate } from '../../lib/utils/date-helpers';
import {
  backendDate,
  nullableBoolean,
  nullableNumber,
  nullableString,
  opaque,
  optionalNumericId,
} from '../../lib/validation/backend-schema';

/** Where an encashment request stands. Only a pending request can be decided or cancelled. */
export enum EncashmentStatus {
  /** Waiting for a decision. */
  PENDING = 'PENDING',
  /** Approved: the days came off the Earned Leave balance. */
  APPROVED = 'APPROVED',
  /** Rejected: the balance was not touched. */
  REJECTED = 'REJECTED',
  /** Withdrawn before a decision. */
  CANCELLED = 'CANCELLED',
}

/**
 * Returns the display label for an encashment status.
 *
 * @param status - The status to format.
 * @returns The label, or the raw value for an unmapped status.
 */
export function getEncashmentStatusLabel(status: EncashmentStatus): string {
  const labels: Record<EncashmentStatus, string> = {
    [EncashmentStatus.PENDING]: 'Pending',
    [EncashmentStatus.APPROVED]: 'Approved',
    [EncashmentStatus.REJECTED]: 'Rejected',
    [EncashmentStatus.CANCELLED]: 'Cancelled',
  };
  return labels[status] ?? String(status);
}

const EarnedLeaveSettingsResponseSchema = z.object({
  leavePolicyId: optionalNumericId,
  leavePolicyName: nullableString,
  accrualEnabled: nullableBoolean,
  accrualDays: nullableNumber,
  accrualPerDaysWorked: nullableNumber,
  accrualFrom: backendDate,
  encashmentEnabled: nullableBoolean,
  encashmentThreshold: nullableNumber,
  encashmentMaxDaysPerRequest: nullableNumber,
});

const EarnedLeaveAccrualResponseSchema = z.object({
  id: z.string(),
  employeeId: opaque,
  leavePolicyId: opaque,
  periodYear: z.number(),
  periodMonth: z.number(),
  daysWorked: nullableNumber,
  accrualDays: nullableNumber,
  accrualPerDaysWorked: nullableNumber,
  daysCredited: nullableNumber,
  createdAt: backendDate,
});

const EarnedLeaveAccrualRunResponseSchema = z.object({
  monthsPosted: nullableNumber,
});

const LeaveEncashmentResponseSchema = z.object({
  id: z.string(),
  employeeId: opaque,
  employeeName: nullableString,
  leavePolicyId: opaque,
  leavePolicyName: nullableString,
  days: nullableNumber,
  balanceAtRequest: nullableNumber,
  status: nullableString,
  note: nullableString,
  requestedById: optionalNumericId,
  requestedAt: backendDate,
  decidedById: optionalNumericId,
  decidedAt: backendDate,
  decisionNote: nullableString,
  leaveTransactionId: optionalNumericId,
});

/**
 * The organization's Earned Leave rules. An organization that never saved
 * its own reads the defaults.
 */
export interface EarnedLeaveSettings {
  /** The leave policy that is the organization's Earned Leave. Unset until one is chosen. */
  leavePolicyId?: number;
  /** Name of that policy. */
  leavePolicyName?: string;
  /** Whether the Earned Leave accrues by days worked. */
  accrualEnabled: boolean;
  /** Days credited for each block of {@link accrualPerDaysWorked} days worked. */
  accrualDays: number;
  /** Days worked that earn {@link accrualDays}. */
  accrualPerDaysWorked: number;
  /**
   * First month accrued by days worked, as `YYYY-MM-DD` (the first of the
   * month). Months before it accrued by the policy's own rule. Set by the
   * server when accrual is turned on; never sent back.
   */
  accrualFrom?: string;
  /** Whether employees can ask to encash Earned Leave. */
  encashmentEnabled: boolean;
  /** Balance an employee must hold before asking for encashment. */
  encashmentThreshold: number;
  /** Most days one request may ask for. Unset: up to the balance the employee can draw on. */
  encashmentMaxDaysPerRequest?: number;
}

/** The Earned Leave rules, saved whole. */
export interface UpdateEarnedLeaveSettingsRequest {
  /** The Earned Leave policy. Required while accrual or encashment is on. */
  leavePolicyId?: number | null;
  /** Whether the Earned Leave accrues by days worked. */
  accrualEnabled: boolean;
  /** Days credited per block, 0.25 to 31. */
  accrualDays: number;
  /** Days worked per block, 1 to 366. */
  accrualPerDaysWorked: number;
  /** Whether employees can ask to encash Earned Leave. */
  encashmentEnabled: boolean;
  /** Balance needed before asking, 0 to 1000. */
  encashmentThreshold: number;
  /** Most days per request in half-day steps; `null` or unset for no cap. */
  encashmentMaxDaysPerRequest?: number | null;
}

/** One month of Earned Leave accrued by days worked. */
export interface EarnedLeaveAccrual {
  /** Id of the accrual entry (a UUID). */
  id: string;
  /** Employee the month belongs to. */
  employeeId: number;
  /** The Earned Leave policy. */
  leavePolicyId: number;
  /** Calendar year of the month. */
  periodYear: number;
  /** Calendar month, 1 to 12. */
  periodMonth: number;
  /** Days worked: a full day for a present day, half for a half day. */
  daysWorked: number;
  /** Rate in force when the month was posted: days credited per block. */
  accrualDays: number;
  /** Rate in force when the month was posted: days worked per block. */
  accrualPerDaysWorked: number;
  /** Days the month credited to the balance. */
  daysCredited: number;
  /** When the month was posted. */
  createdAt?: Date;
}

/** What a manual run of the accrual posted. */
export interface EarnedLeaveAccrualRun {
  /** Employee-months posted. Zero when every closed month was already posted. */
  monthsPosted: number;
}

/** A request to be paid for Earned Leave days. */
export interface LeaveEncashment {
  /** Id of the request (a UUID). */
  id: string;
  /** Employee whose days are encashed. */
  employeeId: number;
  /** Name of that employee. */
  employeeName?: string;
  /** The Earned Leave policy. */
  leavePolicyId: number;
  /** Name of that policy. */
  leavePolicyName?: string;
  /** Days asked for. */
  days: number;
  /** Earned Leave balance available when the request was made. */
  balanceAtRequest: number;
  /** Where the request stands. An unknown value reads as pending. */
  status: EncashmentStatus;
  /** The employee's note. */
  note?: string;
  /** Employee who made the request. */
  requestedById?: number;
  /** When the request was made. */
  requestedAt?: Date;
  /** Employee who approved, rejected or cancelled it. */
  decidedById?: number;
  /** When it was approved, rejected or cancelled. */
  decidedAt?: Date;
  /** The decider's note. */
  decisionNote?: string;
  /** The `ENCASHMENT` ledger row an approval wrote. */
  leaveTransactionId?: number;
}

/** Ask to encash Earned Leave days. */
export interface CreateLeaveEncashmentRequest {
  /** Employee whose days are encashed. */
  employeeId: number;
  /** Days to encash, in half-day steps. */
  days: number;
  /** A note for the approver, up to 500 characters. */
  note?: string;
}

/** A note with an approval, rejection or cancellation. */
export interface LeaveEncashmentDecision {
  /** The note, up to 500 characters. */
  note?: string;
}

function asEncashmentStatus(raw: unknown): EncashmentStatus {
  return Object.values(EncashmentStatus).includes(raw as EncashmentStatus)
    ? (raw as EncashmentStatus)
    : EncashmentStatus.PENDING;
}

function blankToUndefined(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Parses the Earned Leave settings. Absent flags read as off and absent
 * figures as zero, except the per-days-worked block, which reads as 1 so a
 * rate never divides by zero.
 *
 * @param json - The raw JSON object from the backend.
 * @returns The parsed {@link EarnedLeaveSettings}.
 */
export function parseEarnedLeaveSettings(json: unknown): EarnedLeaveSettings {
  const raw = EarnedLeaveSettingsResponseSchema.parse(json);
  return {
    leavePolicyId: raw.leavePolicyId ?? undefined,
    leavePolicyName: raw.leavePolicyName ?? undefined,
    accrualEnabled: raw.accrualEnabled ?? false,
    accrualDays: raw.accrualDays ?? 0,
    accrualPerDaysWorked: raw.accrualPerDaysWorked || 1,
    accrualFrom: raw.accrualFrom?.slice(0, 10) || undefined,
    encashmentEnabled: raw.encashmentEnabled ?? false,
    encashmentThreshold: raw.encashmentThreshold ?? 0,
    encashmentMaxDaysPerRequest: raw.encashmentMaxDaysPerRequest ?? undefined,
  };
}

/**
 * Serializes the settings for `PUT /earned-leave/web/settings`. The server
 * saves the rules whole, so every field is sent; an unset policy and an
 * unset cap go as `null`.
 *
 * @param dto - The settings to save.
 * @returns The JSON body.
 */
export function updateEarnedLeaveSettingsToJson(
  dto: UpdateEarnedLeaveSettingsRequest
): Record<string, unknown> {
  return {
    leavePolicyId: dto.leavePolicyId ?? null,
    accrualEnabled: dto.accrualEnabled,
    accrualDays: dto.accrualDays,
    accrualPerDaysWorked: dto.accrualPerDaysWorked,
    encashmentEnabled: dto.encashmentEnabled,
    encashmentThreshold: dto.encashmentThreshold,
    encashmentMaxDaysPerRequest: dto.encashmentMaxDaysPerRequest ?? null,
  };
}

/**
 * Parses one accrual month.
 *
 * @param json - The raw JSON object from the backend.
 * @returns The parsed {@link EarnedLeaveAccrual}.
 * @throws {Error} When `id` is missing, or `employeeId` or `leavePolicyId`
 *   is missing or not a positive int.
 */
export function parseEarnedLeaveAccrual(json: unknown): EarnedLeaveAccrual {
  const raw = EarnedLeaveAccrualResponseSchema.parse(json);
  return {
    id: raw.id,
    employeeId: parsePositiveInt(raw.employeeId, 'parseEarnedLeaveAccrual.employeeId'),
    leavePolicyId: parsePositiveInt(
      raw.leavePolicyId,
      'parseEarnedLeaveAccrual.leavePolicyId'
    ),
    periodYear: raw.periodYear,
    periodMonth: raw.periodMonth,
    daysWorked: raw.daysWorked ?? 0,
    accrualDays: raw.accrualDays ?? 0,
    accrualPerDaysWorked: raw.accrualPerDaysWorked ?? 0,
    daysCredited: raw.daysCredited ?? 0,
    createdAt: parseUTCDate(raw.createdAt) ?? undefined,
  };
}

/**
 * Parses the answer to a manual accrual run.
 *
 * @param json - The raw JSON object from the backend.
 * @returns The parsed {@link EarnedLeaveAccrualRun}.
 */
export function parseEarnedLeaveAccrualRun(json: unknown): EarnedLeaveAccrualRun {
  const raw = EarnedLeaveAccrualRunResponseSchema.parse(json);
  return { monthsPosted: raw.monthsPosted ?? 0 };
}

/**
 * Parses one encashment request. An unknown status reads as pending, so a
 * value the server adds later does not break a list.
 *
 * @param json - The raw JSON object from the backend.
 * @returns The parsed {@link LeaveEncashment}.
 * @throws {Error} When `id` is missing, or `employeeId` or `leavePolicyId`
 *   is missing or not a positive int.
 */
export function parseLeaveEncashment(json: unknown): LeaveEncashment {
  const raw = LeaveEncashmentResponseSchema.parse(json);
  return {
    id: raw.id,
    employeeId: parsePositiveInt(raw.employeeId, 'parseLeaveEncashment.employeeId'),
    employeeName: raw.employeeName ?? undefined,
    leavePolicyId: parsePositiveInt(
      raw.leavePolicyId,
      'parseLeaveEncashment.leavePolicyId'
    ),
    leavePolicyName: raw.leavePolicyName ?? undefined,
    days: raw.days ?? 0,
    balanceAtRequest: raw.balanceAtRequest ?? 0,
    status: asEncashmentStatus(raw.status),
    note: raw.note ?? undefined,
    requestedById: raw.requestedById ?? undefined,
    requestedAt: parseUTCDate(raw.requestedAt) ?? undefined,
    decidedById: raw.decidedById ?? undefined,
    decidedAt: parseUTCDate(raw.decidedAt) ?? undefined,
    decisionNote: raw.decisionNote ?? undefined,
    leaveTransactionId: raw.leaveTransactionId ?? undefined,
  };
}

/**
 * Serializes an encashment request for `POST /earned-leave/web/encashments`.
 * A blank note is left out.
 *
 * @param dto - The request.
 * @returns The JSON body.
 */
export function createLeaveEncashmentToJson(
  dto: CreateLeaveEncashmentRequest
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    employeeId: dto.employeeId,
    days: dto.days,
  };
  const note = blankToUndefined(dto.note);
  if (note) body.note = note;
  return body;
}

/**
 * Serializes a decision note. A blank note sends an empty body.
 *
 * @param dto - The decision.
 * @returns The JSON body.
 */
export function leaveEncashmentDecisionToJson(
  dto: LeaveEncashmentDecision = {}
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  const note = blankToUndefined(dto.note);
  if (note) body.note = note;
  return body;
}

/** Whether an employee's Earned Leave can be encashed, and why not. */
export interface EncashmentEligibility {
  /** True when a request may be made. */
  eligible: boolean;
  /** Why not, in plain words. Unset when eligible. */
  reason?: string;
  /** Days still needed to reach the threshold. Zero once it is reached. */
  shortBy: number;
  /** Most days one request may ask for, given the cap and the balance. */
  maxDays: number;
}

/**
 * Works out from the settings and a balance whether an encashment request
 * may be made. The server decides in the end; this is what a form shows
 * before it asks. The threshold is measured against the available balance;
 * the days asked for are capped by the drawable balance (available less days
 * held by pending leave requests), as the server does.
 *
 * @param settings - The organization's Earned Leave rules.
 * @param available - The employee's available Earned Leave balance.
 * @param hasPendingRequest - Whether the employee already has a pending request.
 * @param drawable - The balance the employee can draw on. Defaults to `available`.
 * @returns The eligibility.
 */
export function getEncashmentEligibility(
  settings: EarnedLeaveSettings,
  available: number,
  hasPendingRequest = false,
  drawable = available
): EncashmentEligibility {
  const shortBy = Math.max(0, settings.encashmentThreshold - available);
  const cap = settings.encashmentMaxDaysPerRequest;
  const maxDays = Math.max(
    0,
    Math.floor(2 * Math.min(available, drawable, cap ?? Number.POSITIVE_INFINITY)) / 2
  );
  const refuse = (reason: string) => ({ eligible: false, reason, shortBy, maxDays });
  if (!settings.encashmentEnabled) {
    return refuse('Your organization does not allow Earned Leave encashment.');
  }
  if (!settings.leavePolicyId) {
    return refuse('No leave policy is set up as Earned Leave yet.');
  }
  if (shortBy > 0) {
    return refuse(
      `Your Earned Leave balance must reach ${settings.encashmentThreshold} days before you can ask. You need ${shortBy} more.`
    );
  }
  if (hasPendingRequest) {
    return refuse('You already have a request waiting for a decision.');
  }
  if (maxDays < 0.5) {
    return refuse('There are no days left to encash.');
  }
  return { eligible: true, shortBy, maxDays };
}
