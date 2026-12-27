/**
 * @module issue-service
 *
 * Typed client for the issue-management backend endpoints under
 * `/issues/web`. Wraps `api.*` calls and parses raw JSON into strongly-
 * typed {@link Issue} domain objects.
 *
 * All exported functions throw {@link ApiError} on non-2xx responses or
 * when the response payload fails parsing.
 */
import { api, ApiError } from '../lib/api/api-client';
import { logger } from '../lib/logger';
import { Issue, parseIssue, IssueFiles } from '../types/issue';
import {
  CreateIssueRequest,
  createIssueToJson,
} from '../types/issue/issue-create';
import {
  UpdateIssueRequest,
  updateIssueToJson,
} from '../types/issue/issue-update';
import { readPageMeta, readAllPages } from '../lib/utils/page';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ApiResponse = any;

/**
 * Backend response shape audit:
 *
 *   GET    /issues/web                        → IssueDto[]        (full)
 *   GET    /issues/web/{id}                   → IssueDto          (full)
 *   GET    /issues/web/project/{projectId}    → IssueDto[]        (full)
 *   GET    /issues/web/task-id/{taskId}        → IssueDto[]        (full)
 *   POST   /issues/web        (multipart)     → IssueSimpleDto    (partial — comments, attachments, taskName may be absent)
 *   PATCH  /issues/web/{id}   (multipart)     → IssueSimpleDto    (partial — same as POST)
 *   DELETE /issues/web/{id}                   → ApiResponse       (ack only)
 *
 * `create` and `update` parse an `IssueSimpleDto` with {@link parseIssue},
 * which tolerates missing fields by setting them to undefined. The
 * returned `Issue` therefore may lack `comments`, `attachments`, and
 * `taskName`. Mutation hooks must NEVER overwrite the cached detail
 * entry with this response — use {@link mergePreservingNested} from
 * `lib/query/cache-merge` with the constant `ISSUE_NESTED_KEYS` and
 * invalidate the detail key to refetch the full object.
 */

/**
 * Parses a single issue payload, wrapping parser failures in
 * {@link ApiError} so callers receive a uniform error shape.
 *
 * @param data - The raw JSON object from the backend.
 * @returns The parsed {@link Issue}.
 * @throws {ApiError} When parsing fails (HTTP 422).
 */
function safeParseIssue(data: ApiResponse): Issue {
  try {
    return parseIssue(data);
  } catch (error) {
    logger.error('Failed to parse issue data:', error);
    throw new ApiError('Failed to process issue data. Please try again.', 422);
  }
}

/**
 * Parses an array of issue payloads. Throws if the backend returns a
 * non-array, since downstream consumers assume an iterable shape.
 *
 * @param data - The raw JSON array from the backend.
 * @returns An array of parsed {@link Issue} objects.
 * @throws {ApiError} When the payload is not an array or any item fails
 *   parsing (HTTP 422).
 */
function safeParseIssues(data: ApiResponse[]): Issue[] {
  if (!Array.isArray(data)) {
    logger.error(
      'Invalid issues payload: expected array, received:',
      `type=${typeof data}, isNull=${data === null}${
        typeof data === 'object' && data !== null
          ? `, keys=${Object.keys(data).slice(0, 5).join(',')}`
          : ''
      }`
    );
    throw new ApiError('Invalid issues payload: expected array.', 422);
  }
  try {
    return data.map((item) => parseIssue(item));
  } catch (error) {
    logger.error('Failed to parse issues data:', error);
    throw new ApiError('Failed to process issues data. Please try again.', 422);
  }
}

/**
 * A parsed page of issues, mirroring the Spring `Page<IssueDto>` envelope.
 */
