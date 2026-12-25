/**
 * TanStack Query key factory for sign-in email change requests.
 *
 * Key shapes:
 * - `['email-change-requests']`: namespace root; the invalidation prefix.
 * - `['email-change-requests', 'mine']`: the caller's own requests.
 * - `['email-change-requests', 'list', params]`: one page of the organization's.
 *
 * Every mutation invalidates `emailChangeRequestsKeys.all`.
 */
import type { EmailChangeRequestListParams } from '../../types/email-change-requests/email-change-requests';

export const emailChangeRequestsKeys = {
  all: ['email-change-requests'] as const,
  mine: () => [...emailChangeRequestsKeys.all, 'mine'] as const,
  lists: () => [...emailChangeRequestsKeys.all, 'list'] as const,
  list: (params: EmailChangeRequestListParams = {}) => [...emailChangeRequestsKeys.lists(), params] as const,
};
