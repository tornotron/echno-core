/**
 * @module types/inspection/inspection
 *
 * The {@link Inspection} entity with its {@link InspectionCheckItem} and
 * {@link InspectionDefect} rows (backend `InspectionDto` /
 * `InspectionCheckItemDto` / `InspectionDefectDto`), plus parsers, the
 * inspection enums, and the create / update request payloads with their
 * serializers.
 *
 * The inspection keys its cross-domain references (project, inspector,
 * contractor) by the numeric surrogate ids used across the operational
 * modules; only its own primary key and the check-item / defect ids are UUID
 * strings. The summary counts (total, passed, failed check points and the
 * defect count) are derived server-side from the supplied check items and
 * defects; the client does not set them.
 *
 * Every inspection enum uses the hyphenated wire values emitted by the backend
 * (`@JsonValue`): `in-progress`, `passed-with-remarks`, `not-applicable`, the
 * bare `final`, and so on. The string values here must match those exactly; do
 * not rename without coordinating a backend change.
 */

import { z } from 'zod';
import { InspectionTrade, parseInspectionTrade } from './trade';
import { parseUuid } from '../../lib/utils/parse-id';
import {
  SpatialPathSegment,
  parseSpatialPathSegment,
} from '../spatial/spatial';
import {
  backendDate,
  nullableBoolean,
  nullableNumber,
  nullableString,
  optionalNumericId,
  unassignedNumericId,
  opaque,
} from '../../lib/validation/backend-schema';

/** The kind of site inspection being carried out. */
export enum InspectionType {
  SAFETY = 'safety',
  QUALITY = 'quality',
  PROGRESS = 'progress',
  FINAL = 'final',
  STRUCTURAL = 'structural',
  ELECTRICAL = 'electrical',
  PLUMBING = 'plumbing',
  FINISHING = 'finishing',
  COMPLIANCE = 'compliance',
}

/**
 * Top-level grouping an inspection belongs to, and the axis the UI and
 * reporting filter on. Distinct from {@link InspectionType}, which stays the
 * finer label an inspector picks: the category is derived from the type by
 * {@link defaultInspectionCategoryFor} unless one is stated explicitly.
 */
export enum InspectionCategory {
  SAFETY = 'safety',
  QA_QC = 'qa-qc',
  COMPLIANCE = 'compliance',
  OTHER = 'other',
}

/** Human-readable label for each {@link InspectionCategory}. */
export const inspectionCategoryLabels: Record<InspectionCategory, string> = {
  [InspectionCategory.SAFETY]: 'Safety',
  [InspectionCategory.QA_QC]: 'QA / QC',
  [InspectionCategory.COMPLIANCE]: 'Compliance',
  [InspectionCategory.OTHER]: 'Other',
};

/** Lifecycle state of an inspection. */
export enum InspectionStatus {
  SCHEDULED = 'scheduled',
  IN_PROGRESS = 'in-progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
  PASSED = 'passed',
  PASSED_WITH_REMARKS = 'passed-with-remarks',
  CANCELLED = 'cancelled',
  /** Proposed by the AI compliance generation flow, awaiting review. */
  SUGGESTED = 'suggested',
}

/**
 * How an inspection came to exist: entered by a user (`MANUAL`) or produced by
 * the AI compliance generation flow (`AI_GENERATED`). The backend defaults it
 * to `MANUAL`.
 */
export enum InspectionOrigin {
  MANUAL = 'manual',
  AI_GENERATED = 'ai-generated',
}

/**
 * Risk severity attached to a compliance-type inspection. Set only on
 * compliance inspections; unset on ordinary ones.
 */
export enum ComplianceRiskLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

/**
 * Stage of the construction lifecycle a compliance applies to. Set only on
 * compliance inspections; unset on ordinary ones.
 */
export enum CompliancePhase {
  PRE_CONSTRUCTION = 'pre-construction',
  ONGOING = 'ongoing',
  POST_CONSTRUCTION = 'post-construction',
}

/** Outcome of a completed inspection (unset until it is concluded). */
export enum InspectionResult {
  PASSED = 'passed',
  FAILED = 'failed',
  PASSED_WITH_REMARKS = 'passed-with-remarks',
  PENDING = 'pending',
}

/**
 * How serious a defect raised during an inspection is, and the severity an NCR
 * inherits from it.
 *
 * Note that {@link InspectionDefect.severity} is still typed as a free string:
 * the backend promoted the column to an enum, but narrowing the field here
 * would break every consumer that compares it against a string literal, so the
 * enum lands first and the field follows in a major release.
 */
export enum DefectSeverity {
  CRITICAL = 'critical',
  MAJOR = 'major',
  MINOR = 'minor',
}

/**
 * Resolution state of a defect raised during an inspection. As with
 * {@link DefectSeverity}, {@link InspectionDefect.status} stays a free string
 * for now.
 */
export enum DefectStatus {
  OPEN = 'open',
  IN_PROGRESS = 'in-progress',
  RESOLVED = 'resolved',
  VERIFIED = 'verified',
}

/** Human-readable label for each {@link DefectSeverity}. */
export const defectSeverityLabels: Record<DefectSeverity, string> = {
  [DefectSeverity.CRITICAL]: 'Critical',
  [DefectSeverity.MAJOR]: 'Major',
  [DefectSeverity.MINOR]: 'Minor',
};

/** Human-readable label for each {@link DefectStatus}. */
export const defectStatusLabels: Record<DefectStatus, string> = {
  [DefectStatus.OPEN]: 'Open',
  [DefectStatus.IN_PROGRESS]: 'In Progress',
  [DefectStatus.RESOLVED]: 'Resolved',
  [DefectStatus.VERIFIED]: 'Verified',
};

/**
 * Per-check-point outcome within an inspection.
 *
 * `PENDING` is the one unanswered state. `NOT_DONE` records that the check could
 * not be carried out; it is an answer only because of the remark it must carry,
 * and the backend refuses it without one. A submission (the move into
 * `COMPLETED` or straight into a verdict) is refused with 422 while any check
 * point is still `PENDING`; see {@link readChecklistIncomplete}.
 */
export enum CheckItemStatus {
  PASSED = 'passed',
  FAILED = 'failed',
  NOT_APPLICABLE = 'not-applicable',
  PENDING = 'pending',
  NOT_DONE = 'not-done',
}

/** Whether a check point outcome is an answer. Only `PENDING` is not. */
export function isCheckItemAnswered(status: CheckItemStatus): boolean {
  return status !== CheckItemStatus.PENDING;
}

/** The answered-versus-total tally the checklist screen and the gate agree on. */
export interface ChecklistProgress {
  /** Check points in total. */
  total: number;
  /** Check points with an outcome, not-done included. */
  answered: number;
  /** Check points still pending; the submission is refused while this is above zero. */
  pending: number;
  /** Check points marked not done, which the approver reads with their remarks. */
  notDone: number;
}

