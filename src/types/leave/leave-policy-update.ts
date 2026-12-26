/**
 * @module types/leave/leave-policy-update
 *
 * The {@link UpdateLeavePolicyRequest} patch payload and its serializer
 * {@link updateLeavePolicyToJson}. Every field is optional; only set fields are
 * sent. `organizationId` and `leaveTypeCode` are immutable and absent here.
 */

import type {
  AccrualMethod,
  LeaveApproverRole,
  WeekendHolidayTreatment,
} from './leave-enums';

/**
 * Patch fields for a leave policy; an omitted field is left unchanged and `null`
 * clears a field that may be empty.
 */
export interface UpdateLeavePolicyRequest {
  /** New leave-type display name. */
  leaveTypeName?: string;
  /** New description. */
  description?: string | null;
  /** New annual quota. */
  annualQuota?: number;
  /** New monthly accrual rate. */
  accrualRatePerMonth?: number | null;
  /** New carry-forward limit; `null` removes the cap. */
  carryForwardLimit?: number | null;
  /** New carry-forward expiry (months); `null` means it never expires. */
  carryForwardExpiryMonths?: number | null;
  /** New minimum days per request. */
  minDaysPerRequest?: number | null;
  /** New maximum days per request. */
  maxDaysPerRequest?: number | null;
  /** New advance-notice requirement (days). */
  advanceNoticeDays?: number | null;
  /** New attachment-required toggle. */
  requiresAttachment?: boolean;
  /** New attachment-required threshold (days). */
  attachmentRequiredAfterDays?: number | null;
  /**
   * Retired; never sent. Every leave request now has one approver, the
   * employee's immediate manager, who may transfer it to a manager above them
   * (ClickUp 14zdkkvzx68). The backend no longer has the toggle, so this field
   * is dropped from the payload and kept only so existing callers compile.
   *
   * @deprecated Has no effect. Remove it from callers.
   */
  multiLevelApprovalEnabled?: boolean;
  /** What the supporting document should be, shown when one is required. */
  supportingDocumentNote?: string | null;
  /** How the quota reaches the balance. */
  accrualMethod?: AccrualMethod;
  /** How weekends and declared holidays inside a request are charged. */
  weekendHolidayTreatment?: WeekendHolidayTreatment;
  /** Which tier approves requests under this policy. */
  approverRole?: LeaveApproverRole;
  /** New applicable-genders value. */
  applicableGenders?: string;
  /** New minimum-service requirement (months). */
  minServiceMonths?: number | null;
  /** New half-day-allowed toggle. */
  allowHalfDay?: boolean;
  /** New paid/unpaid toggle. */
  isPaid?: boolean;
  /** New display sort order. */
  displayOrder?: number;
  /** New active/inactive state. */
  isActive?: boolean;
}

/**
 * Serializes an {@link UpdateLeavePolicyRequest} into the backend patch body.
 *
 * Emits only the fields that are set (sparse patch).
 *
 * @param dto - The patch request to serialize.
 * @returns A plain object containing only the provided fields.
 */
export function updateLeavePolicyToJson(
  dto: UpdateLeavePolicyRequest
): Record<string, unknown> {
  const json: Record<string, unknown> = {};
  if (dto.leaveTypeName !== undefined) json.leaveTypeName = dto.leaveTypeName;
  if (dto.description !== undefined) json.description = dto.description;
  if (dto.annualQuota !== undefined) json.annualQuota = dto.annualQuota;
  if (dto.accrualRatePerMonth !== undefined)
    json.accrualRatePerMonth = dto.accrualRatePerMonth;
  if (dto.carryForwardLimit !== undefined)
    json.carryForwardLimit = dto.carryForwardLimit;
  if (dto.carryForwardExpiryMonths !== undefined)
    json.carryForwardExpiryMonths = dto.carryForwardExpiryMonths;
  if (dto.minDaysPerRequest !== undefined)
    json.minDaysPerRequest = dto.minDaysPerRequest;
  if (dto.maxDaysPerRequest !== undefined)
    json.maxDaysPerRequest = dto.maxDaysPerRequest;
  if (dto.advanceNoticeDays !== undefined)
    json.advanceNoticeDays = dto.advanceNoticeDays;
  if (dto.requiresAttachment !== undefined)
    json.requiresAttachment = dto.requiresAttachment;
  if (dto.attachmentRequiredAfterDays !== undefined)
    json.attachmentRequiredAfterDays = dto.attachmentRequiredAfterDays;
  if (dto.supportingDocumentNote !== undefined)
    json.supportingDocumentNote = dto.supportingDocumentNote;
  if (dto.accrualMethod !== undefined) json.accrualMethod = dto.accrualMethod;
  if (dto.weekendHolidayTreatment !== undefined)
    json.weekendHolidayTreatment = dto.weekendHolidayTreatment;
  if (dto.approverRole !== undefined) json.approverRole = dto.approverRole;
  if (dto.applicableGenders !== undefined)
    json.applicableGenders = dto.applicableGenders;
  if (dto.minServiceMonths !== undefined)
    json.minServiceMonths = dto.minServiceMonths;
  if (dto.allowHalfDay !== undefined) json.allowHalfDay = dto.allowHalfDay;
  if (dto.isPaid !== undefined) json.isPaid = dto.isPaid;
  if (dto.displayOrder !== undefined) json.displayOrder = dto.displayOrder;
  if (dto.isActive !== undefined) json.isActive = dto.isActive;
  return json;
}
