/**
 * TanStack Query key factory for invitations by link.
 *
 * Key shapes:
 * - `['member-invitations']`: namespace root; the invalidation prefix.
 * - `['member-invitations', 'list', params]`: one page of the list.
 * - `['member-invitations', 'detail', id]`: one invitation.
 * - `['member-invitations', 'assignable-roles']`: every role the caller may
 *   give in an invitation.
 * - `['member-invitations', 'bulk-imports', params]`: one page of the bulk
 *   import history. Under the prefix, so a bulk send refreshes it.
 *
 * Every mutation invalidates `memberInvitationsKeys.all`, so a create, resend
 * or revoke refreshes every list page and any open detail in one sweep. An
 * organization switch resets the whole prefix, since every entry belongs to
 * one organization.
 */
import type { MemberInvitationListParams } from '../../types/member-invitations/member-invitations';
import type { BulkMemberInvitationImportListParams } from '../../types/member-invitations/bulk-member-invitations';

export const memberInvitationsKeys = {
  all: ['member-invitations'] as const,
  lists: () => [...memberInvitationsKeys.all, 'list'] as const,
  list: (params: MemberInvitationListParams = {}) =>
    [...memberInvitationsKeys.lists(), params] as const,
  details: () => [...memberInvitationsKeys.all, 'detail'] as const,
  detail: (id: string) => [...memberInvitationsKeys.details(), id] as const,
  assignableRoles: () => [...memberInvitationsKeys.all, 'assignable-roles'] as const,
  bulkImports: (params: BulkMemberInvitationImportListParams = {}) =>
    [...memberInvitationsKeys.all, 'bulk-imports', params] as const,
};