/**
 * Tallies a checklist the way the backend gate judges it, from any rows that
 * carry a `status`: stored check items or the request rows being edited.
 */
export function checklistProgress(
  items: ReadonlyArray<{ status: CheckItemStatus }>
): ChecklistProgress {
  let answered = 0;
  let notDone = 0;
  for (const item of items) {
    if (isCheckItemAnswered(item.status)) answered += 1;
    if (item.status === CheckItemStatus.NOT_DONE) notDone += 1;
  }
  return {
    total: items.length,
    answered,
    pending: items.length - answered,
    notDone,
  };
}

/** One unanswered check point, as the backend's 422 body lists it. */
export interface UnansweredCheckItem {
  /** Position in the submitted checklist, from zero. Always present. */
  index: number;
  /**
   * The stored id of the check point at that position before the refused
   * update, when the payload carried the checklist back at the same length.
   * Undefined otherwise, since an update replaces the rows.
   */
  id?: string;
  /** The grouping the check point sits under. */
  category: string;
  /** What was being checked. */
  checkPoint: string;
}

/** The backend's refusal of a submission with unanswered check points. */
export interface ChecklistIncomplete {
  /** The sentence the backend wrote, naming the first few items. */
  message: string;
  /** The inspection the refusal is about, when the body named it. */
  inspectionId?: string;
  inspectionNumber?: string;
  /** The unanswered check points, in checklist order. Never empty. */
  unansweredItems: UnansweredCheckItem[];
}

/** The problem title the backend puts on a refused submission. */
export const CHECKLIST_INCOMPLETE_TITLE = 'Checklist Incomplete';

const UnansweredCheckItemSchema = z.object({
  index: z.coerce.number(),
  id: z.string().nullish(),
  category: nullableString,
  checkPoint: nullableString,
});

/**
 * Reads the refusal out of a failed update, or returns undefined for any
 * other error. Duck-typed on the error's `status` and `body` so it works on
 * the `ApiError` the client throws without the domain importing the client.
 */
export function readChecklistIncomplete(
  error: unknown
): ChecklistIncomplete | undefined {
  if (error === null || typeof error !== 'object') return undefined;
  const { status, body, message } = error as {
    status?: unknown;
    body?: unknown;
    message?: unknown;
  };
  if (status !== 422 || body === null || typeof body !== 'object')
    return undefined;
  const raw = body as Record<string, unknown>;
  if (!Array.isArray(raw.unansweredItems) || raw.unansweredItems.length === 0)
    return undefined;
  const parsed = z.array(UnansweredCheckItemSchema).safeParse(raw.unansweredItems);
  if (!parsed.success) return undefined;
  return {
    message:
      typeof raw.message === 'string'
        ? raw.message
        : typeof raw.detail === 'string'
          ? raw.detail
          : typeof message === 'string'
            ? message
            : '',
    inspectionId:
      typeof raw.inspectionId === 'string' ? raw.inspectionId : undefined,
    inspectionNumber:
      typeof raw.inspectionNumber === 'string'
        ? raw.inspectionNumber
        : undefined,
    unansweredItems: parsed.data.map((item) => ({
      index: item.index,
      id: item.id ?? undefined,
      category: item.category ?? '',
      checkPoint: item.checkPoint ?? '',
    })),
  };
}

/**
 * Whether a check point is held to its photo requirement: it is marked
 * `photosRequired` and was passed or failed. Not-applicable and not-done record
 * that nothing was checked, so there is nothing to photograph. Mirrors the
 * backend gate, which refuses a submission while any such check point carries
 * no photo; see {@link readRequiredPhotosMissing}.
 */
export function checkItemNeedsPhoto(item: {
  photosRequired?: boolean;
  status: CheckItemStatus;
}): boolean {
  return (
    item.photosRequired === true &&
    (item.status === CheckItemStatus.PASSED ||
      item.status === CheckItemStatus.FAILED)
  );
}

/**
 * Whether a check point still lacks a photo it needs before the inspection
 * can be submitted. A blank reference is not a photo.
 */
export function isMissingRequiredPhoto(item: {
  photosRequired?: boolean;
  status: CheckItemStatus;
  photos?: ReadonlyArray<string | null | undefined> | null;
}): boolean {
  if (!checkItemNeedsPhoto(item)) return false;
  return !(item.photos ?? []).some((photo) => !!photo && photo.trim() !== '');
}

/** One check point missing a required photo, as the backend's 422 body lists it. */
export type MissingPhotoCheckItem = UnansweredCheckItem;

/** The backend's refusal of a submission with check points missing a required photo. */
export interface RequiredPhotosMissing {
  /** The sentence the backend wrote, naming the first few items. */
  message: string;
  /** The inspection the refusal is about, when the body named it. */
  inspectionId?: string;
  inspectionNumber?: string;
  /** The check points missing a photo, in checklist order. Never empty. */
  missingPhotoItems: MissingPhotoCheckItem[];
}

/** The problem title the backend puts on a submission refused for missing photos. */
export const REQUIRED_PHOTOS_MISSING_TITLE = 'Photos Missing';

/**
 * Reads the missing-photo refusal out of a failed update, or returns undefined
 * for any other error. Duck-typed like {@link readChecklistIncomplete}.
 */
export function readRequiredPhotosMissing(
  error: unknown
): RequiredPhotosMissing | undefined {
  if (error === null || typeof error !== 'object') return undefined;
  const { status, body, message } = error as {
    status?: unknown;
    body?: unknown;
    message?: unknown;
  };
  if (status !== 422 || body === null || typeof body !== 'object')
    return undefined;
  const raw = body as Record<string, unknown>;
  if (
    !Array.isArray(raw.missingPhotoItems) ||
    raw.missingPhotoItems.length === 0
  )
    return undefined;
  const parsed = z
    .array(UnansweredCheckItemSchema)
    .safeParse(raw.missingPhotoItems);
  if (!parsed.success) return undefined;
  return {
    message:
      typeof raw.message === 'string'
        ? raw.message
        : typeof raw.detail === 'string'
          ? raw.detail
          : typeof message === 'string'
            ? message
            : '',
    inspectionId:
      typeof raw.inspectionId === 'string' ? raw.inspectionId : undefined,
    inspectionNumber:
      typeof raw.inspectionNumber === 'string'
        ? raw.inspectionNumber
        : undefined,
    missingPhotoItems: parsed.data.map((item) => ({
      index: item.index,
      id: item.id ?? undefined,
      category: item.category ?? '',
      checkPoint: item.checkPoint ?? '',
    })),
  };
}

/**
 * Narrows an untyped backend string to {@link InspectionType}, defaulting to
 * `QUALITY` when the value is absent or unrecognized.
 */
export function parseInspectionType(raw: unknown): InspectionType {
  return typeof raw === 'string' &&
    (Object.values(InspectionType) as string[]).includes(raw)
    ? (raw as InspectionType)
    : InspectionType.QUALITY;
}