export interface PagedIssue {
  /** The issues on this page. */
  content: Issue[];
  /** Total issues across all pages. */
  totalElements: number;
  /** Total number of pages. */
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

/** Filters shared by the paginated issue list and the issue stats endpoint. */
export interface IssueFilterParams {
  /** Restrict to a single project. */
  projectId?: number;
  /** Case-insensitive match on title, description, or creator name. */
  search?: string;
  /** An `IssueType` value (e.g. `'safety'`). */
  type?: string;
}

/** Paging + filter options for the paginated issue list. */
export interface IssuePageParams extends IssueFilterParams {
  /** 0-based page index. Defaults to 0 on the backend. */
  page?: number;
  /** Page size. Defaults to 10 on the backend. */
  size?: number;
  /** An `IssueStatus` value (e.g. `'open'`). Stats ignore this by design. */
  status?: string;
}

/** Options of the issue stats endpoint on top of the shared filters. */
export interface IssueStatsParams extends IssueFilterParams {
  /** Count only the issues assigned to the caller. */
  mine?: boolean;
}

/** Per-status issue counts for the dashboard, under the active filters. */
export interface IssueStats {
  /** Total matching issues across every status. */
  total: number;
  /** Count per `IssueStatus` name; every status is present, absent ones default to zero. */
  byStatus: Record<string, number>;
  /** Issues neither resolved nor closed, as the backend defines open. */
  open: number;
  /** Issues in the blocked status. */
  blocked: number;
  /**
   * Open issues per priority name; issues with no priority are not counted.
   * Absent from an older backend.
   */
  openByPriority?: Record<string, number>;
}

/**
 * Normalizes a Spring `Page<IssueDto>` body (or a bare array, for resilience)
 * into a {@link PagedIssue} so callers always receive page metadata.
 */
function safeParseIssuePage(
  data: ApiResponse,
  params: IssuePageParams
): PagedIssue {
  if (Array.isArray(data)) {
    const content = safeParseIssues(data);
    return {
      content,
      totalElements: content.length,
      totalPages: 1,
      number: 0,
      hasMore: false,
      size: params.size ?? content.length,
    };
  }
  const content = safeParseIssues(data?.content ?? []);
  return {
    content,
    ...readPageMeta(data, content.length, { size: params.size ?? 10 }),
  };
}

/**
 * Thin wrapper around the backend issue REST endpoints.
 */
export const issueService = {
  /**
   * Fetches every issue visible to the current user.
   *
   * `GET /issues/web/paginated`, page by page: the unpaged
   * `GET /issues/web` stops at 500 rows.
   *
   * @returns A resolved array of {@link Issue} objects.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async getAll(): Promise<Issue[]> {
    const data = (await readAllPages((page, size) =>
      api.get<ApiResponse>('/issues/web/paginated', {
        pageNo: page,
        pageSize: size,
      })
    )) as ApiResponse[];
    return safeParseIssues(data);
  },

  /**
   * Fetches one page of issues, newest first.
   *
   * `GET /issues/web/paginated` → `Page<IssueDto>`. The Spring page envelope is
   * normalized to {@link PagedIssue}, preserving the pagination metadata the
   * table needs. Use {@link getAll} where the full set is required (counts,
   * lookups).
   *
   * @param params - 0-based `page` and `size` (both optional).
   * @returns A {@link PagedIssue} page of issues.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async getPage(params: IssuePageParams = {}): Promise<PagedIssue> {
    const query: Record<string, string | number> = {};
    if (params.page !== undefined) query.pageNo = params.page;
    if (params.size !== undefined) query.pageSize = params.size;
    if (params.projectId !== undefined) query.projectId = params.projectId;
    if (params.search) query.search = params.search;
    if (params.status) query.status = params.status;
    if (params.type) query.type = params.type;
    const data = await api.get<ApiResponse>('/issues/web/paginated', query);
    return safeParseIssuePage(data, params);
  },

  /**
   * Fetches per-status issue counts for the dashboard cards.
   *
   * `GET /issues/web/stats` → `{ total, byStatus, open, blocked }` under the
   * same `projectId`/`search`/`type` filters as {@link getPage} (status
   * excluded, so the breakdown always spans every status). This keeps the
   * dashboard totals correct when the table only holds one page. `mine`
   * counts only the issues assigned to the caller.
   *
   * @param params - Optional `projectId` / `search` / `type` filters and `mine`.
   * @returns The {@link IssueStats} aggregate.
   * @throws {ApiError} On non-2xx response.
   */
  async getStats(params: IssueStatsParams = {}): Promise<IssueStats> {
    const query: Record<string, string | number | boolean> = {};
    if (params.projectId !== undefined) query.projectId = params.projectId;
    if (params.search) query.search = params.search;
    if (params.type) query.type = params.type;
    if (params.mine) query.mine = true;
    const data = await api.get<ApiResponse>('/issues/web/stats', query);
    const byStatus: Record<string, number> =
      data?.byStatus && typeof data.byStatus === 'object'
        ? (data.byStatus as Record<string, number>)
        : {};
    const count = (value: unknown, fallback: number) =>
      typeof value === 'number' ? value : fallback;
    // An older backend sent total and byStatus only; work the two counts out
    // from byStatus then, with the backend's own definition of open.
    const derivedOpen = Object.entries(byStatus)
      .filter(([status]) => status !== 'resolved' && status !== 'closed')
      .reduce((sum, [, n]) => sum + (typeof n === 'number' ? n : 0), 0);
    return {
      total: count(data?.total, 0),
      byStatus,
      open: count(data?.open, derivedOpen),
      blocked: count(data?.blocked, count(byStatus.blocked, 0)),
      openByPriority:
        data?.openByPriority && typeof data.openByPriority === 'object'
          ? (data.openByPriority as Record<string, number>)
          : undefined,
    };
  },

  /**
   * Fetches a single issue by ID.
   *
   * `GET /issues/web/{id}` → `IssueDto` (full).
   *
   * @param id - Surrogate ID of the issue.
   * @returns The resolved {@link Issue}.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async getById(id: number): Promise<Issue> {
    const data = await api.get<ApiResponse>(`/issues/web/${id}`);
    return safeParseIssue(data);
  },

  /**
   * Creates a new issue, optionally uploading attachments in the same
   * `multipart/form-data` round-trip.
   *
   * `POST /issues/web` → `IssueSimpleDto` (partial — `comments`,
   * `attachments`, and `taskName` may be absent on the response).
   *
   * When no files are supplied the payload used to carry `attachments: []`
   * so the multipart parser saw a deterministic shape. The parser never saw
   * it: the files are their own multipart part read from a `@RequestParam`,
   * and `IssueCreationDto` has no `attachments` field for the JSON key to
   * bind to.
   *
   * @param dto - The create request payload.
   * @param files - Optional file payload uploaded as multipart fields.
   * @returns The newly created {@link Issue}. Nested fields may be absent;
   *   mutation hooks invalidate the detail key after a successful create
   *   so the next observer pulls the canonical `IssueDto`.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async create(dto: CreateIssueRequest, files?: IssueFiles): Promise<Issue> {
    const payload = createIssueToJson(dto);
    const hasFiles = files?.attachments && files.attachments.length > 0;

    const data = await api.postMultipart<ApiResponse>(
      '/issues/web',
      payload,
      hasFiles ? { attachments: files!.attachments! } : undefined
    );
    return safeParseIssue(data);
  },

  /**
   * Updates an existing issue, optionally uploading new attachments in the
   * same `multipart/form-data` round-trip.
   *
   * `PATCH /issues/web/{id}` → `IssueSimpleDto` (partial — same shape as
   * `create`).
   *
   * When no files are supplied the payload used to carry `attachments: []`
   * for parser consistency. The partial-update handler switches over the
   * keys it was given and names `attachments` in the branch it drops, so
   * the key made no difference to the request either way.
   *
   * @param id - Surrogate ID of the issue to update.
   * @param dto - Fields to update; only set fields are sent.
   * @param files - Optional new files to attach.
   * @returns The updated {@link Issue}. Nested arrays from the response
   *   are absent; mutation hooks merge into cached state via
   *   {@link mergePreservingNested} and invalidate the detail key.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async update(
    id: number,
    dto: UpdateIssueRequest,
    files?: IssueFiles
  ): Promise<Issue> {
    const payload = updateIssueToJson(dto);
    const hasFiles = files?.attachments && files.attachments.length > 0;

    const data = await api.patchMultipart<ApiResponse>(
      `/issues/web/${id}`,
      payload,
      hasFiles ? { attachments: files!.attachments! } : undefined
    );
    return safeParseIssue(data);
  },

  /**
   * Fetches every issue belonging to a given project.
   *
   * `GET /issues/web/project/{projectId}` → page of `IssueDto` (full), every
   * page followed (echno-backend#918).
   *
   * @param projectId - Surrogate ID of the project.
   * @returns A resolved array of {@link Issue} objects.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async getByProjectId(projectId: number): Promise<Issue[]> {
    const data = (await readAllPages((page, size) =>
      api.get<ApiResponse>(`/issues/web/project/${projectId}`, { pageNo: page, pageSize: size })
    )) as ApiResponse[];
    return safeParseIssues(data);
  },

  /**
   * Fetches every issue belonging to a given task.
   *
   * `GET /issues/web/task-id/{taskId}` → page of `IssueDto` (full), every page
   * followed (echno-backend#918).
   *
   * @param taskId - Surrogate ID of the parent task.
   * @returns A resolved array of {@link Issue} objects.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async getByTaskId(taskId: number): Promise<Issue[]> {
    const data = (await readAllPages((page, size) =>
      api.get<ApiResponse>(`/issues/web/task-id/${taskId}`, { pageNo: page, pageSize: size })
    )) as ApiResponse[];
    return safeParseIssues(data);
  },

  /**
   * Deletes an issue by ID.
   *
   * `DELETE /issues/web/{id}` → `ApiResponse` (ack only — no body to parse).
   *
   * @param id - Surrogate ID of the issue to delete.
   * @returns A void promise that resolves on a successful ack.
   * @throws {ApiError} On non-2xx response.
   */
  async delete(id: number): Promise<void> {
    await api.delete(`/issues/web/${id}`);
  },
};
