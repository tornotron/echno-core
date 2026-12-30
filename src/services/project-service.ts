/**
 * @module project-service
 *
 * Typed client for the project-management backend endpoints under
 * `/project/web`. Wraps `api.*` calls and parses raw JSON into
 * strongly-typed {@link Project} and {@link Employee} domain objects.
 *
 * All exported functions throw {@link ApiError} on non-2xx responses or
 * when the response payload fails parsing.
 */
import { api, ApiError } from '../lib/api/api-client';
import { logger } from '../lib/logger';
import { Project, parseProject } from '../types/project/project';
import {
  ProjectSummary,
  ProjectSummaryPage,
  parseProjectSummary,
} from '../types/project/project-summary';
import { Employee, parseEmployee } from '../types/employee';
import {
  CreateProjectRequest,
  createProjectToJson,
  UpdateProjectRequest,
  updateProjectToJson,
  ProjectFiles,
} from '../types/project';
import { readPageMeta, readAllPages } from '../lib/utils/page';
import { ProjectStats, parseProjectStats } from '../types/project/project-stats';
import { safeParse } from '../lib/utils/safe-parse';
import {
  ProjectActivity,
  parseProjectActivity,
} from '../types/project/project-activity';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ApiResponse = any;

/**
 * Backend response shape audit (per local-docs/backend-api-docs.md):
 *
 *   GET    /project/web                                       → ProjectDto[]      (full)
 *   GET    /project/web/summary?pageNo&pageSize&search        → Page<ProjectSummaryDto> (scalars + counts, no collections)
 *   GET    /project/web/{id}                                  → ProjectDto        (full)
 *   GET    /project/web/employees/{employeeId}                → ProjectDto[]      (full)
 *   POST   /project/web                                       → ProjectSimpleDto  (partial — no nested)
 *   PATCH  /project/web/{id}                                  → ProjectSimpleDto  (partial — no nested)
 *   DELETE /project/web/{id}                                  → ApiResponse      (ack only)
 *   POST   /project/web/{projectId}/employees/{employeeId}    → EmployeeDto      (the added Employee, not a Project)
 *   DELETE /project/web/{projectId}/employees/{employeeId}    → ApiResponse      (ack only)
 *   GET    /project/web/{projectId}/employees                 → EmployeeDto[]
 *
 * `create`, `createWithFiles`, `update`, `updateWithFiles` parse a
 * ProjectSimpleDto with `parseProject`, which tolerates missing fields by
 * setting them to undefined/empty. The returned Project therefore lacks
 * populated `attachments`, `members`, and `tasks`. Callers must NEVER overwrite
 * the cached detail entry with this response — use `mergePreservingNested`
 * from `@tornotron/echno-core` and invalidate the detail key to refetch the
 * full object.
 */
function safeParseProject(data: ApiResponse): Project {
  try {
    return parseProject(data);
  } catch (error) {
    logger.error('Failed to parse project data:', error);
    throw new ApiError(
      'Failed to process project data. Please try again.',
      422
    );
  }
}

function safeParseProjects(data: ApiResponse[]): Project[] {
  if (!Array.isArray(data)) return [];
  try {
    return data.map((item) => parseProject(item));
  } catch (error) {
    logger.error('Failed to parse projects data:', error);
    throw new ApiError(
      'Failed to process projects data. Please try again.',
      422
    );
  }
}

function safeParseProjectSummaries(data: ApiResponse[]): ProjectSummary[] {
  if (!Array.isArray(data)) return [];
  try {
    return data.map((item) => parseProjectSummary(item));
  } catch (error) {
    logger.error('Failed to parse project summaries:', error);
    throw new ApiError(
      'Failed to process projects data. Please try again.',
      422
    );
  }
}

/**
 * Normalizes a Spring `Page<ProjectSummaryDto>` body (or a bare array, for
 * resilience) into a {@link ProjectSummaryPage}.
 */
function safeParseProjectSummaryPage(
  data: ApiResponse,
  size: number
): ProjectSummaryPage {
  if (Array.isArray(data)) {
    const content = safeParseProjectSummaries(data);
    return {
      content,
      totalElements: content.length,
      totalPages: 1,
      number: 0,
      hasMore: false,
      size,
    };
  }
  const content = safeParseProjectSummaries(data?.content ?? []);
  return {
    content,
    ...readPageMeta(data, content.length, { size }),
  };
}

function safeParseEmployees(data: ApiResponse[]): Employee[] {
  if (!Array.isArray(data)) return [];
  try {
    return data.map((item) => parseEmployee(item));
  } catch (error) {
    logger.error('Failed to parse employees data:', error);
    throw new ApiError(
      'Failed to process employees data. Please try again.',
      422
    );
  }
}