/**
 * The category an inspection falls into when only its {@link InspectionType} is
 * known. Mirrors the backend's `InspectionCategory.defaultFor`, which is also
 * the mapping its migration applied to rows created before the category column
 * existed, so a legacy row and a new one of the same type land in the same
 * bucket here too.
 */
export function defaultInspectionCategoryFor(
  type: InspectionType | undefined
): InspectionCategory {
  switch (type) {
    case InspectionType.SAFETY:
      return InspectionCategory.SAFETY;
    case InspectionType.COMPLIANCE:
      return InspectionCategory.COMPLIANCE;
    case InspectionType.QUALITY:
    case InspectionType.STRUCTURAL:
    case InspectionType.ELECTRICAL:
    case InspectionType.PLUMBING:
    case InspectionType.FINISHING:
    case InspectionType.PROGRESS:
    case InspectionType.FINAL:
      return InspectionCategory.QA_QC;
    default:
      return InspectionCategory.OTHER;
  }
}

/**
 * Narrows an untyped backend string to {@link InspectionCategory}. The category
 * is not nullable on the backend, so a missing or unrecognized value falls back
 * to the one derived from `type` rather than to a fixed constant: an older
 * client reading a payload without the field still buckets the row correctly.
 *
 * @param raw - The raw `category` value from the payload.
 * @param type - The already-narrowed inspection type, used for the fallback.
 */
export function parseInspectionCategory(
  raw: unknown,
  type?: InspectionType
): InspectionCategory {
  return typeof raw === 'string' &&
    (Object.values(InspectionCategory) as string[]).includes(raw)
    ? (raw as InspectionCategory)
    : defaultInspectionCategoryFor(type);
}

/**
 * Narrows an untyped backend string to {@link InspectionStatus}, defaulting to
 * `SCHEDULED` when the value is absent or unrecognized.
 */
export function parseInspectionStatus(raw: unknown): InspectionStatus {
  return typeof raw === 'string' &&
    (Object.values(InspectionStatus) as string[]).includes(raw)
    ? (raw as InspectionStatus)
    : InspectionStatus.SCHEDULED;
}

/**
 * Narrows an untyped backend string to {@link InspectionOrigin}, defaulting to
 * `MANUAL` when the value is absent or unrecognized (mirroring the backend
 * entity default).
 */
export function parseInspectionOrigin(raw: unknown): InspectionOrigin {
  return typeof raw === 'string' &&
    (Object.values(InspectionOrigin) as string[]).includes(raw)
    ? (raw as InspectionOrigin)
    : InspectionOrigin.MANUAL;
}

/**
 * Narrows an untyped backend string to {@link ComplianceRiskLevel}, or
 * `undefined` when the value is absent or unrecognized. Only compliance
 * inspections carry a risk level, so a missing value is preserved as unset.
 */
export function parseComplianceRiskLevel(
  raw: unknown
): ComplianceRiskLevel | undefined {
  return typeof raw === 'string' &&
    (Object.values(ComplianceRiskLevel) as string[]).includes(raw)
    ? (raw as ComplianceRiskLevel)
    : undefined;
}

/**
 * Narrows an untyped backend string to {@link CompliancePhase}, or `undefined`
 * when the value is absent or unrecognized. Only compliance inspections carry a
 * phase, so a missing value is preserved as unset.
 */
export function parseCompliancePhase(
  raw: unknown
): CompliancePhase | undefined {
  return typeof raw === 'string' &&
    (Object.values(CompliancePhase) as string[]).includes(raw)
    ? (raw as CompliancePhase)
    : undefined;
}

/**
 * Narrows an untyped backend string to {@link InspectionResult}, or `undefined`
 * when the value is absent or unrecognized. The backend leaves the result unset
 * until the inspection is concluded, so a missing result is preserved as unset
 * rather than defaulted.
 */
export function parseInspectionResult(raw: unknown): InspectionResult | undefined {
  return typeof raw === 'string' &&
    (Object.values(InspectionResult) as string[]).includes(raw)
    ? (raw as InspectionResult)
    : undefined;
}

/**
 * Narrows an untyped backend string to {@link DefectSeverity}, defaulting to
 * `MINOR` when the value is absent or unrecognized. A defect is never stored
 * without a severity, so the least alarming value is the safe default: it does
 * not manufacture urgency the record does not carry.
 */
export function parseDefectSeverity(raw: unknown): DefectSeverity {
  return typeof raw === 'string' &&
    (Object.values(DefectSeverity) as string[]).includes(raw)
    ? (raw as DefectSeverity)
    : DefectSeverity.MINOR;
}

/**
 * Narrows an untyped backend string to {@link DefectStatus}, defaulting to
 * `OPEN` when the value is absent or unrecognized, which mirrors the backend
 * entity default.
 */
export function parseDefectStatus(raw: unknown): DefectStatus {
  return typeof raw === 'string' &&
    (Object.values(DefectStatus) as string[]).includes(raw)
    ? (raw as DefectStatus)
    : DefectStatus.OPEN;
}

/**
 * Narrows an untyped backend string to {@link CheckItemStatus}, defaulting to
 * `PENDING` when the value is absent or unrecognized.
 */
export function parseCheckItemStatus(raw: unknown): CheckItemStatus {
  return typeof raw === 'string' &&
    (Object.values(CheckItemStatus) as string[]).includes(raw)
    ? (raw as CheckItemStatus)
    : CheckItemStatus.PENDING;
}

const InspectionCheckItemSchema = z.object({
  id: z.string().nullish(),
  category: nullableString,
  checkPoint: nullableString,
  specification: nullableString,
  status: opaque,
  remarks: nullableString,
  photosRequired: nullableBoolean,
  photos: z.array(z.string()).nullish(),
  measurement: nullableString,
  expectedValue: nullableString,
  acceptanceCriterion: nullableString,
  tolerance: nullableString,
  // BigDecimal on the backend, so it may arrive as a JSON number or as a
  // numeric string depending on how the serializer is configured.
  deviation: z.coerce.number().nullish(),
  bimElementGuid: nullableString,
  priority: nullableString,
  spatialNodeId: nullableString,
  spatialPath: z.array(z.unknown()).nullish(),
  photoUrls: z.array(z.string().nullable()).nullish(),
});

const InspectionDefectSchema = z.object({
  id: z.string().nullish(),
  category: nullableString,
  description: nullableString,
  severity: nullableString,
  location: nullableString,
  spatialNodeId: nullableString,
  spatialPath: z.array(z.unknown()).nullish(),
  photos: z.array(z.string()).nullish(),
  correctiveAction: nullableString,
  responsibleParty: nullableString,
  targetDate: backendDate,
  status: nullableString,
  resolvedDate: backendDate,
  observationId: nullableString,
  inspectionId: nullableString,
  inspectionNumber: nullableString,
  inspectionTitle: nullableString,
  projectId: optionalNumericId,
  projectName: nullableString,
  photoUrls: z.array(z.string().nullable()).nullish(),
});

