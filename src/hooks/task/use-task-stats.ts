/**
 * @module use-task-stats
 *
 * Query hook for the task counts the server makes.
 */
import { useQuery } from '@tanstack/react-query';
import { taskService, type TaskStatsParams } from '../../services/task-service';
import type { TaskStats } from '../../types/task/task-stats';
import { shouldRetry } from '../../lib/query/retry';
import { taskKeys } from './keys';

/**
 * Counts of the tasks the caller can see: total, by status, active and
 * overdue. `GET /tasks/web/stats`, cached under `taskKeys.stats(params)`.
 *
 * @param params - Optional `projectId` / `search` filters and `mine`.
 * @returns A TanStack `UseQueryResult` wrapping {@link TaskStats}.
 */
export function useTaskStats(params: TaskStatsParams = {}) {
  return useQuery<TaskStats>({
    queryKey: taskKeys.stats(params),
    queryFn: () => taskService.getStats(params),
    staleTime: 60 * 1000,
    retry: shouldRetry,
  });
}
