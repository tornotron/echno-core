import { describe, expect, test } from 'bun:test';
import { act, waitFor } from '@testing-library/react';
import { newClient, render, stub, stubFailure, useHookHarness } from '../../../test/hook-harness';
import { accessService } from '../../services/access-service';
import { userService } from '../../services/user-service';
import type { CurrentUserAccess } from '../../types/access/current-user-access';
import type { User } from '../../types/user';
import { accessKeys } from '../access/keys';
import { useCurrentUserAccess } from '../access/use-current-user-access';
import { memberInvitationsKeys } from '../member-invitations/keys';
import { userKeys } from './keys';
import { useUpdateUserOrganization } from './use-user-mutations';

useHookHarness();

const profile = { id: 3, defaultOrganizationId: 7 } as unknown as User;

function accessIn(organizationId: number): CurrentUserAccess {
  return { employeeId: organizationId * 10, grants: [], projectGrants: [] } as unknown as CurrentUserAccess;
}

// Core resets what belongs to one organization itself, so a client that keeps its cache across a
// switch never answers `can` from the organization it just left.
describe('switching the organization', () => {
  test('refetches the current user access for the new organization', async () => {
    const client = newClient();
    client.setQueryData(userKeys.all, profile);
    const read = stub(accessService, 'getCurrentUserAccess', accessIn(7));
    stub(userService, 'updateUserOrganization', { ...profile, defaultOrganizationId: 8 });

    const { result } = render(
      () => ({ access: useCurrentUserAccess(), update: useUpdateUserOrganization() }),
      client
    );
    await waitFor(() => expect(result.current.access.access).toEqual(accessIn(7)));

    read.mockResolvedValue(accessIn(8));
    await act(async () => {
      await result.current.update.mutateAsync({ id: 3, organizationId: 8 });
    });

    await waitFor(() => expect(result.current.access.access).toEqual(accessIn(8)));
    expect(read).toHaveBeenCalledTimes(2);
  });

  test('drops the old organization answers that nothing is showing', async () => {
    const client = newClient();
    client.setQueryData(userKeys.all, profile);
    client.setQueryData(accessKeys.currentUser(), accessIn(7));
    client.setQueryData(accessKeys.roles(), ['old roles']);
    client.setQueryData(memberInvitationsKeys.assignableRoles(), ['old assignable roles']);
    stub(userService, 'updateUserOrganization', { ...profile, defaultOrganizationId: 8 });

    const { result } = render(() => useUpdateUserOrganization(), client);
    await act(async () => {
      await result.current.mutateAsync({ id: 3, organizationId: 8 });
    });

    expect(client.getQueryData(accessKeys.currentUser())).toBeUndefined();
    expect(client.getQueryData(accessKeys.roles())).toBeUndefined();
    expect(client.getQueryData(memberInvitationsKeys.assignableRoles())).toBeUndefined();
    expect(client.getQueryData<User>(userKeys.all)?.defaultOrganizationId).toBe(8);
  });

  test('a failed switch keeps the access it had', async () => {
    const client = newClient();
    client.setQueryData(userKeys.all, profile);
    client.setQueryData(accessKeys.currentUser(), accessIn(7));
    stubFailure(userService, 'updateUserOrganization', new Error('refused'));

    const { result } = render(() => useUpdateUserOrganization(), client);
    await act(async () => {
      await result.current.mutateAsync({ id: 3, organizationId: 8 }).catch(() => undefined);
    });

    expect(client.getQueryData(accessKeys.currentUser())).toEqual(accessIn(7));
    expect(client.getQueryData<User>(userKeys.all)?.defaultOrganizationId).toBe(7);
  });
});
