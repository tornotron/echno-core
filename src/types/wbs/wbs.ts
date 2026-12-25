/**
 * @module wbs
 *
 * Domain types for a project's schedule: the WBS elements as schedule
 * activities (planned, actual and forecast dates, milestone flag,
 * responsible party, delay) and the dependency links between them, with
 * the request shapes and the parsers that turn raw payloads into them.
 *
 * The backend never moves a planned date on its own. A delay is recorded
 * as a forecast finish, and `delayDays` is worked out against the planned
 * finish (`endDate`). Dependencies are information: nothing is rescheduled
 * because of them.
 *
 * The parsers are non-strict: a field the backend adds later never breaks
 * this client.
 */

import { z } from 'zod';
import {
  backendDate,
  nullableBoolean,
  nullableNumber,
  nullableString,
} from '../../lib/validation/backend-schema';

/** Where an activity stands. */
export enum WbsStatus {
  NOT_STARTED = 'NOT_STARTED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  ON_HOLD = 'ON_HOLD',
  CANCELLED = 'CANCELLED',
}

/** How a successor is tied to its predecessor. */
export enum WbsDependencyType {
  /** Finish-to-start, the default. */
  FS = 'FS',
  /** Start-to-start. */
  SS = 'SS',
  /** Finish-to-finish. */
  FF = 'FF',
  /** Start-to-finish. */
  SF = 'SF',
}

/** One WBS element as a schedule row. Dates are ISO `YYYY-MM-DD`. */
export interface WbsActivity {
  id: number;
  wbsCode: string;
  title: string;
  description?: string;
  /** Depth in the tree, 0 for a root. */
  level: number;
  sortOrder: number;
  status: WbsStatus;
  /** Planned start. */
  startDate?: string;
  /** Planned finish: the agreed date a delay is measured against. */
  endDate?: string;
  actualStartDate?: string;
  actualEndDate?: string;
  /** Revised finish once the activity is known to be late. */
  forecastEndDate?: string;
  /** Percent complete, 0 to 100; rolled up from children on a parent. */
  progress: number;
  weight: number;
  budgetedCost: number;
  actualCost: number;
  /** A leaf is an activity progress is recorded against. */
  isLeaf: boolean;
  isMilestone: boolean;
  parentId?: number;
  projectId?: number;
  responsibleEmployeeId?: number;
  responsibleEmployeeName?: string;
  responsibleSubContractId?: number;
  responsibleSubContractorName?: string;
  /**
   * Schedule ID (such as `A010`) naming the activity in predecessor and
   * successor links; unique within the project.
   */
  scheduleId?: string;
  /** Work package carrying the cost: `OC` (owner's cost), `P1` (a sub-contract package). */
  workPackage?: string;
  /** Who does the work, as written on the client's WBS. */
  doneBy?: string;
  /**
   * Days behind the planned finish; 0 when on time, absent when there is
   * no planned finish.
   */
  delayDays?: number;
}

/** A link between two activities of one project. */
export interface WbsDependency {
  id: number;
  predecessorId: number;
  predecessorWbsCode: string;
  successorId: number;
  successorWbsCode: string;
  type: WbsDependencyType;
  /** Lag in days; negative for a lead. */
  lagDays: number;
}

/** A project's schedule in one read. */
export interface WbsSchedule {
  /** Every element, ordered by `wbsCode`. */
  activities: WbsActivity[];
  dependencies: WbsDependency[];
}

/** Body of `POST /project/{projectId}/wbs/web`. */
export interface CreateWbsActivityRequest {
  wbsCode: string;
  title: string;
  description?: string;
  parentId?: number;
  sortOrder?: number;
  startDate?: string;
  endDate?: string;
  budgetedCost?: number;
  weight?: number;
  isMilestone?: boolean;
  responsibleEmployeeId?: number;
  responsibleSubContractId?: number;
  /** Unique within the project; the backend answers 409 when it is taken. */
  scheduleId?: string;
  workPackage?: string;
  doneBy?: string;
}

/**
 * Body of `PUT /project/{projectId}/wbs/web/{elementId}`: a partial
 * update; only the fields present change.
 */
export interface UpdateWbsActivityRequest {
  title?: string;
  description?: string;
  status?: WbsStatus;
  startDate?: string;
  endDate?: string;
  actualStartDate?: string;
  actualEndDate?: string;
  forecastEndDate?: string;
  budgetedCost?: number;
  weight?: number;
  sortOrder?: number;
  isMilestone?: boolean;
  responsibleEmployeeId?: number;
  responsibleSubContractId?: number;
  /** An empty string clears it. */
  scheduleId?: string;
  /** An empty string clears it. */
  workPackage?: string;
  /** An empty string clears it. */
  doneBy?: string;
}

