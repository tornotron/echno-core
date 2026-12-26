import { describe } from 'bun:test';
import { describeQueries, useHookHarness } from '../../../test/hook-harness';
import { memberInvitationsService } from '../../services/member-invitations-service';
import { memberInvitationsKeys } from './keys';
import { useMemberInvitationAssignableRoles } from './use-member-invitations';

useHookHarness();

describe('member invitation queries', () => {
  describeQueries([
    {
      name: 'useMemberInvitationAssignableRoles',
      use: () => useMemberInvitationAssignableRoles(),
      service: memberInvitationsService,
      method: 'assignableRoles',
      key: memberInvitationsKeys.assignableRoles(),
      off: [() => useMemberInvitationAssignableRoles({ enabled: false })],
    },
  ]);
});
