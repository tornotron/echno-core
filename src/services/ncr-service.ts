/**
 * @module ncr-service
 *
 * Typed client for the non-conformance-report endpoints (`/ncrs/web`, resolved
 * against the `/api/v1` base).
 *
 * Endpoint audit (response DTO label → classification):
 * - `POST /ncrs/web`                                 → `NcrDto` (full)
 * - `GET  /ncrs/web/{id}`                            → `NcrDto` (query)
 * - `GET  /ncrs/web`                                 → `Page<NcrDto>` (list)
 * - `POST /ncrs/web/{id}/assign`                     → `NcrDto` (full)
 * - `POST /ncrs/web/{id}/corrective-action-complete` → `NcrDto` (full)
 * - `POST /ncrs/web/{id}/verify`                     → `NcrDto` (full)
 * - `POST /ncrs/web/{id}/reject`                     → `NcrDto` (full)
 * - `POST /ncrs/web/{id}/reopen`                     → `NcrDto` (full)
 * - `POST /ncrs/web/{id}/close`                      → `NcrDto` (full)
 *
 * There is one method per lifecycle transition rather than an update that takes
 * a status, because that is how the backend is built: it refuses any move its
 * transition table does not allow, so a settable status field would only let a
 * caller construct a request that is certain to fail. `availableNcrActions`
 * says which are legal from a given state.
 *
 * The list endpoint returns a Spring `Page`; {@link getAll} unwraps `.content`
 * and parses each row, returning a plain `Ncr[]`.
 */

import { api, ApiError } from '../lib/api/api-client';
import { logger } from '../lib/logger';
import {
  AssignNcrRequest,
  assignNcrToJson,
  CreateNcrRequest,
  createNcrToJson,
  Ncr,
  NcrRemarksRequest,
  ncrRemarksToJson,
  parseNcr,
  VerifyNcrRequest,
  verifyNcrToJson,
  NcrStats,
  parseNcrStats,
} from '../types/inspection';
import { readPageMeta, readAllPages } from '../lib/utils/page';
import { safeParse } from '../lib/utils/safe-parse';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ApiResponse = any;

const BASE = '/ncrs/web';

/** Optional filters for the NCR list. */
export interface NcrListParams {
  /**
   * Restrict to the reports whose inspection belongs to one project. A report
   * carries no project of its own, so the backend answers this through the
   * inspection, the same way each row's `projectId` is filled.
   */
  projectId?: number;
  /** Restrict to the reports raised against one inspection (UUID). */
  inspectionId?: string;
  /** Restrict to a discipline (wire value, `quality` or `safety`). */
  type?: string;
  /** Restrict to a lifecycle state (hyphenated wire value, e.g. `reopened`). */
  status?: string;
  /** Restrict to the reports one engineer is accountable for. */
  siteEngineerId?: number;
  /**
   * Restrict to the reports one person raised.
   *
   * An **employee** id, not a user id. The backend writes the column from
   * `NcrService.currentEmployeeId()`, which resolves the session user through
   * `findByUserIdAndOrganizationId`, so this takes the same value
   * `siteEngineerId` does and the same value the employee directory hands out.
   * The two sequences run in lockstep on a fresh database, so passing a user
   * id here names a different person only once they have diverged.
   */
  raisedById?: number;
  /**
   * Restrict to the reports one person accepted at the verify step. An
   * **employee** id, from the same source as `raisedById`.
   */
  verifiedById?: number;
  /**
   * Restrict to the reports one person closed. An **employee** id, from the
   * same source as `raisedById`. Distinct from whoever verified the work.
   */
  closedById?: number;
  /**
   * `true` returns the punch list: every report that is not yet closed, whatever
   * stage it has reached. Distinct from filtering on `status`, which would need
   * six separate calls to express the same thing.
   */
  open?: boolean;
  /** Case-insensitive match on the NCR number or title. */
  search?: string;
  /** Zero-based page number. */
  page?: number;
  /** Page size. */
  size?: number;
}

