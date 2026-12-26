import { describe, expect, test } from 'bun:test';
import { waitFor } from '@testing-library/react';
import {
  describeMutations,
  describeQueries,
  invalidated,
  mutate,
  newClient,
  refusal,
  render,
  seed,
  stub,
  stubFailure,
  useHookHarness,
} from '../../../test/hook-harness';
import { accessService } from '../../services/access-service';
import { employeeKeys } from '../employee/keys';
import { accessKeys } from './keys';
import { useAccessCatalog, useAccessRole, useAccessRoles, useAccessUser, useAccessUsers } from './use-access-admin';
import {
  useCreateAccessRole,
  useDeleteAccessRole,
  useSetAccessRoleGrantableRoles,
  useSetAccessRoleGrants,
  useSetAccessUserRoles,
  useUpdateAccessRole,
} from './use-access-admin-mutations';
import { useCurrentUserAccess } from './use-current-user-access';

useHookHarness();

const s = accessService;

describe('access queries', () => {
  describeQueries([
    { name: 'useAccessCatalog', use: () => useAccessCatalog(), service: s, method: 'getCatalog', key: accessKeys.catalog() },
    { name: 'useAccessRoles', use: () => useAccessRoles(), service: s, method: 'getRoles', key: accessKeys.roles() },
    { name: 'useAccessUsers', use: () => useAccessUsers(), service: s, method: 'getUsers', key: accessKeys.users() },
    {
      name: 'useAccessRole',
      use: () => useAccessRole('r1'),
      service: s,
      method: 'getRole',
      key: accessKeys.role('r1'),
      args: ['r1'],
      off: [() => useAccessRole(undefined), () => useAccessRole('')],
    },
    {
      name: 'useAccessUser',
      use: () => useAccessUser(7),
      service: s,
      method: 'getUser',
      key: accessKeys.user(7),
      args: [7],
      off: [() => useAccessUser(undefined)],
    },
  ]);
});

describe('useCurrentUserAccess', () => {
  test('refuses while loading and after a failure', async () => {
    const error = refusal();
    stubFailure(s, 'getCurrentUserAccess', error);
    const { result } = render(() => useCurrentUserAccess());

    expect(result.current.isLoading).toBe(true);
    expect(result.current.can('finance', 'view')).toBe(false);
    expect(result.current.canOnProject(1, 'finance', 'view')).toBe(false);
    await waitFor(() => expect(result.current.error).toBe(error));
    expect(result.current.can('finance', 'view')).toBe(false);
  });

  test('holds nothing once a refetch fails, and again after one succeeds', async () => {
    const access = { grants: { 'finance:read': ['ALL'] }, projectGrants: { 1: { 'finance:edit': ['ALL'] } } };
    stub(s, 'getCurrentUserAccess', access);
    const { result, client } = render(() => useCurrentUserAccess());
    await waitFor(() => expect(result.current.can('finance', 'read')).toBe(true));

    const error = refusal();
    stubFailure(s, 'getCurrentUserAccess', error);
    await client.refetchQueries({ queryKey: accessKeys.currentUser() });
    await waitFor(() => expect(result.current.error).toBe(error));
    expect(result.current.access).toBeUndefined();
    expect(result.current.can('finance', 'read')).toBe(false);
    expect(result.current.canOnProject(1, 'finance', 'edit')).toBe(false);

    stub(s, 'getCurrentUserAccess', access);
    await client.refetchQueries({ queryKey: accessKeys.currentUser() });
    await waitFor(() => expect(result.current.can('finance', 'read')).toBe(true));
  });

  test('caches the answer under the current-user key', async () => {
    const access = { permissions: [], projects: [] };
    stub(s, 'getCurrentUserAccess', access);
    const { result, client } = render(() => useCurrentUserAccess());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(client.getQueryData<unknown>(accessKeys.currentUser())).toEqual(access);
  });
});

const keys = {
  currentUser: accessKeys.currentUser(),
  catalog: accessKeys.catalog(),
  roles: accessKeys.roles(),
  role: accessKeys.role('r1'),
  users: accessKeys.users(),
  employees: employeeKeys.all,
};

describe('access mutations', () => {
  describeMutations(keys, [
    {
      name: 'useCreateAccessRole',
      use: () => useCreateAccessRole(),
      service: s,
      method: 'createRole',
      variables: { name: 'Buyer' },
      args: [{ name: 'Buyer' }],
      stale: ['role', 'roles'],
    },
    {
      name: 'useUpdateAccessRole',
      use: () => useUpdateAccessRole(),
      service: s,
      method: 'updateRole',
      variables: { roleId: 'r1', body: { name: 'Buyer' } },
      args: ['r1', { name: 'Buyer' }],
      stale: ['role', 'roles'],
    },
    {
      name: 'useSetAccessRoleGrants',
      use: () => useSetAccessRoleGrants(),
      service: s,
      method: 'setRoleGrants',
      variables: { roleId: 'r1', grants: [] },
      args: ['r1', []],
      stale: ['currentUser', 'role', 'roles'],
    },
    {
      name: 'useSetAccessRoleGrantableRoles',
      use: () => useSetAccessRoleGrantableRoles(),
      service: s,
      method: 'setRoleGrantableRoles',
      variables: { roleId: 'r1', roleIds: ['r2'] },
      args: ['r1', ['r2']],
      stale: ['role', 'roles'],
    },
    {
      name: 'useSetAccessUserRoles',
      use: () => useSetAccessUserRoles(),
      service: s,
      method: 'setUserRoles',
      variables: { employeeId: 7, roles: [] },
      args: [7, []],
      stale: ['employees', 'role', 'roles', 'users'],
    },
  ]);

  test('useDeleteAccessRole drops the role entry and refreshes roles and users', async () => {
    const call = stub(s, 'deleteRole');
    const client = newClient();
    seed(client, keys);

    await mutate(() => useDeleteAccessRole(), 'r1', client);

    expect(call.mock.calls).toEqual([['r1']]);
    expect(client.getQueryState(keys.role)).toBeUndefined();
    expect(invalidated(client, keys)).toEqual(['roles', 'users']);
  });

  test('useDeleteAccessRole keeps the role when the delete is refused', async () => {
    const error = refusal();
    stubFailure(s, 'deleteRole', error);
    const client = newClient();
    seed(client, keys);

    await expect(mutate(() => useDeleteAccessRole(), 'r1', client)).rejects.toBe(error);
    expect(client.getQueryData<string>(keys.role)).toBe('seeded');
    expect(invalidated(client, keys)).toEqual([]);
  });
});