const InspectionSchema = z.object({
  id: z.string().nullish(),
  inspectionNumber: nullableString,
  title: nullableString,
  type: opaque,
  category: opaque,
  trade: opaque,
  tradeId: nullableString,
  tradeName: nullableString,
  tradeGroup: nullableString,
  status: opaque,
  result: opaque,
  projectId: optionalNumericId,
  location: nullableString,
  areaInspected: nullableString,
  drawingReference: nullableString,
  spatialNodeId: nullableString,
  spatialPath: z.array(z.unknown()).nullish(),
  scheduledDate: backendDate,
  scheduledTime: nullableString,
  actualStartTime: backendDate,
  actualEndTime: backendDate,
  duration: nullableNumber,
  inspectorId: unassignedNumericId,
  contractorId: optionalNumericId,
  clientRepresentative: nullableString,
  attendees: z.array(z.string()).nullish(),
  weatherConditions: nullableString,
  temperature: nullableString,
  totalCheckPoints: nullableNumber,
  passedCheckPoints: nullableNumber,
  failedCheckPoints: nullableNumber,
  defectsFound: nullableNumber,
  origin: opaque,
  compliancePhase: opaque,
  riskLevel: opaque,
  resolutionOptions: nullableString,
  complianceRuleRef: nullableString,
  aiRationale: nullableString,
  checkItems: z.array(z.unknown()).nullish(),
  defects: z.array(z.unknown()).nullish(),
  createdAt: backendDate,
  updatedAt: backendDate,
  version: nullableNumber,
  projectName: nullableString,
  inspectorName: nullableString,
});

/** A single check point evaluated during an inspection. */
export interface InspectionCheckItem {
  /** UUID primary key. */
  id: string;
  /** Grouping category for the check point. */
  category: string;
  /** The check point itself. */
  checkPoint: string;
  /** Specification or acceptance criterion. */
  specification?: string;
  /** Per-check-point outcome. */
  status: CheckItemStatus;
  /** Inspector remarks. */
  remarks?: string;
  /** Whether photo evidence is required for this check point. */
  photosRequired: boolean;
  /** Attached photo references. */
  photos: string[];
  /** Measured value, where applicable. */
  measurement?: string;
  /** Expected value for the measurement. */
  expectedValue?: string;
  /**
   * What makes this check point pass, copied from the checklist template when
   * the inspection was created from one.
   */
  acceptanceCriterion?: string;
  /** Permitted band around the expected value, e.g. `+/- 10 mm`. */
  tolerance?: string;
  /**
   * Signed difference between the measurement and the expected value, computed
   * server-side from the two; the client never sets it. Unset when either side
   * of the comparison is missing or not numeric.
   */
  deviation?: number;
  /**
   * IFC GlobalId of the BIM element this check point covers, when the
   * inspection was carried out against a model.
   */
  bimElementGuid?: string;
  /** Priority (free text). */
  priority?: string;
  /**
   * Site structure node this check point points at, or `undefined` where only the
   * free-text location was recorded.
   */
  spatialNodeId?: string;
  /**
   * Ordered ancestors from the building down to `spatialNodeId`, for a
   * breadcrumb with no second call. Empty when `spatialNodeId` is unset.
   */
  spatialPath: SpatialPathSegment[];
  /**
   * A short-lived display URL for each entry of `photos`, in the same order
   * (signed for one hour). An entry is null where the reference does not name an
   * object Echno stores. Send `photos`, never these URLs, back on a save.
   */
  photoUrls: (string | null)[];
}

/** A defect recorded against an inspection. */
export interface InspectionDefect {
  /** UUID primary key. */
  id: string;
  /** Defect category (free text). */
  category?: string;
  /** Description of the defect. */
  description: string;
  /** Severity (free text). */
  severity?: string;
  /** Where on site the defect was found. */
  location?: string;
  /** Attached photo references. */
  photos: string[];
  /** Corrective action required. */
  correctiveAction: string;
  /** Party responsible for the fix. */
  responsibleParty?: string;
  /** Target resolution date (`YYYY-MM-DD`). */
  targetDate?: string;
  /** Defect status (free text). */
  status?: string;
  /** Date the defect was resolved (`YYYY-MM-DD`). */
  resolvedDate?: string;
  /**
   * Site structure node this defect points at, or `undefined` where only the
   * free-text location was recorded.
   */
  spatialNodeId?: string;
  /**
   * Ordered ancestors from the building down to `spatialNodeId`, for a
   * breadcrumb with no second call. Empty when `spatialNodeId` is unset.
   */
  spatialPath: SpatialPathSegment[];
  /**
   * The observation the defect was raised from, or `undefined` on defects
   * recorded before observations existed.
   */
  observationId?: string;
  /** The inspection the defect was found on. */
  inspectionId?: string;
  /** Document number of that inspection. */
  inspectionNumber?: string;
  /** Title of that inspection. */
  inspectionTitle?: string;
  /**
   * The project the defect belongs to: the project of its inspection. Unset
   * where the inspection was recorded without one.
   */
  projectId?: number;
  /**
   * Display name of that project. Unset where `projectId` is unset, and on a
   * defect the backend rendered outside a full inspection view.
   */
  projectName?: string;
  /**
   * A short-lived display URL for each entry of `photos`, in the same order
   * (signed for one hour). An entry is null where the reference does not name an
   * object Echno stores. Send `photos`, never these URLs, back on a save.
   */
  photoUrls: (string | null)[];
}

