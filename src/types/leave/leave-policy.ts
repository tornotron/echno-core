/**
 * @module types/leave/leave-policy
 *
 * The {@link LeavePolicy} entity and its parser {@link parseLeavePolicy}. A
 * policy defines one leave type's quota, accrual, carry-forward, and
 * eligibility rules. See `leave-policy-create.ts` / `leave-policy-update.ts`
 * for the write payloads (re-exported here).
 */

import { z } from 'zod';
import {
  AccrualMethod,
  LeaveApproverRole,
  WeekendHolidayTreatment,
} from './leave-enums';
import { parsePositiveInt } from '../../lib/utils/parse-id';
import { parseUTCDate } from '../../lib/utils/date-helpers';
import {
  backendDate,
  nullableBoolean,
  nullableNumber,
  nullableString,
  opaque,
} from '../../lib/validation/backend-schema';

const LeavePolicyResponseSchema = z.object({
  id: opaque,
  organizationId: opaque,
  leaveTypeCode: nullableString,
  leaveTypeName: nullableString,
  description: nullableString,
  annualQuota: nullableNumber,
  accrualRatePerMonth: nullableNumber,
  carryForwardLimit: nullableNumber,
  carryForwardExpiryMonths: nullableNumber,
  minDaysPerRequest: nullableNumber,
  maxDaysPerRequest: nullableNumber,
  advanceNoticeDays: nullableNumber,
  requiresAttachment: nullableBoolean,
  attachmentRequiredAfterDays: nullableNumber,
  supportingDocumentNote: nullableString,
  accrualMethod: nullableString,
  weekendHolidayTreatment: nullableString,
  approverRole: nullableString,
  applicableGenders: nullableString,
  minServiceMonths: nullableNumber,
  allowHalfDay: nullableBoolean,
  isPaid: nullableBoolean,
  displayOrder: nullableNumber,
  isActive: nullableBoolean,
  multiLevelApprovalEnabled: nullableBoolean,
  createdAt: backendDate,
  updatedAt: backendDate,
});

/**
 * Reads a backend enum name, falling back to the backend's own default when the
 * value is absent or not one the enum knows, so a policy written before the
 * rule existed (or by a newer backend) still parses.
 */
function enumOr<E extends Record<string, string>>(
  values: E,
  raw: string | null | undefined,
  fallback: E[keyof E]
): E[keyof E] {
  return raw && Object.values(values).includes(raw)
    ? (raw as E[keyof E])
    : fallback;
}

/** Rules governing one type of leave for an organization. */
export interface LeavePolicy {
  /** Unique surrogate identifier. */
  id: number;
  /** Owning organization. */
  organizationId: number;
  /** Short code for the leave type (e.g. `'AL'`, `'SL'`). */
  leaveTypeCode: string;
  /** Display name of the leave type. */
  leaveTypeName: string;
  /** Optional longer description of the policy. */
  description?: string;
  /** Days granted per year. */
  annualQuota: number;
  /** Days accrued per month. */
  accrualRatePerMonth: number;
  /**
   * Maximum days that may carry forward to the next period. Absent means no
   * cap (the whole unused balance carries forward); `0` means nothing does.
   */
  carryForwardLimit?: number;
  /** Months after which carried-forward balance expires. */
  carryForwardExpiryMonths?: number;
  /** Minimum days per single request. */
  minDaysPerRequest: number;
  /** Maximum days per single request, if capped. */
  maxDaysPerRequest?: number;
  /** Required advance-notice days before the leave start. */
  advanceNoticeDays: number;
  /**
   * Whether a request under this policy needs a supporting document (proof)
   * before it can be submitted. On by default for Maternity and Paternity
   * Leave; an administrator can turn it on for any other type.
   */
  requiresAttachment: boolean;
  /**
   * When set, only a leave longer than this many calendar days needs the
   * document; when absent every request under the policy does.
   */
  attachmentRequiredAfterDays?: number;
  /** What the supporting document should be, shown when one is required. */
  supportingDocumentNote?: string;
  /** How the quota reaches the balance. `MONTHLY` when the backend sends none. */
  accrualMethod: AccrualMethod;
  /**
   * How weekends and declared holidays inside a request are charged.
   * `CHARGE_ALL_DAYS` when the backend sends none.
   */
  weekendHolidayTreatment: WeekendHolidayTreatment;
  /** Which tier approves. `REPORTING_MANAGER` when the backend sends none. */
  approverRole: LeaveApproverRole;
  /** Genders the policy applies to (e.g. `'ALL'`, `'FEMALE'`). */
  applicableGenders: string;
  /** Minimum months of service before an employee is eligible. */
  minServiceMonths: number;
  /** Whether half-day requests are allowed. */
  allowHalfDay: boolean;
  /** Whether leave under this policy is paid. */
  isPaid: boolean;
  /** Sort order for display in policy lists. */
  displayOrder: number;
  /** Whether the policy is currently active. */
  isActive: boolean;
  /**
   * Whether requests under this policy go through multi-level approval.
   * Defaults to `true` to match the backend default when the field is absent.
   */
  multiLevelApprovalEnabled: boolean;
  /** Policy creation timestamp. */
  createdAt?: Date;
  /** Policy last-modified timestamp. */
  updatedAt?: Date;
}

