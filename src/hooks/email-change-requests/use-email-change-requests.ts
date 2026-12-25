/**
 * @module use-email-change-requests
 *
 * Query hooks for sign-in email change requests.
 */

import { useQuery } from '@tanstack/react-query';
import { emailChangeRequestsService } from '../../services/email-change-requests-service';
import { shouldRetry } from '../../lib/query/retry';
import { standardQueryOptions } from '../../lib/query/options';
import type { EmailChangeRequestListParams } from '../../types/email-change-requests/email-change-requests';
import { emailChangeRequestsKeys } from './keys';

/**
 * The caller's own requests in the current organization, newest first.
 *
 * Uses the **standard** profile, so an approval or a change reaching the
 * sign-in provider shows within a minute or on focus.
 */
export function useMyEmailChangeRequests(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: emailChangeRequestsKeys.mine(),
    queryFn: () => emailChangeRequestsService.mine(),
    enabled: options.enabled ?? true,
    ...standardQueryOptions,
    retry: shouldRetry,
  });
}

/** One page of the organization's requests, newest first. System Admin only. */
export function useEmailChangeRequests(params: EmailChangeRequestListParams = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: emailChangeRequestsKeys.list(params),
    queryFn: () => emailChangeRequestsService.list(params),
    enabled: options.enabled ?? true,
    ...standardQueryOptions,
    retry: shouldRetry,
  });
}
