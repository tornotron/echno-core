/**
 * @module use-member-invitations
 *
 * Query hooks for invitations by link to join the organization.
 */

import { useQuery } from '@tanstack/react-query';
import { memberInvitationsService } from '../../services/member-invitations-service';
import { shouldRetry } from '../../lib/query/retry';
import { standardQueryOptions } from '../../lib/query/options';
import type { MemberInvitationListParams } from '../../types/member-invitations/member-invitations';
import type { BulkMemberInvitationImportListParams } from '../../types/member-invitations/bulk-member-invitations';
import { memberInvitationsKeys } from './keys';

/**
 * Fetches one page of the organization's invitations, newest first.
 *
 * Uses the **standard** profile: a link the provider has just sent, or an
 * invitation someone has just accepted, shows within a minute or on focus.
 *
 * @param params - Optional zero-based `pageNo` and `pageSize`.
 * @returns A TanStack `UseQueryResult` wrapping `MemberInvitation[]`.
 */
export function useMemberInvitations(params: MemberInvitationListParams = {}) {
  return useQuery({
    queryKey: memberInvitationsKeys.list(params),
    queryFn: () => memberInvitationsService.list(params),
    ...standardQueryOptions,
    retry: shouldRetry,
  });
}

/**
 * Fetches one invitation; disabled until an id is known.
 *
 * @returns A TanStack `UseQueryResult` wrapping a `MemberInvitation`.
 */
export function useMemberInvitation(id: string | undefined) {
  return useQuery({
    queryKey: memberInvitationsKeys.detail(id ?? ''),
    queryFn: () => memberInvitationsService.get(id as string),
    enabled: Boolean(id),
    ...standardQueryOptions,
    retry: shouldRetry,
  });
}

/**
 * Fetches every role the caller may give in an invitation, for the roles an
 * invitation form offers. The backend lists them by the rule it checks the
 * invitation with, so the form can offer exactly these. It needs only the
 * `invite` permission, unlike the Roles & Permissions list, which needs
 * `access:read`.
 *
 * A caller whose roles may give nothing gets an empty list. On a failed read
 * the data is `undefined`; offer no role then, never the organization's whole
 * list.
 *
 * Uses the **standard** profile: an administrator's change to what a role may
 * assign shows within a minute or on focus.
 *
 * @param options - `enabled: false` holds the read, for a form not yet shown.
 * @returns A TanStack `UseQueryResult` wrapping `MemberInvitationAssignableRole[]`.
 */
export function useMemberInvitationAssignableRoles(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: memberInvitationsKeys.assignableRoles(),
    queryFn: () => memberInvitationsService.assignableRoles(),
    enabled: options.enabled ?? true,
    ...standardQueryOptions,
    retry: shouldRetry,
  });
}

/**
 * Fetches one page of the organization's bulk invitation imports, newest
 * first. A bulk send invalidates the invitations prefix, so a list just sent
 * shows here at once.
 *
 * Uses the **standard** profile: a list another administrator sends shows
 * within a minute or on focus.
 *
 * @param params - Optional zero-based `page` and `size`.
 * @param options - `enabled: false` holds the read, for a view not yet shown.
 * @returns A TanStack `UseQueryResult` wrapping `PageOf<BulkMemberInvitationImport>`.
 */
export function useBulkMemberInvitationImports(
  params: BulkMemberInvitationImportListParams = {},
  options: { enabled?: boolean } = {}
) {
  return useQuery({
    queryKey: memberInvitationsKeys.bulkImports(params),
    queryFn: () => memberInvitationsService.listBulkImports(params),
    enabled: options.enabled ?? true,
    ...standardQueryOptions,
    retry: shouldRetry,
  });
}