/** Safely parse an NCR, converting parse failures into a 422 ApiError. */
function safeParseNcr(data: ApiResponse): Ncr {
  try {
    return parseNcr(data);
  } catch (error) {
    logger.error('Failed to parse NCR data:', error);
    throw new ApiError('Failed to process NCR data. Please try again.', 422);
  }
}

/**
 * Unwraps a Spring `Page<NcrDto>` (or a bare array) into parsed rows. Logs a
 * warning and returns `[]` for any other shape so a partial outage does not
 * break consumers, matching the inspection list.
 */
function safeParseNcrs(data: ApiResponse): Ncr[] {
  const items: unknown[] = Array.isArray(data)
    ? data
    : Array.isArray(data?.content)
      ? data.content
      : [];
  if (!Array.isArray(data) && !Array.isArray(data?.content)) {
    logger.warn('NCRs API returned unexpected format:', {
      type: typeof data,
      keys: data ? Object.keys(data) : null,
    });
    return [];
  }
  try {
    return items.map((item) => parseNcr(item));
  } catch (error) {
    logger.error('Failed to parse NCRs data:', error);
    throw new ApiError('Failed to process NCRs data. Please try again.', 422);
  }
}

/** Builds the query object, omitting every filter the caller left unset. */
function toQuery(
  params: NcrListParams
): Record<string, string | number | boolean> {
  const query: Record<string, string | number | boolean> = {};
  if (params.projectId !== undefined) query.projectId = params.projectId;
  if (params.inspectionId !== undefined) query.inspectionId = params.inspectionId;
  if (params.type !== undefined) query.type = params.type;
  if (params.status !== undefined) query.status = params.status;
  if (params.siteEngineerId !== undefined)
    query.siteEngineerId = params.siteEngineerId;
  if (params.raisedById !== undefined) query.raisedById = params.raisedById;
  if (params.verifiedById !== undefined) query.verifiedById = params.verifiedById;
  if (params.closedById !== undefined) query.closedById = params.closedById;
  if (params.open !== undefined) query.open = params.open;
  if (params.search !== undefined && params.search.trim() !== '')
    query.search = params.search.trim();
  if (params.page !== undefined) query.page = params.page;
  if (params.size !== undefined) query.size = params.size;
  return query;
}

/**
 * Filters for the NCR figures: the register's filters without `status`,
 * `open` and paging, which the figures break down by or have no use for, plus
 * the category of the inspection a report was raised against and a period on
 * the date it was raised.
 */
export interface NcrStatsParams
  extends Omit<NcrListParams, 'status' | 'open' | 'page' | 'size'> {
  /** Category of the inspection each report was raised against (e.g. `qa-qc`). */
  category?: string;
  /** Earliest raised date, inclusive (`yyyy-MM-dd`), in the sites' zone. */
  from?: string;
  /** Latest raised date, inclusive (`yyyy-MM-dd`), in the sites' zone. */
  to?: string;
  /** Count only the reports assigned to the caller as site engineer. */
  mine?: boolean;
}

/** NCR Service — non-conformance reports and their sign-off workflow. */
/** One page of NCRs, with the totals a pager needs. */
export interface PagedNcrs {
  /** The NCRs on this page. */
  content: Ncr[];
  /** NCRs across all pages, after the filters. */
  totalElements: number;
  /** Number of pages at this page size. */
  totalPages: number;
  /** 0-based page index. */
  number: number;
  /**
   * Whether a page follows this one, from `totalPages`. Set by every
   * parser in this library; optional so a page built by hand still fits.
   */
  hasMore?: boolean;
  /** Page size. */
  size: number;
}