/** A site inspection with its check points and recorded defects. */
export interface Inspection {
  /** UUID primary key. */
  id: string;
  /** Human-facing inspection number. */
  inspectionNumber: string;
  /** Inspection title. */
  title: string;
  /** The kind of inspection. */
  type: InspectionType;
  /**
   * Top-level grouping the inspection belongs to, and the axis the QA/QC views
   * filter on. Always present: the backend derives it from the type when the
   * caller does not state one.
   */
  category: InspectionCategory;
  /**
   * QA/QC stage or trade the inspection covers, as its slug. Unset on safety
   * and compliance inspections.
   */
  trade?: InspectionTrade;
  /** Id of the organization's trade row behind `trade`. */
  tradeId?: string;
  /** Display name of the trade, from the organization's row. */
  tradeName?: string;
  /** Group code of the trade (`structural`, `mep`, ...). */
  tradeGroup?: string;
  /** Lifecycle status. */
  status: InspectionStatus;
  /** Outcome (unset until the inspection is concluded). */
  result?: InspectionResult;
  /** Project the inspection belongs to. */
  projectId?: number;
  /** Site location. */
  location?: string;
  /** Area inspected. */
  areaInspected?: string;
  /** Drawing reference. */
  drawingReference?: string;
  /** Scheduled date (`YYYY-MM-DD`). */
  scheduledDate?: string;
  /** Scheduled time (free text, e.g. `10:00`). */
  scheduledTime?: string;
  /** Actual start timestamp (ISO string). */
  actualStartTime?: string;
  /** Actual end timestamp (ISO string). */
  actualEndTime?: string;
  /** Duration in minutes. */
  duration?: number;
  /** Inspector (employee id). Unset when the inspection has no inspector
   *  assigned (e.g. an AI-generated compliance inspection); the backend sends
   *  `0` or null in that case. */
  inspectorId?: number | null;
  /** Contractor id. */
  contractorId?: number;
  /** Client representative present. */
  clientRepresentative?: string;
  /** Other attendees. */
  attendees: string[];
  /** Weather conditions on site. */
  weatherConditions?: string;
  /** Temperature on site (free text). */
  temperature?: string;
  /** Total number of check points (server-computed). */
  totalCheckPoints: number;
  /** Number of passed check points (server-computed). */
  passedCheckPoints: number;
  /** Number of failed check points (server-computed). */
  failedCheckPoints: number;
  /** Number of defects found (server-computed). */
  defectsFound: number;
  /**
   * How the inspection came to exist. Defaults to `MANUAL`; compliance
   * inspections produced by the AI flow are `AI_GENERATED`. Read-only.
   */
  origin: InspectionOrigin;
  /**
   * Construction-lifecycle phase the compliance applies to. Set only on
   * compliance inspections. Read-only.
   */
  compliancePhase?: CompliancePhase;
  /**
   * Risk severity of the compliance. Set only on compliance inspections.
   * Read-only.
   */
  riskLevel?: ComplianceRiskLevel;
  /**
   * Suggested ways to resolve the compliance (free text). Set only on
   * compliance inspections. Read-only.
   */
  resolutionOptions?: string;
  /**
   * Reference to the compliance rule the inspection was generated from. Set
   * only on compliance inspections. Read-only.
   */
  complianceRuleRef?: string;
  /**
   * The AI's rationale for suggesting the compliance (free text). Set only on
   * compliance inspections. Read-only.
   */
  aiRationale?: string;
  /** The check points evaluated. */
  checkItems: InspectionCheckItem[];
  /** The defects recorded. */
  defects: InspectionDefect[];
  /** Creation timestamp (ISO string). */
  createdAt?: string;
  /** Last-update timestamp (ISO string). */
  updatedAt?: string;
  /**
   * Site structure node this inspection points at, or `undefined` where only the
   * free-text location was recorded.
   */
  spatialNodeId?: string;
  /**
   * Ordered ancestors from the building down to `spatialNodeId`, for a
   * breadcrumb with no second call. Empty when `spatialNodeId` is unset.
   */
  spatialPath: SpatialPathSegment[];
  /**
   * Version as read. Send it back as `version` on an update (or a single check
   * point save) and a save from an older copy is refused with 409, read with
   * {@link readInspectionChanged}. Changes on every save.
   */
  version?: number;
  /** Display name of the project. Unset where `projectId` is unset. */
  projectName?: string;
  /** Name of the inspector. Unset where no employee of this organization matches. */
  inspectorName?: string;
}

/**
 * Parses a raw inspection-check-item payload into a typed
 * {@link InspectionCheckItem}.
 */
export function parseInspectionCheckItem(json: unknown): InspectionCheckItem {
  const raw = InspectionCheckItemSchema.parse(json);
  return {
    id: parseUuid(raw.id, 'parseInspectionCheckItem.id'),
    category: raw.category ?? '',
    checkPoint: raw.checkPoint ?? '',
    specification: raw.specification ?? undefined,
    status: parseCheckItemStatus(raw.status),
    remarks: raw.remarks ?? undefined,
    photosRequired: raw.photosRequired ?? false,
    photos: raw.photos ?? [],
    measurement: raw.measurement ?? undefined,
    expectedValue: raw.expectedValue ?? undefined,
    acceptanceCriterion: raw.acceptanceCriterion ?? undefined,
    tolerance: raw.tolerance ?? undefined,
    deviation: raw.deviation ?? undefined,
    bimElementGuid: raw.bimElementGuid ?? undefined,
    priority: raw.priority ?? undefined,
    spatialNodeId: raw.spatialNodeId ?? undefined,
    spatialPath: (raw.spatialPath ?? []).map((segment) =>
      parseSpatialPathSegment(segment)
    ),
    photoUrls: raw.photoUrls ?? [],
  };
}

/**
 * Parses a raw inspection-defect payload into a typed {@link InspectionDefect}.
 */
export function parseInspectionDefect(json: unknown): InspectionDefect {
  const raw = InspectionDefectSchema.parse(json);
  return {
    id: parseUuid(raw.id, 'parseInspectionDefect.id'),
    category: raw.category ?? undefined,
    description: raw.description ?? '',
    severity: raw.severity ?? undefined,
    location: raw.location ?? undefined,
    photos: raw.photos ?? [],
    correctiveAction: raw.correctiveAction ?? '',
    responsibleParty: raw.responsibleParty ?? undefined,
    targetDate: raw.targetDate ?? undefined,
    status: raw.status ?? undefined,
    resolvedDate: raw.resolvedDate ?? undefined,
    spatialNodeId: raw.spatialNodeId ?? undefined,
    spatialPath: (raw.spatialPath ?? []).map((segment) =>
      parseSpatialPathSegment(segment)
    ),
    observationId: raw.observationId ?? undefined,
    inspectionId: raw.inspectionId ?? undefined,
    inspectionNumber: raw.inspectionNumber ?? undefined,
    inspectionTitle: raw.inspectionTitle ?? undefined,
    projectId: raw.projectId ?? undefined,
    projectName: raw.projectName ?? undefined,
    photoUrls: raw.photoUrls ?? [],
  };
}

/**
 * Parses a raw inspection payload into a typed {@link Inspection}.
 *
 * @param json - The untyped JSON object from the backend.
 * @returns A validated `Inspection`.
 * @throws {TypeError} If `id` is missing or not a non-empty string.
 */