/** What importing one sheet row does. */
export enum WbsImportAction {
  /** No element has the row's WBS code; one is created. */
  CREATE = 'CREATE',
  /** An element has the code and a filled cell differs; those fields change. */
  UPDATE = 'UPDATE',
  /** An element has the code and every filled cell matches; nothing is written. */
  UNCHANGED = 'UNCHANGED',
}

/** One row of an imported WBS sheet, what importing it does, and its problems. */
export interface WbsImportRow {
  /** Row number in the sheet, counting from 1 as Excel does. */
  rowNumber: number;
  wbsCode?: string;
  /** Level from the sheet, 1 for a top-level element. */
  level?: number;
  title?: string;
  workPackage?: string;
  doneBy?: string;
  scheduleId?: string;
  budgetedCost?: number;
  /** The code the row goes under, from its own code; absent at the top level. */
  parentWbsCode?: string;
  action: WbsImportAction;
  /** Problems that stop the whole sheet from importing. */
  errors: string[];
  /** Notes that do not stop the import. */
  warnings: string[];
}

/**
 * The result of reading a WBS sheet. A preview writes nothing; an import
 * is refused whole while `errorCount` is above zero.
 */
export interface WbsImportPreview {
  sheetName?: string;
  rows: WbsImportRow[];
  /** Problems with the file as a whole, such as a missing header row. */
  fileErrors: string[];
  createCount: number;
  updateCount: number;
  unchangedCount: number;
  /** Rows with an error, plus one per file problem. */
  errorCount: number;
  /** Whether the rows were written; false on a preview. */
  applied: boolean;
}

/** Body of `POST /project/{projectId}/wbs/web/dependencies`. */
export interface CreateWbsDependencyRequest {
  predecessorId: number;
  successorId: number;
  /** Defaults to FS on the backend. */
  type?: WbsDependencyType;
  /** Defaults to 0. */
  lagDays?: number;
}

const id = z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]);
const optionalId = id.nullish();

const WbsActivitySchema = z.object({
  id,
  wbsCode: nullableString,
  title: nullableString,
  description: nullableString,
  level: nullableNumber,
  sortOrder: nullableNumber,
  status: nullableString,
  startDate: backendDate,
  endDate: backendDate,
  actualStartDate: backendDate,
  actualEndDate: backendDate,
  forecastEndDate: backendDate,
  progress: nullableNumber,
  weight: nullableNumber,
  budgetedCost: z.coerce.number().nullish(),
  actualCost: z.coerce.number().nullish(),
  isLeaf: nullableBoolean,
  isMilestone: nullableBoolean,
  parentId: optionalId,
  projectId: optionalId,
  responsibleEmployeeId: optionalId,
  responsibleEmployeeName: nullableString,
  responsibleSubContractId: optionalId,
  responsibleSubContractorName: nullableString,
  scheduleId: nullableString,
  workPackage: nullableString,
  doneBy: nullableString,
  delayDays: nullableNumber,
});

const WbsDependencySchema = z.object({
  id,
  predecessorId: id,
  predecessorWbsCode: nullableString,
  successorId: id,
  successorWbsCode: nullableString,
  type: nullableString,
  lagDays: nullableNumber,
});

const WbsScheduleSchema = z.object({
  activities: z.array(z.unknown()).nullish(),
  dependencies: z.array(z.unknown()).nullish(),
});

function parseStatus(raw: string | null | undefined): WbsStatus {
  return Object.values(WbsStatus).includes(raw as WbsStatus)
    ? (raw as WbsStatus)
    : WbsStatus.NOT_STARTED;
}

function parseDependencyType(raw: string | null | undefined): WbsDependencyType {
  return Object.values(WbsDependencyType).includes(raw as WbsDependencyType)
    ? (raw as WbsDependencyType)
    : WbsDependencyType.FS;
}

/**
 * Parses one WBS element. Only `id` is required; an unknown status reads
 * as not started.
 *
 * @throws {Error} If `id` is missing.
 */
