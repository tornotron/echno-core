/**
 * @module use-current-user-access
 *
 * Query hook for what the signed-in member may do in their current
 * organization, from the access matrix.
 */

import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { accessService } from '../../services/access-service';
import { shouldRetry } from '../../lib/query/retry';
import { standardQueryOptions } from '../../lib/query/options';
import {
  AccessScope,
  holdsPermission,
  holdsPermissionOnProject,
} from '../../types/access/current-user-access';
import { accessKeys } from './keys';

/**
 * Fetches the signed-in member's access and answers `can(area, action)`
 * against it, for showing or hiding pages and buttons that mirror a backend
 * `@access.can(area, action)` check.
 *
 * Uses the **standard** query profile (`staleTime` 1 min): an administrator's
 * change to someone's roles should reach their screen within a minute or on
 * the next focus, without a reload.
 *
 * `can` returns false while the access is loading or failed to load, so a
 * gate fails closed. A failed refetch counts too: the earlier answer is
 * dropped, and `access` is `undefined` until a read succeeds again. Read `isLoading` first and hold the page, so a permitted
 * member does not see a flash of "Access Denied".
 *
 * `can` answers for grants held across the organization; `canOnProject`
 * also counts grants held only on the given project.
 *
 * @returns `access` (the {@link CurrentUserAccess}, or `undefined` while
 *   loading or after a failed read), `can(area, action, scope?)`,
 *   `canOnProject(projectId, area, action, scope?)`, `isLoading` and `error`.
 */
export function useCurrentUserAccess() {
  const { data, isLoading, error } = useQuery({
    queryKey: accessKeys.currentUser(),
    queryFn: () => accessService.getCurrentUserAccess(),
    ...standardQueryOptions,
    retry: shouldRetry,
  });

  // TanStack keeps the last data after a failed refetch.
  const access = error ? undefined : data;

  const can = useCallback(
    (area: string, action: string, scope?: AccessScope) => holdsPermission(access, area, action, scope),
    [access]
  );

  const canOnProject = useCallback(
    (projectId: number, area: string, action: string, scope?: AccessScope) =>
      holdsPermissionOnProject(access, projectId, area, action, scope),
    [access]
  );

  return { access, can, canOnProject, isLoading, error };
}