export function parseInspection(json: unknown): Inspection {
  const raw = InspectionSchema.parse(json);
  const type = parseInspectionType(raw.type);
  return {
    id: parseUuid(raw.id, 'parseInspection.id'),
    inspectionNumber: raw.inspectionNumber ?? '',
    title: raw.title ?? '',
    type,
    category: parseInspectionCategory(raw.category, type),
    trade: parseInspectionTrade(raw.trade),
    tradeId: raw.tradeId ?? undefined,
    tradeName: raw.tradeName ?? undefined,
    tradeGroup: raw.tradeGroup ?? undefined,
    status: parseInspectionStatus(raw.status),
    result: parseInspectionResult(raw.result),
    projectId: raw.projectId ?? undefined,
    location: raw.location ?? undefined,
    areaInspected: raw.areaInspected ?? undefined,
    drawingReference: raw.drawingReference ?? undefined,
    spatialNodeId: raw.spatialNodeId ?? undefined,
    spatialPath: (raw.spatialPath ?? []).map((segment) =>
      parseSpatialPathSegment(segment)
    ),
    scheduledDate: raw.scheduledDate ?? undefined,
    scheduledTime: raw.scheduledTime ?? undefined,
    actualStartTime: raw.actualStartTime ?? undefined,
    actualEndTime: raw.actualEndTime ?? undefined,
    duration: raw.duration ?? undefined,
    // `0` (the backend's "unassigned" sentinel), null and an omitted field all
    // normalize to null so downstream code has a single "no inspector" check.
    inspectorId: raw.inspectorId || null,
    contractorId: raw.contractorId ?? undefined,
    clientRepresentative: raw.clientRepresentative ?? undefined,
    attendees: raw.attendees ?? [],
    weatherConditions: raw.weatherConditions ?? undefined,
    temperature: raw.temperature ?? undefined,
    totalCheckPoints: raw.totalCheckPoints ?? 0,
    passedCheckPoints: raw.passedCheckPoints ?? 0,
    failedCheckPoints: raw.failedCheckPoints ?? 0,
    defectsFound: raw.defectsFound ?? 0,
    origin: parseInspectionOrigin(raw.origin),
    compliancePhase: parseCompliancePhase(raw.compliancePhase),
    riskLevel: parseComplianceRiskLevel(raw.riskLevel),
    resolutionOptions: raw.resolutionOptions ?? undefined,
    complianceRuleRef: raw.complianceRuleRef ?? undefined,
    aiRationale: raw.aiRationale ?? undefined,
    checkItems: Array.isArray(raw.checkItems)
      ? raw.checkItems.map((item) => parseInspectionCheckItem(item))
      : [],
    defects: Array.isArray(raw.defects)
      ? raw.defects.map((defect) => parseInspectionDefect(defect))
      : [],
    createdAt: raw.createdAt ?? undefined,
    updatedAt: raw.updatedAt ?? undefined,
    version: raw.version ?? undefined,
    projectName: raw.projectName ?? undefined,
    inspectorName: raw.inspectorName ?? undefined,
  };
}

/**
 * A check-point payload on a create / update inspection request. The inspection's
 * passed, failed and total counts are derived server-side from these items, and
 * so is each item's `deviation`, computed from the measurement and the expected
 * value; none of them is accepted here.
 */
export interface InspectionCheckItemRequest {
  /** Grouping category (max 200). Required. */
  category: string;
  /** The check point (max 500). Required. */
  checkPoint: string;
  /** Specification or acceptance criterion (max 1000). */
  specification?: string;
  /** Per-check-point outcome. Required. */
  status: CheckItemStatus;
  /** Inspector remarks (max 1000). */
  remarks?: string;
  /** Whether photo evidence is required. */
  photosRequired: boolean;
  /** Attached photo references (each max 500). */
  photos?: string[];
  /** Measured value (max 200). */
  measurement?: string;
  /** Expected value (max 200). */
  expectedValue?: string;
  /** What makes this check point pass (max 1000). */
  acceptanceCriterion?: string;
  /** Permitted band around the expected value (max 100). */
  tolerance?: string;
  /** IFC GlobalId of the BIM element this check point covers (max 100). */
  bimElementGuid?: string;
  /** Priority (max 20, free text). */
  priority?: string;
  /**
   * Site structure node this check point points at, a zone or element of the project. Omit or pass `null` to
   * keep the free-text location as the only place.
   */
  spatialNodeId?: string | null;
}

/**
 * A defect payload on a create / update inspection request. The number of
 * defects feeds the inspection's `defectsFound` count, computed server-side.
 */
export interface InspectionDefectRequest {
  /** Defect category (max 200). */
  category?: string;
  /** Description of the defect (max 1000). Required. */
  description: string;
  /** Severity (max 20, free text). */
  severity?: string;
  /** Where on site the defect was found (max 300). */
  location?: string;
  /** Attached photo references (each max 500). */
  photos?: string[];
  /** Corrective action required (max 1000). Required. */
  correctiveAction: string;
  /** Party responsible for the fix (max 200). */
  responsibleParty?: string;
  /** Target resolution date (`YYYY-MM-DD`). */
  targetDate?: string;
  /** Defect status (max 20, free text). */
  status?: string;
  /** Date the defect was resolved (`YYYY-MM-DD`). */
  resolvedDate?: string;
  /**
   * Site structure node this defect points at, a zone or element of the project. Omit or pass `null` to
   * keep the free-text location as the only place.
   */
  spatialNodeId?: string | null;
}

/**
 * Fields for creating an inspection. Status is forced to `SCHEDULED` and the
 * result stays unset server-side, so neither is supplied here.
 */
export interface CreateInspectionRequest {
  /** Inspection title (max 200). Required. */
  title: string;
  /** The kind of inspection. Required. */
  type: InspectionType;
  /** Top-level grouping. Derived from the type server-side when omitted. */
  category?: InspectionCategory;
  /**
   * QA/QC stage or trade covered, as its slug, resolved against the
   * organization's trades. Left unset for safety and compliance.
   */
  trade?: InspectionTrade;
  /** Id of the organization's trade row. Takes precedence over `trade` when both are sent. */
  tradeId?: string;
  /** Project the inspection belongs to. */
  projectId?: number;
  /** Site location (max 300). */
  location?: string;
  /** Area inspected (max 300). */
  areaInspected?: string;
  /** Drawing reference (max 200). */
  drawingReference?: string;
  /** Scheduled date (`YYYY-MM-DD`). Required. */
  scheduledDate: string;
  /** Scheduled time (max 20, free text). */
  scheduledTime?: string;
  /** Actual start timestamp (ISO string). */
  actualStartTime?: string;
  /** Actual end timestamp (ISO string). */
  actualEndTime?: string;
  /** Duration in minutes (>= 0). */
  duration?: number;
  /** Inspector (employee id). Required. */
  inspectorId: number;
  /** Contractor id. */
  contractorId?: number;
  /** Client representative present (max 200). */
  clientRepresentative?: string;
  /** Other attendees (each max 200). */
  attendees?: string[];
  /** Weather conditions on site (max 200). */
  weatherConditions?: string;
  /** Temperature on site (max 50, free text). */
  temperature?: string;
  /** Check points to evaluate. */
  checkItems?: InspectionCheckItemRequest[];
  /** Defects recorded. */
  defects?: InspectionDefectRequest[];
  /**
   * Site structure node this inspection points at, any level of the project tree. Omit or pass `null` to
   * keep the free-text location as the only place.
   */
  spatialNodeId?: string | null;
}

/**
 * Fields for updating an inspection (full replacement). Status is set directly
 * and the result is optional (set once the inspection is concluded); the summary
 * counts are recomputed from the check items and defects.
 */