export const ncrService = {
  /**
   * Fetches the headline figures for every NCR the caller can see.
   *
   * `GET /ncrs/web/stats` → `NcrStatsDto`, counted on the server over the
   * same filters and project reach as the register. With both `from` and
   * `to`, the figures of the period of equal length just before come back as
   * `previousPeriod`.
   *
   * @param params - The register's filters, plus `category`, `from` and `to`.
   * @returns The {@link NcrStats}.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async getStats(params: NcrStatsParams = {}): Promise<NcrStats> {
    const query = toQuery(params);
    if (params.category !== undefined) query.category = params.category;
    if (params.from !== undefined) query.from = params.from;
    if (params.to !== undefined) query.to = params.to;
    if (params.mine) query.mine = true;
    const data = await api.get<ApiResponse>(`${BASE}/stats`, query);
    return safeParse(data, parseNcrStats, 'NCR figures');
  },

  /**
   * Lists non-conformance reports, optionally filtered.
   *
   * `GET /ncrs/web` → `Page<NcrDto>`. The Spring page envelope is unwrapped to a
   * plain array of parsed rows.
   *
   * @param params - Optional filters; `open: true` returns the punch list.
   * @returns The parsed {@link Ncr} rows.
   * @throws {ApiError} On non-2xx responses or if a row fails to parse.
   */
  async getAll(params: NcrListParams = {}): Promise<Ncr[]> {
    const data =
      params.page === undefined && params.size === undefined
        ? await readAllPages((page, size) =>
            api.get<ApiResponse>(BASE, { ...toQuery(params), page, size })
          )
        : await api.get<ApiResponse>(BASE, toQuery(params));
    return safeParseNcrs(data as ApiResponse);
  },

  /**
   * One page of NCRs with its totals, for a paged register that searches and
   * filters on the server.
   *
   * `GET /ncrs/web` → `Page<NcrDto>`. The page index is read from `page` and
   * falls back to Spring's `number`, so a later envelope that renames it keeps
   * working.
   *
   * @param params - The list filters plus the 0-based `page` and its `size`.
   * @returns The parsed NCRs and the page totals.
   * @throws {ApiError} On non-2xx responses or if a row fails to parse.
   */
  async getPage(params: NcrListParams = {}): Promise<PagedNcrs> {
    const data = await api.get<ApiResponse>(BASE, toQuery(params));
    const content = safeParseNcrs(data);
    return {
      content,
      ...readPageMeta(data, content.length, {
        page: params.page,
        size: params.size,
      }),
    };
  },

  /**
   * Fetches a single report by id.
   *
   * `GET /ncrs/web/{id}`
   *
   * @param id - UUID of the report.
   * @returns The {@link Ncr}.
   * @throws {ApiError} On non-2xx responses or if the response fails to parse.
   */
  async getById(id: string): Promise<Ncr> {
    const data = await api.get<ApiResponse>(`${BASE}/${id}`);
    return safeParseNcr(data);
  },

  /**
   * Raises a report against an inspection.
   *
   * `POST /ncrs/web` → `NcrDto` (full). The number, the type and the raiser are
   * set server-side; naming a site engineer here moves the report straight to
   * assigned.
   *
   * @param req - Report fields ({@link CreateNcrRequest}).
   * @returns The created {@link Ncr}.
   * @throws {ApiError} On non-2xx responses or if the response fails to parse.
   */
  async create(req: CreateNcrRequest): Promise<Ncr> {
    const data = await api.post<ApiResponse>(BASE, createNcrToJson(req));
    return safeParseNcr(data);
  },

  /**
   * Hands the corrective work to a site engineer, or moves it to a different
   * one.
   *
   * `POST /ncrs/web/{id}/assign` → `NcrDto` (full). Allowed from open, rejected
   * and reopened.
   *
   * @param id - UUID of the report.
   * @param req - The engineer and the due date ({@link AssignNcrRequest}).
   * @returns The updated {@link Ncr}.
   * @throws {ApiError} On non-2xx responses or if the response fails to parse.
   */
  async assign(id: string, req: AssignNcrRequest): Promise<Ncr> {
    const data = await api.post<ApiResponse>(
      `${BASE}/${id}/assign`,
      assignNcrToJson(req)
    );
    return safeParseNcr(data);
  },

  /**
   * Records that the corrective work has been carried out, which puts the report
   * up for re-inspection.
   *
   * `POST /ncrs/web/{id}/corrective-action-complete` → `NcrDto` (full).
   *
   * @param id - UUID of the report.
   * @param req - What was done. Optional; every note on the lifecycle is.
   * @returns The updated {@link Ncr}.
   * @throws {ApiError} On non-2xx responses or if the response fails to parse.
   */
  async completeCorrectiveAction(
    id: string,
    req?: NcrRemarksRequest
  ): Promise<Ncr> {
    const data = await api.post<ApiResponse>(
      `${BASE}/${id}/corrective-action-complete`,
      ncrRemarksToJson(req)
    );
    return safeParseNcr(data);
  },

  /**
   * Accepts the corrective work after re-inspection.
   *
   * `POST /ncrs/web/{id}/verify` → `NcrDto` (full). Verification is not closure:
   * closing is a separate, role-gated act.
   *
   * Naming a passed reinspection in `req.reinspectionId` ties the acceptance
   * to that re-check; the backend answers 400 when the attempt is another
   * NCR's or has not passed.
   *
   * @param id - UUID of the report.
   * @param req - The verifier's note and the reinspection it rests on. Optional.
   * @returns The updated {@link Ncr}.
   * @throws {ApiError} On non-2xx responses or if the response fails to parse.
   */
  async verify(id: string, req?: VerifyNcrRequest): Promise<Ncr> {
    const data = await api.post<ApiResponse>(
      `${BASE}/${id}/verify`,
      verifyNcrToJson(req)
    );
    return safeParseNcr(data);
  },

  /**
   * Sends work that was declared complete back to the assignee.
   *
   * `POST /ncrs/web/{id}/reject` → `NcrDto` (full). The report returns to the
   * engineer who owns it, not to whoever raised it.
   *
   * @param id - UUID of the report.
   * @param req - Why the work was not accepted. Optional.
   * @returns The updated {@link Ncr}.
   * @throws {ApiError} On non-2xx responses or if the response fails to parse.
   */
  async reject(id: string, req?: NcrRemarksRequest): Promise<Ncr> {
    const data = await api.post<ApiResponse>(
      `${BASE}/${id}/reject`,
      ncrRemarksToJson(req)
    );
    return safeParseNcr(data);
  },

  /**
   * Reopens a verified or closed report because the same non-conformance has
   * been found again.
   *
   * `POST /ncrs/web/{id}/reopen` → `NcrDto` (full). Deliberately not a second
   * report: the history of the first one is the evidence that it recurred.
   *
   * @param id - UUID of the report.
   * @param req - Why it was reopened. Optional.
   * @returns The updated {@link Ncr}.
   * @throws {ApiError} On non-2xx responses or if the response fails to parse.
   */
  async reopen(id: string, req?: NcrRemarksRequest): Promise<Ncr> {
    const data = await api.post<ApiResponse>(
      `${BASE}/${id}/reopen`,
      ncrRemarksToJson(req)
    );
    return safeParseNcr(data);
  },

  /**
   * Closes a verified report.
   *
   * `POST /ncrs/web/{id}/close` → `NcrDto` (full). Takes no body. Who may call
   * it depends on the report's type: a quality report is closed by a QA
   * engineer, a safety one by a safety officer.
   *
   * @param id - UUID of the report.
   * @returns The updated {@link Ncr}.
   * @throws {ApiError} On non-2xx responses or if the response fails to parse.
   */
  async close(id: string): Promise<Ncr> {
    const data = await api.post<ApiResponse>(`${BASE}/${id}/close`, {});
    return safeParseNcr(data);
  },
};
