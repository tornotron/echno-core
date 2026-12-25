/**
 * @module use-email-change-requests
 *
 * Query hooks for sign-in email change requests.
 */

import { useQuery } from '@tanstack/react-query';
import { emailChangeRequestsService } from '../../services/email-change-requests-service';
import { shouldRetry } from '../../lib/query/retry';
import { standardQueryOptions } from '../../lib/query/options';
import {
  isEmailChangeOpen,
  type EmailChangeRequestListParams,
} from '../../types/email-change-requests/email-change-requests';
import { emailChangeRequestsKeys } from './keys';

/** How often the caller's own list is read again while a request is open. */
export const OPEN_EMAIL_CHANGE_REFRESH_MS = 15_000;

/**
 * The caller's own requests in the current organization, newest first.
 *
 * Uses the **standard** profile, and while a request is open (pending or
 * approved) reads the list again every {@link OPEN_EMAIL_CHANGE_REFRESH_MS},
 * so a decision made elsewhere and the change reaching the sign-in provider
 * show without a reload. Polling stops once nothing is open.
 */
export function useMyEmailChangeRequests(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: emailChangeRequestsKeys.mine(),
    queryFn: () => emailChangeRequestsService.mine(),
    enabled: options.enabled ?? true,
    ...standardQueryOptions,
    refetchInterval: (query) =>
      query.state.data?.some(isEmailChangeOpen) ? OPEN_EMAIL_CHANGE_REFRESH_MS : false,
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