export interface UpdateInspectionRequest {
  /** Inspection title (max 200). Required. */
  title: string;
  /** The kind of inspection. Required. */
  type: InspectionType;
  /** Top-level grouping. Derived from the type server-side when omitted. */
  category?: InspectionCategory;
  /**
   * QA/QC stage or trade covered, as its slug, resolved against the
   * organization's trades. Left unset for safety and compliance.
   */
  trade?: InspectionTrade;
  /** Id of the organization's trade row. Takes precedence over `trade` when both are sent. */
  tradeId?: string;
  /** Lifecycle status. Required. */
  status: InspectionStatus;
  /** Outcome (set once concluded). */
  result?: InspectionResult;
  /**
   * The `version` of the inspection as the editor loaded it. When it is no
   * longer current the update is refused with 409; omitting it skips the check.
   */
  version?: number;
  /** Project the inspection belongs to. */
  projectId?: number;
  /** Site location (max 300). */
  location?: string;
  /** Area inspected (max 300). */
  areaInspected?: string;
  /** Drawing reference (max 200). */
  drawingReference?: string;
  /** Scheduled date (`YYYY-MM-DD`). Required. */
  scheduledDate: string;
  /** Scheduled time (max 20, free text). */
  scheduledTime?: string;
  /** Actual start timestamp (ISO string). */
  actualStartTime?: string;
  /** Actual end timestamp (ISO string). */
  actualEndTime?: string;
  /** Duration in minutes (>= 0). */
  duration?: number;
  /** Inspector (employee id). Required. */
  inspectorId: number;
  /** Contractor id. */
  contractorId?: number;
  /** Client representative present (max 200). */
  clientRepresentative?: string;
  /** Other attendees (each max 200). */
  attendees?: string[];
  /** Weather conditions on site (max 200). */
  weatherConditions?: string;
  /** Temperature on site (max 50, free text). */
  temperature?: string;
  /** Check points to evaluate. */
  checkItems?: InspectionCheckItemRequest[];
  /** Defects recorded. */
  defects?: InspectionDefectRequest[];
  /**
   * Site structure node this inspection points at, any level of the project tree. Omit or pass `null` to
   * keep the free-text location as the only place.
   */
  spatialNodeId?: string | null;
}

/**
 * Serializes an {@link InspectionCheckItemRequest} into a backend check-item
 * object. Required fields are always emitted; optional inputs only when set.
 */
function inspectionCheckItemToJson(
  item: InspectionCheckItemRequest
): Record<string, unknown> {
  const json: Record<string, unknown> = {
    category: item.category,
    checkPoint: item.checkPoint,
    status: item.status,
    photosRequired: item.photosRequired,
  };
  if (item.spatialNodeId !== undefined) json.spatialNodeId = item.spatialNodeId;
  if (item.specification !== undefined) json.specification = item.specification;
  if (item.remarks !== undefined) json.remarks = item.remarks;
  if (item.photos !== undefined) json.photos = item.photos;
  if (item.measurement !== undefined) json.measurement = item.measurement;
  if (item.expectedValue !== undefined) json.expectedValue = item.expectedValue;
  if (item.acceptanceCriterion !== undefined)
    json.acceptanceCriterion = item.acceptanceCriterion;
  if (item.tolerance !== undefined) json.tolerance = item.tolerance;
  if (item.bimElementGuid !== undefined)
    json.bimElementGuid = item.bimElementGuid;
  if (item.priority !== undefined) json.priority = item.priority;
  return json;
}

/**
 * Serializes an {@link InspectionDefectRequest} into a backend defect object.
 * Required fields are always emitted; optional inputs only when set.
 */
export function inspectionDefectRequestToJson(
  defect: InspectionDefectRequest
): Record<string, unknown> {
  const json: Record<string, unknown> = {
    description: defect.description,
    correctiveAction: defect.correctiveAction,
  };
  if (defect.category !== undefined) json.category = defect.category;
  if (defect.severity !== undefined) json.severity = defect.severity;
  if (defect.location !== undefined) json.location = defect.location;
  if (defect.spatialNodeId !== undefined) json.spatialNodeId = defect.spatialNodeId;
  if (defect.photos !== undefined) json.photos = defect.photos;
  if (defect.responsibleParty !== undefined)
    json.responsibleParty = defect.responsibleParty;
  if (defect.targetDate !== undefined) json.targetDate = defect.targetDate;
  if (defect.status !== undefined) json.status = defect.status;
  if (defect.resolvedDate !== undefined) json.resolvedDate = defect.resolvedDate;
  return json;
}

/**
 * Emits the create / update fields shared by both request shapes onto `json`.
 * Required scalar fields are always written; optional inputs only when set.
 */
function inspectionCommonToJson(
  dto: CreateInspectionRequest | UpdateInspectionRequest,
  json: Record<string, unknown>
): void {
  json.title = dto.title;
  json.type = dto.type;
  json.scheduledDate = dto.scheduledDate;
  json.inspectorId = dto.inspectorId;
  if (dto.category !== undefined) json.category = dto.category;
  if (dto.trade !== undefined) json.trade = dto.trade;
  if (dto.tradeId !== undefined) json.tradeId = dto.tradeId;
  if (dto.projectId !== undefined) json.projectId = dto.projectId;
  if (dto.location !== undefined) json.location = dto.location;
  if (dto.areaInspected !== undefined) json.areaInspected = dto.areaInspected;
  if (dto.drawingReference !== undefined)
    json.drawingReference = dto.drawingReference;
  if (dto.scheduledTime !== undefined) json.scheduledTime = dto.scheduledTime;
  if (dto.actualStartTime !== undefined)
    json.actualStartTime = dto.actualStartTime;
  if (dto.actualEndTime !== undefined) json.actualEndTime = dto.actualEndTime;
  if (dto.duration !== undefined) json.duration = dto.duration;
  if (dto.contractorId !== undefined) json.contractorId = dto.contractorId;
  if (dto.clientRepresentative !== undefined)
    json.clientRepresentative = dto.clientRepresentative;
  if (dto.attendees !== undefined) json.attendees = dto.attendees;
  if (dto.weatherConditions !== undefined)
    json.weatherConditions = dto.weatherConditions;
  if (dto.temperature !== undefined) json.temperature = dto.temperature;
  if (dto.spatialNodeId !== undefined) json.spatialNodeId = dto.spatialNodeId;
  if (dto.checkItems !== undefined)
    json.checkItems = dto.checkItems.map((item) =>
      inspectionCheckItemToJson(item)
    );
  if (dto.defects !== undefined)
    json.defects = dto.defects.map((defect) => inspectionDefectRequestToJson(defect));
}

/**
 * Serializes a {@link CreateInspectionRequest} into the backend request body.
 *
 * @param dto - The create request to serialize.
 * @returns A plain object matching `CreateInspectionRequest`.
 */
export function createInspectionToJson(
  dto: CreateInspectionRequest
): Record<string, unknown> {
  const json: Record<string, unknown> = {};
  inspectionCommonToJson(dto, json);
  return json;
}

/**
 * Serializes an {@link UpdateInspectionRequest} into the backend request body.
 *
 * @param dto - The update request to serialize.
 * @returns A plain object matching `UpdateInspectionRequest`.
 */
