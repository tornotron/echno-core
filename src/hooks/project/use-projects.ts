/**
 * @module use-projects
 *
 * Read-side TanStack Query hooks for the project domain. Each hook wraps
 * a {@link projectService} call with a 5-minute `staleTime`, the shared
 * {@link shouldRetry} predicate, and an exponential retry-delay cap at
 * 30 s. Hooks that depend on an ID stay disabled until the ID is truthy.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { projectService } from '../../services/project-service';
import { shouldRetry } from '../../lib/query/retry';
import { projectKeys } from './keys';
import type { ProjectStats } from '../../types/project/project-stats';
import type { ProjectActivity } from '../../types/project/project-activity';
export { projectKeys } from './keys';

/**
 * Fetches every project visible to the current user.
 *
 * `staleTime` is 5 minutes; retries follow {@link shouldRetry} with
 * exponential backoff capped at 30 s.
 *
 * @returns A TanStack `UseQueryResult` wrapping `Project[]`.
 */
export function useProjects() {
  return useQuery({
    queryKey: projectKeys.lists(),
    queryFn: () => projectService.getAll(),
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: shouldRetry,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30_000),
  });
}

/**
 * Fetches the headline figures for every project the caller can see:
 * total, counts by status, active, completed, cities, workforce and average
 * progress, counted on the server rather than from a page of rows.
 *
 * `GET /project/web/stats`. Cached under `projectKeys.stats(params)`.
 *
 * @param params.search - Case-insensitive match on the project name.
 * @returns A TanStack `UseQueryResult` wrapping {@link ProjectStats}.
 */
export function useProjectStats(params: { search?: string } = {}) {
  return useQuery<ProjectStats>({
    queryKey: projectKeys.stats(params),
    queryFn: () => projectService.getStats(params),
    staleTime: 60 * 1000,
    retry: shouldRetry,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30_000),
  });
}

/**
 * Projects started and completed by month of a year, or by week of a month.
 * `GET /project/web/stats/activity`.
 *
 * @param params.year - Defaults to the current year.
 * @param params.month - 1 to 12, for weekly figures of that month.
 * @returns A TanStack `UseQueryResult` wrapping {@link ProjectActivity}.
 */
export function useProjectActivity(
  params: { year?: number; month?: number } = {}
) {
  return useQuery<ProjectActivity>({
    queryKey: projectKeys.activity(params),
    queryFn: () => projectService.getActivity(params),
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
    retry: shouldRetry,
  });
}

/**
 * Fetches one page of project summaries: every scalar of the full project
 * plus `memberCount` and `taskCount`, none of the collections.
 *
 * `GET /project/web/summary`. The backend reads progress and both counts
 * for the whole page in one aggregate, so this is what a grid of project
 * cards should read. Cached under `projectKeys.summary(params)`, which the
 * project mutations invalidate; `staleTime` and retries match
 * {@link useProjects}.
 *
 * @param params.pageNo - Zero-based page index. Defaults to `0`.
 * @param params.pageSize - Rows per page, at most 500. Defaults to `20`.
 * @param params.search - Case-insensitive match on the project name.
 * @returns A TanStack `UseQueryResult` wrapping `ProjectSummaryPage`.
 */
export function useProjectSummaries(
  params: {
    pageNo?: number;
    pageSize?: number;
    search?: string;
    status?: string;
  } = {}
) {
  const key = {
    pageNo: params.pageNo ?? 0,
    pageSize: params.pageSize ?? 20,
    ...(params.search ? { search: params.search } : {}),
    ...(params.status ? { status: params.status } : {}),
  };
  return useQuery({
    queryKey: projectKeys.summary(key),
    queryFn: () => projectService.getSummaries(key),
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: shouldRetry,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30_000),
  });
}

/**
 * Fetches a single project by ID.
 *
 * Disabled until `id` is truthy; `staleTime` is 5 minutes; retries follow
 * {@link shouldRetry} with exponential backoff capped at 30 s.
 *
 * @param id - Surrogate ID of the project. Pass `undefined` to defer the
 *   query until the ID is available.
 * @returns A TanStack `UseQueryResult` wrapping `Project`.
 */
export function useProject(id?: number) {
  return useQuery({
    queryKey: projectKeys.detail(id ?? 0),
    queryFn: () => {
      if (!id) {
        throw new Error('Project ID is required');
      }
      return projectService.getById(id);
    },
    enabled: !!id,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: shouldRetry,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30_000),
  });
}

/**
 * Fetches every project of the caller's tenant, as {@link useProjects} does.
 * The backend takes the organization from the session, so `organizationId`
 * does not filter the result.
 *
 * Disabled until `organizationId` is truthy; `staleTime` is 5 minutes;
 * retries follow {@link shouldRetry} with exponential backoff capped at
 * 30 s.
 *
 * @deprecated Use {@link useProjects}.
 * @param organizationId - Only gates the query and keys its cache entry. Pass
 *   `undefined` to defer the query.
 * @returns A TanStack `UseQueryResult` wrapping `Project[]`.
 */
export function useProjectsByOrganization(organizationId?: number) {
  return useQuery({
    queryKey: projectKeys.byOrganization(organizationId ?? 0),
    queryFn: () => {
      if (!organizationId) {
        throw new Error('Organization ID is required');
      }
      return projectService.getByOrganization(organizationId);
    },
    enabled: !!organizationId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: shouldRetry,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30_000),
  });
}

/**
 * Fetches every project the given employee is a member of.
 *
 * Disabled until `employeeId` is truthy; `staleTime` is 5 minutes;
 * retries follow {@link shouldRetry} with exponential backoff capped at
 * 30 s.
 *
 * @param employeeId - Surrogate ID of the employee. Pass `undefined` to
 *   defer the query.
 * @returns A TanStack `UseQueryResult` wrapping `Project[]`.
 */
export function useProjectsByEmployee(employeeId?: number) {
  return useQuery({
    queryKey: projectKeys.byEmployee(employeeId ?? 0),
    queryFn: () => {
      if (!employeeId) {
        throw new Error('Employee ID is required');
      }
      return projectService.getProjectsByEmployee(employeeId);
    },
    enabled: !!employeeId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: shouldRetry,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30_000),
  });
}

/**
 * Fetches the standalone member list for one project.
 *
 * Cache key lives under the `projects` namespace
 * (`projectKeys.members(projectId)`) because the data is owned by the
 * project module even though it carries `Employee[]`. Disabled until
 * `projectId` is truthy; `staleTime` is 5 minutes; retries follow
 * {@link shouldRetry} with exponential backoff capped at 30 s.
 *
 * @param projectId - Surrogate ID of the project. Pass `undefined` to
 *   defer the query.
 * @returns A TanStack `UseQueryResult` wrapping `Employee[]`.
 */
export function useEmployeesByProject(projectId?: number) {
  return useQuery({
    queryKey: projectKeys.members(projectId ?? 0),
    queryFn: () => {
      if (!projectId) {
        throw new Error('Project ID is required');
      }
      return projectService.getEmployeesByProject(projectId);
    },
    enabled: !!projectId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: shouldRetry,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30_000),
  });
}