/**
 * Parses a raw policy payload into a typed {@link LeavePolicy}.
 *
 * Validates `id` and `organizationId` as positive ints, applies defaults for
 * absent numeric/boolean fields, and hydrates `createdAt` / `updatedAt` into
 * `Date` objects.
 *
 * @param json - The untyped JSON object received from the backend.
 * @returns A validated `LeavePolicy` domain object.
 * @throws {Error} If `id` or `organizationId` is missing or not a positive int.
 */
export function parseLeavePolicy(json: unknown): LeavePolicy {
  const raw = LeavePolicyResponseSchema.parse(json);
  return {
    id: parsePositiveInt(raw.id, 'parseLeavePolicy.id'),
    organizationId: parsePositiveInt(
      raw.organizationId,
      'parseLeavePolicy.organizationId'
    ),
    leaveTypeCode: raw.leaveTypeCode ?? '',
    leaveTypeName: raw.leaveTypeName ?? '',
    description: raw.description ?? undefined,
    annualQuota: raw.annualQuota ?? 0,
    accrualRatePerMonth: raw.accrualRatePerMonth ?? 0,
    carryForwardLimit: raw.carryForwardLimit ?? undefined,
    carryForwardExpiryMonths: raw.carryForwardExpiryMonths ?? undefined,
    minDaysPerRequest: raw.minDaysPerRequest ?? 0.5,
    maxDaysPerRequest: raw.maxDaysPerRequest ?? undefined,
    advanceNoticeDays: raw.advanceNoticeDays ?? 0,
    requiresAttachment: raw.requiresAttachment ?? false,
    attachmentRequiredAfterDays: raw.attachmentRequiredAfterDays ?? undefined,
    supportingDocumentNote: raw.supportingDocumentNote ?? undefined,
    accrualMethod: enumOr(AccrualMethod, raw.accrualMethod, AccrualMethod.MONTHLY),
    weekendHolidayTreatment: enumOr(
      WeekendHolidayTreatment,
      raw.weekendHolidayTreatment,
      WeekendHolidayTreatment.CHARGE_ALL_DAYS
    ),
    approverRole: enumOr(
      LeaveApproverRole,
      raw.approverRole,
      LeaveApproverRole.REPORTING_MANAGER
    ),
    applicableGenders: raw.applicableGenders ?? 'ALL',
    minServiceMonths: raw.minServiceMonths ?? 0,
    allowHalfDay: raw.allowHalfDay ?? true,
    isPaid: raw.isPaid ?? true,
    displayOrder: raw.displayOrder ?? 0,
    isActive: raw.isActive ?? true,
    multiLevelApprovalEnabled: raw.multiLevelApprovalEnabled ?? true,
    createdAt: parseUTCDate(raw.createdAt) ?? undefined,
    updatedAt: parseUTCDate(raw.updatedAt) ?? undefined,
  };
}

/**
 * Whether a leave under this policy must carry a supporting document before
 * it is submitted. Mirrors the backend rule: only when the policy sets
 * `requiresAttachment`; with no `attachmentRequiredAfterDays` every leave
 * needs one, and with N only a leave longer than N calendar days does.
 *
 * @param policy - The policy, or `undefined` while none is chosen.
 * @param calendarDays - The leave's calendar-day span, weekends and holidays
 *   included and half days counted as a half. Needed only when the policy sets
 *   a threshold; without it such a policy reads as not requiring one yet.
 */
export function requiresSupportingDocument(
  policy:
    | Pick<LeavePolicy, 'requiresAttachment' | 'attachmentRequiredAfterDays'>
    | undefined,
  calendarDays?: number
): boolean {
  if (!policy?.requiresAttachment) return false;
  const after = policy.attachmentRequiredAfterDays;
  if (after === undefined || after === null) return true;
  return calendarDays !== undefined && calendarDays > after;
}

export {
  type CreateLeavePolicyRequest,
  createLeavePolicyToJson,
} from './leave-policy-create';
export {
  type UpdateLeavePolicyRequest,
  updateLeavePolicyToJson,
} from './leave-policy-update';