export function updateInspectionToJson(
  dto: UpdateInspectionRequest
): Record<string, unknown> {
  const json: Record<string, unknown> = {
    status: dto.status,
  };
  if (dto.result !== undefined) json.result = dto.result;
  if (dto.version !== undefined) json.version = dto.version;
  inspectionCommonToJson(dto, json);
  return json;
}

/** The problem title the backend puts on a save made from an out-of-date copy. */
export const INSPECTION_CHANGED_TITLE = 'Inspection Changed';

/**
 * The backend's refusal of a save whose `version` is no longer current:
 * someone else saved the inspection after this copy was read. Reload it and
 * apply the change again; do not resend automatically.
 */
export interface InspectionChanged {
  /** The sentence the backend wrote. */
  message: string;
  inspectionId?: string;
  inspectionNumber?: string;
  /** The version the refused request carried. */
  sentVersion?: number;
  /** The version now stored, when the backend knew it. */
  currentVersion?: number;
}

/**
 * Reads the stale-copy refusal out of a failed save, or returns undefined for
 * any other error. Duck-typed on `status` and `body`, like
 * {@link readChecklistIncomplete}.
 */
export function readInspectionChanged(
  error: unknown
): InspectionChanged | undefined {
  if (error === null || typeof error !== 'object') return undefined;
  const { status, body, message } = error as {
    status?: unknown;
    body?: unknown;
    message?: unknown;
  };
  if (status !== 409 || body === null || typeof body !== 'object')
    return undefined;
  const raw = body as Record<string, unknown>;
  if (raw.title !== INSPECTION_CHANGED_TITLE) return undefined;
  const num = (v: unknown) => (typeof v === 'number' ? v : undefined);
  return {
    message:
      typeof raw.message === 'string'
        ? raw.message
        : typeof raw.detail === 'string'
          ? raw.detail
          : typeof message === 'string'
            ? message
            : '',
    inspectionId:
      typeof raw.inspectionId === 'string' ? raw.inspectionId : undefined,
    inspectionNumber:
      typeof raw.inspectionNumber === 'string'
        ? raw.inspectionNumber
        : undefined,
    sentVersion: num(raw.sentVersion),
    currentVersion: num(raw.currentVersion),
  };
}

/**
 * One check point recorded on its own. Every field is optional; an omitted
 * field keeps its stored value and an empty string clears `remarks` or
 * `measurement`. Leave `version` out so two inspectors on different check
 * points never clash.
 */
export interface RecordCheckItemRequest {
  status?: CheckItemStatus;
  remarks?: string;
  measurement?: string;
  version?: number;
}

/** Serializes a {@link RecordCheckItemRequest}, sending only the fields set. */
export function recordCheckItemToJson(
  req: RecordCheckItemRequest
): Record<string, unknown> {
  const json: Record<string, unknown> = {};
  if (req.status !== undefined) json.status = req.status;
  if (req.remarks !== undefined) json.remarks = req.remarks;
  if (req.measurement !== undefined) json.measurement = req.measurement;
  if (req.version !== undefined) json.version = req.version;
  return json;
}

/**
 * Photos uploaded through the inspection's photo presign call, to add to one
 * check point or defect: the `key` of each presigned upload once the file has
 * been PUT to its URL.
 */
export interface InspectionPhotosRequest {
  keys: string[];
  version?: number;
}

const InspectionSummarySchema = z.object({
  id: z.string().nullish(),
  inspectionNumber: nullableString,
  title: nullableString,
  type: opaque,
  category: opaque,
  trade: opaque,
  tradeId: nullableString,
  tradeName: nullableString,
  status: opaque,
  result: opaque,
  projectId: optionalNumericId,
  projectName: nullableString,
  location: nullableString,
  areaInspected: nullableString,
  scheduledDate: backendDate,
  scheduledTime: nullableString,
  inspectorId: unassignedNumericId,
  inspectorName: nullableString,
  contractorId: optionalNumericId,
  totalCheckPoints: nullableNumber,
  passedCheckPoints: nullableNumber,
  failedCheckPoints: nullableNumber,
  defectsFound: nullableNumber,
  origin: opaque,
  riskLevel: opaque,
  spatialNodeId: nullableString,
  createdAt: backendDate,
  updatedAt: backendDate,
});

/**
 * An inspection as a list row: its scalar fields and counts, with the project
 * and inspector named, and no check items or defects. Read the inspection by
 * id for those.
 */
export interface InspectionSummary {
  id: string;
  inspectionNumber: string;
  title: string;
  type: InspectionType;
  category: InspectionCategory;
  trade?: InspectionTrade;
  tradeId?: string;
  tradeName?: string;
  status: InspectionStatus;
  result?: InspectionResult;
  projectId?: number;
  projectName?: string;
  location?: string;
  areaInspected?: string;
  scheduledDate?: string;
  scheduledTime?: string;
  inspectorId: number | null;
  inspectorName?: string;
  contractorId?: number;
  totalCheckPoints: number;
  passedCheckPoints: number;
  failedCheckPoints: number;
  defectsFound: number;
  origin: InspectionOrigin;
  riskLevel?: ComplianceRiskLevel;
  spatialNodeId?: string;
  createdAt?: string;
  updatedAt?: string;
}

/** Parses one row of `GET /inspections/summary`. */
export function parseInspectionSummary(json: unknown): InspectionSummary {
  const raw = InspectionSummarySchema.parse(json);
  const type = parseInspectionType(raw.type);
  return {
    id: parseUuid(raw.id, 'parseInspectionSummary.id'),
    inspectionNumber: raw.inspectionNumber ?? '',
    title: raw.title ?? '',
    type,
    category: parseInspectionCategory(raw.category, type),
    trade: parseInspectionTrade(raw.trade),
    tradeId: raw.tradeId ?? undefined,
    tradeName: raw.tradeName ?? undefined,
    status: parseInspectionStatus(raw.status),
    result: parseInspectionResult(raw.result),
    projectId: raw.projectId ?? undefined,
    projectName: raw.projectName ?? undefined,
    location: raw.location ?? undefined,
    areaInspected: raw.areaInspected ?? undefined,
    scheduledDate: raw.scheduledDate ?? undefined,
    scheduledTime: raw.scheduledTime ?? undefined,
    inspectorId: raw.inspectorId || null,
    inspectorName: raw.inspectorName ?? undefined,
    contractorId: raw.contractorId ?? undefined,
    totalCheckPoints: raw.totalCheckPoints ?? 0,
    passedCheckPoints: raw.passedCheckPoints ?? 0,
    failedCheckPoints: raw.failedCheckPoints ?? 0,
    defectsFound: raw.defectsFound ?? 0,
    origin: parseInspectionOrigin(raw.origin),
    riskLevel: parseComplianceRiskLevel(raw.riskLevel),
    spatialNodeId: raw.spatialNodeId ?? undefined,
    createdAt: raw.createdAt ?? undefined,
    updatedAt: raw.updatedAt ?? undefined,
  };
}