export const projectService = {
  /**
   * Fetches every project visible to the current user.
   *
   * `GET /project/web/paginated`, page by page: the unpaged
   * `GET /project/web` stops at 500 rows.
   *
   * @returns A resolved array of {@link Project} objects.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async getAll(): Promise<Project[]> {
    const data = (await readAllPages((page, size) =>
      api.get<ApiResponse>('/project/web/paginated', {
        pageNo: page,
        pageSize: size,
      })
    )) as ApiResponse[];
    return safeParseProjects(data);
  },

  /**
   * Fetches a page of project summaries.
   *
   * `GET /project/web/summary` → `Page<ProjectSummaryDto>`: every scalar of
   * the full DTO plus `memberCount` and `taskCount`, none of the
   * collections. The backend reads progress and both counts for the whole
   * page in one aggregate, so a list of a hundred projects costs a page
   * read and one grouped query however deep their task graphs are. Use it
   * for the all-projects grid; a screen that needs the team or the tasks
   * themselves stays on `getAll` or `getById`.
   *
   * @param params.pageNo - Zero-based page index. Defaults to `0`.
   * @param params.pageSize - Rows per page, at most 500. Defaults to `20`.
   * @param params.search - Case-insensitive match on the project name.
   * @returns The resolved {@link ProjectSummaryPage}.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async getSummaries(
    params: {
      pageNo?: number;
      pageSize?: number;
      search?: string;
      /** Only projects in this status. */
      status?: string;
    } = {}
  ): Promise<ProjectSummaryPage> {
    const pageNo = params.pageNo ?? 0;
    const pageSize = params.pageSize ?? 20;
    const query: Record<string, string | number> = { pageNo, pageSize };
    if (params.search) query.search = params.search;
    if (params.status) query.status = params.status;
    const data = await api.get<ApiResponse>('/project/web/summary', query);
    return safeParseProjectSummaryPage(data, pageSize);
  },

  /**
   * Fetches the headline figures for every project the caller can see.
   *
   * `GET /project/web/stats` → `ProjectStatsDto`, counted on the server over
   * the same search and access filter as {@link getSummaries}, so the figures
   * cover every project rather than the rows a page holds.
   *
   * @param params.search - Case-insensitive match on the project name.
   * @returns The {@link ProjectStats}.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async getStats(params: { search?: string } = {}): Promise<ProjectStats> {
    const query: Record<string, string> = {};
    if (params.search) query.search = params.search;
    const data = await api.get<ApiResponse>('/project/web/stats', query);
    return safeParse(data, parseProjectStats, 'project figures');
  },

  /**
   * Fetches projects started and completed by month of a year, or by week of
   * a month.
   *
   * `GET /project/web/stats/activity`, counted on the server.
   *
   * @param params.year - Defaults to the current year.
   * @param params.month - 1 to 12, for weekly figures of that month.
   * @returns The {@link ProjectActivity}.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async getActivity(
    params: { year?: number; month?: number; search?: string } = {}
  ): Promise<ProjectActivity> {
    const query: Record<string, string | number> = {};
    if (params.year !== undefined) query.year = params.year;
    if (params.month !== undefined) query.month = params.month;
    if (params.search) query.search = params.search;
    const data = await api.get<ApiResponse>(
      '/project/web/stats/activity',
      query
    );
    return safeParse(data, parseProjectActivity, 'project activity');
  },

  /**
   * Fetches a single project by ID.
   *
   * `GET /project/web/{id}` → `ProjectDto` (full).
   *
   * @param id - Surrogate ID of the project.
   * @returns The resolved {@link Project}.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async getById(id: number): Promise<Project> {
    const data = await api.get<ApiResponse>(`/project/web/${id}`);
    return safeParseProject(data);
  },

  /**
   * Fetches every project of the caller's tenant, as {@link getAll} does.
   *
   * The backend takes the organization from the session and publishes no
   * per-organization route, so `organizationId` is not sent and does not
   * filter the result.
   *
   * @deprecated Use {@link projectService.getAll}.
   * @param _organizationId - Ignored.
   * @returns A resolved array of {@link Project} objects.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async getByOrganization(_organizationId: number): Promise<Project[]> {
    return projectService.getAll();
  },

  /**
   * Creates a new project without file uploads.
   *
   * `POST /project/web` → `ProjectSimpleDto` (partial — `attachments`,
   * `members`, and `tasks` absent).
   *
   * @param dto - Domain create request.
   * @returns The created {@link Project}. Nested arrays are empty;
   *   callers that already cache project detail must refetch or merge.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async create(dto: CreateProjectRequest): Promise<Project> {
    const data = await api.post<ApiResponse>(
      '/project/web',
      createProjectToJson(dto)
    );
    return safeParseProject(data);
  },

  /**
   * Creates a new project with attachment uploads in a single multipart
   * request.
   *
   * `POST /project/web` (multipart) → `ProjectSimpleDto` (partial).
   *
   * The files travel as their own multipart part and the controller reads
   * them from a `@RequestParam`, so the JSON body never speaks about them.
   * This used to add an empty `attachments` key when there was nothing to
   * upload, on the stated grounds that it told the backend so; it did not,
   * because `ProjectCreationDto` has no such field and the value was
   * dropped on binding.
   *
   * @param dto - Domain create request.
   * @param files - Files to upload alongside the request.
   * @returns The created {@link Project} with empty nested arrays.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async createWithFiles(
    dto: CreateProjectRequest,
    files: ProjectFiles
  ): Promise<Project> {
    const payload = createProjectToJson(dto);
    const hasFiles = files.attachments && files.attachments.length > 0;
    const data = await api.postMultipart<ApiResponse>(
      '/project/web',
      payload,
      hasFiles ? { attachments: files.attachments! } : undefined
    );
    return safeParseProject(data);
  },

  /**
   * Updates an existing project.
   *
   * `PATCH /project/web/{id}` → `ProjectSimpleDto` (partial — `attachments`,
   * `members`, and `tasks` absent).
   *
   * @param id - Surrogate ID of the project.
   * @param dto - Fields to update; only set fields are transmitted.
   * @returns The updated {@link Project} with empty nested arrays —
   *   callers must merge into cached state instead of overwriting.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async update(id: number, dto: UpdateProjectRequest): Promise<Project> {
    const data = await api.patch<ApiResponse>(
      `/project/web/${id}`,
      updateProjectToJson(dto)
    );
    return safeParseProject(data);
  },

  /**
   * Updates an existing project with attachment uploads in a single
   * multipart request.
   *
   * `PATCH /project/web/{id}` (multipart) → `ProjectSimpleDto` (partial).
   *
   * An empty `attachments` key used to be added when there was nothing to
   * upload, on the stated grounds that it separated "no upload" from
   * "untouched". It never did: the partial-update handler switches over
   * the keys it was given and names `attachments` in the branch it drops,
   * so the two cases were always the same request.
   *
   * @param id - Surrogate ID of the project.
   * @param dto - Fields to update.
   * @param files - Files to upload alongside the request.
   * @returns The updated {@link Project} with empty nested arrays.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async updateWithFiles(
    id: number,
    dto: UpdateProjectRequest,
    files: ProjectFiles
  ): Promise<Project> {
    const payload = updateProjectToJson(dto);
    const hasFiles = files.attachments && files.attachments.length > 0;
    const data = await api.patchMultipart<ApiResponse>(
      `/project/web/${id}`,
      payload,
      hasFiles ? { attachments: files.attachments! } : undefined
    );
    return safeParseProject(data);
  },

  /**
   * Deletes a project.
   *
   * `DELETE /project/web/{id}` → `ApiResponse` (ack only).
   *
   * @param id - Surrogate ID of the project.
   * @returns Resolves once the server acknowledges the deletion.
   * @throws {ApiError} On non-2xx response.
   */
  async delete(id: number): Promise<void> {
    await api.delete(`/project/web/${id}`);
  },

  /**
   * Adds an employee to a project's member list.
   *
   * `POST /project/web/{projectId}/employees/{employeeId}` → backend returns
   * the added `EmployeeDto`. The service deliberately discards it and
   * returns `void` — callers reconcile cache state via the mutation hook's
   * invalidations rather than parsing a sibling-domain DTO.
   *
   * @param projectId - Surrogate ID of the project.
   * @param employeeId - Surrogate ID of the employee to add.
   * @returns Resolves once the server acknowledges the addition.
   * @throws {ApiError} On non-2xx response.
   */
  async addEmployee(projectId: number, employeeId: number): Promise<void> {
    await api.post(`/project/web/${projectId}/employees/${employeeId}`, {});
  },

  /**
   * Removes an employee from a project's member list.
   *
   * `DELETE /project/web/{projectId}/employees/{employeeId}` → `ApiResponse`
   * (ack only).
   *
   * @param projectId - Surrogate ID of the project.
   * @param employeeId - Surrogate ID of the employee to remove.
   * @returns Resolves once the server acknowledges the removal.
   * @throws {ApiError} On non-2xx response.
   */
  async removeEmployee(projectId: number, employeeId: number): Promise<void> {
    await api.delete(`/project/web/${projectId}/employees/${employeeId}`);
  },

  /**
   * Fetches every project the given employee is a member of.
   *
   * `GET /project/web/employees/{employeeId}` → page of `ProjectDto` (full),
   * every page followed (echno-backend#918).
   *
   * @param employeeId - Surrogate ID of the employee.
   * @returns A resolved array of {@link Project} objects.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async getProjectsByEmployee(employeeId: number): Promise<Project[]> {
    const data = (await readAllPages((page, size) =>
      api.get<ApiResponse>(`/project/web/employees/${employeeId}`, { pageNo: page, pageSize: size })
    )) as ApiResponse[];
    return safeParseProjects(data);
  },

  /**
   * Fetches every employee assigned as a member of the given project.
   *
   * `GET /project/web/{projectId}/employees` → page of `EmployeeDto`, every
   * page followed (echno-backend#918).
   *
   * @param projectId - Surrogate ID of the project.
   * @returns A resolved array of {@link Employee} objects.
   * @throws {ApiError} On non-2xx response or unparseable payload.
   */
  async getEmployeesByProject(projectId: number): Promise<Employee[]> {
    const data = (await readAllPages((page, size) =>
      api.get<ApiResponse>(`/project/web/${projectId}/employees`, { pageNo: page, pageSize: size })
    )) as ApiResponse[];
    return safeParseEmployees(data);
  },
};