export function parseWbsActivity(json: unknown): WbsActivity {
  const raw = WbsActivitySchema.parse(json);
  return {
    id: raw.id,
    wbsCode: raw.wbsCode ?? '',
    title: raw.title ?? '',
    description: raw.description ?? undefined,
    level: raw.level ?? 0,
    sortOrder: raw.sortOrder ?? 0,
    status: parseStatus(raw.status),
    startDate: raw.startDate ?? undefined,
    endDate: raw.endDate ?? undefined,
    actualStartDate: raw.actualStartDate ?? undefined,
    actualEndDate: raw.actualEndDate ?? undefined,
    forecastEndDate: raw.forecastEndDate ?? undefined,
    progress: raw.progress ?? 0,
    weight: raw.weight ?? 1,
    budgetedCost: raw.budgetedCost ?? 0,
    actualCost: raw.actualCost ?? 0,
    isLeaf: raw.isLeaf ?? true,
    isMilestone: raw.isMilestone ?? false,
    parentId: raw.parentId ?? undefined,
    projectId: raw.projectId ?? undefined,
    responsibleEmployeeId: raw.responsibleEmployeeId ?? undefined,
    responsibleEmployeeName: raw.responsibleEmployeeName ?? undefined,
    responsibleSubContractId: raw.responsibleSubContractId ?? undefined,
    responsibleSubContractorName: raw.responsibleSubContractorName ?? undefined,
    scheduleId: raw.scheduleId ?? undefined,
    workPackage: raw.workPackage ?? undefined,
    doneBy: raw.doneBy ?? undefined,
    delayDays: raw.delayDays ?? undefined,
  };
}

/**
 * Parses one dependency link. An unknown type reads as finish-to-start.
 *
 * @throws {Error} If an id is missing.
 */
export function parseWbsDependency(json: unknown): WbsDependency {
  const raw = WbsDependencySchema.parse(json);
  return {
    id: raw.id,
    predecessorId: raw.predecessorId,
    predecessorWbsCode: raw.predecessorWbsCode ?? '',
    successorId: raw.successorId,
    successorWbsCode: raw.successorWbsCode ?? '',
    type: parseDependencyType(raw.type),
    lagDays: raw.lagDays ?? 0,
  };
}

/** Parses the schedule read. A malformed row fails the whole parse. */
export function parseWbsSchedule(json: unknown): WbsSchedule {
  const raw = WbsScheduleSchema.parse(json);
  return {
    activities: (raw.activities ?? []).map(parseWbsActivity),
    dependencies: (raw.dependencies ?? []).map(parseWbsDependency),
  };
}

const stringList = z.array(z.string()).nullish();

const WbsImportRowSchema = z.object({
  rowNumber: z.coerce.number(),
  wbsCode: nullableString,
  level: nullableNumber,
  title: nullableString,
  workPackage: nullableString,
  doneBy: nullableString,
  scheduleId: nullableString,
  budgetedCost: z.coerce.number().nullish(),
  parentWbsCode: nullableString,
  action: nullableString,
  errors: stringList,
  warnings: stringList,
});

const WbsImportPreviewSchema = z.object({
  sheetName: nullableString,
  rows: z.array(z.unknown()).nullish(),
  fileErrors: stringList,
  createCount: nullableNumber,
  updateCount: nullableNumber,
  unchangedCount: nullableNumber,
  errorCount: nullableNumber,
  applied: nullableBoolean,
});

function parseImportAction(raw: string | null | undefined): WbsImportAction {
  return Object.values(WbsImportAction).includes(raw as WbsImportAction)
    ? (raw as WbsImportAction)
    : WbsImportAction.CREATE;
}

/**
 * Parses one row of a WBS import preview.
 *
 * @throws {Error} If `rowNumber` is missing.
 */
export function parseWbsImportRow(json: unknown): WbsImportRow {
  const raw = WbsImportRowSchema.parse(json);
  return {
    rowNumber: raw.rowNumber,
    wbsCode: raw.wbsCode ?? undefined,
    level: raw.level ?? undefined,
    title: raw.title ?? undefined,
    workPackage: raw.workPackage ?? undefined,
    doneBy: raw.doneBy ?? undefined,
    scheduleId: raw.scheduleId ?? undefined,
    budgetedCost: raw.budgetedCost ?? undefined,
    parentWbsCode: raw.parentWbsCode ?? undefined,
    action: parseImportAction(raw.action),
    errors: raw.errors ?? [],
    warnings: raw.warnings ?? [],
  };
}

/** Parses the answer to a WBS import or its preview. */
export function parseWbsImportPreview(json: unknown): WbsImportPreview {
  const raw = WbsImportPreviewSchema.parse(json);
  return {
    sheetName: raw.sheetName ?? undefined,
    rows: (raw.rows ?? []).map(parseWbsImportRow),
    fileErrors: raw.fileErrors ?? [],
    createCount: raw.createCount ?? 0,
    updateCount: raw.updateCount ?? 0,
    unchangedCount: raw.unchangedCount ?? 0,
    errorCount: raw.errorCount ?? 0,
    applied: raw.applied ?? false,
  };
}
