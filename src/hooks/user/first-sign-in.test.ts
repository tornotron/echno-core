import { describe, expect, spyOn, test } from 'bun:test';
import { act, waitFor } from '@testing-library/react';
import { newClient, render, stub, useHookHarness } from '../../../test/hook-harness';
import { userService } from '../../services/user-service';
import { useCurrentUserEmployee } from '../employee/use-employee';
import { useEmployeeRoles } from '../employee/use-employee-roles';
import { OrgRole, type Employee } from '../../types/employee';
import type { User } from '../../types/user';
import { userKeys } from './keys';
import { useUpdateUserOrganization } from './use-user-mutations';

useHookHarness();

const admin = { id: 11, organizationId: 7, orgRoles: [OrgRole.SYSTEM_ADMIN] } as unknown as Employee;
const profile = { id: 3, defaultOrganizationId: 7 } as unknown as User;

/** A read that answers only when `release` is called. */
function held<T>(value: T) {
  let release = () => {};
  const promise = new Promise<T>((resolve) => {
    release = () => resolve(value);
  });
  return { promise, release: () => release() };
}

// The first page after an invited administrator signs in: the profile and the employee records
// load side by side, and the app may choose a default organization while they do.
describe('the first page after sign-in', () => {
  test('switching the organization leaves the employee records loading', async () => {
    const client = newClient();
    client.setQueryData(userKeys.all, { ...profile, defaultOrganizationId: undefined });
    const employees = held([admin]);
    spyOn(userService, 'getUserEmployees').mockImplementation(() => employees.promise);
    stub(userService, 'updateUserOrganization', profile);

    const { result } = render(
      () => ({ roles: useEmployeeRoles(), update: useUpdateUserOrganization() }),
      client
    );
    await waitFor(() => expect(result.current.roles.isLoading).toBe(true));

    await act(async () => {
      await result.current.update.mutateAsync({ id: 3, organizationId: 7 });
    });
    employees.release();

    await waitFor(() => expect(result.current.roles.orgRoles).toEqual([OrgRole.SYSTEM_ADMIN]));
    expect(result.current.roles.isLoading).toBe(false);
  });

  test('the current employee is loading until the profile that picks it has arrived', async () => {
    const user = held(profile);
    spyOn(userService, 'getCurrentUser').mockImplementation(() => user.promise);
    stub(userService, 'getUserEmployees', [admin]);

    const { result, client } = render(() => useCurrentUserEmployee());
    await waitFor(() => expect(client.getQueryData(userKeys.employees())).toEqual([admin]));

    expect(result.current.data).toBeUndefined();
    expect(result.current.isLoading).toBe(true);

    user.release();
    await waitFor(() => expect(result.current.data).toEqual(admin));
    expect(result.current.isLoading).toBe(false);
  });
});
