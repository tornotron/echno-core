import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api, ApiError } from '../lib/api/api-client';
import { memberInvitationsService } from './member-invitations-service';

const id = '6f1c2a4e-1d1b-4c55-9a43-2f7d0d3b9e10';
const dto = {
  id,
  email: 'ravi.kumar@example.com',
  status: 'PENDING',
  expiresAt: '2026-11-15T06:30:00Z',
  createdAt: '2026-11-08T06:30:00Z',
  roles: [{ roleId: 'r-1', projectId: null }],
  employee: { status: 'active', managerId: 5 },
};

afterEach(() => {
  for (const method of ['get', 'post'] as const) {
    (api[method] as unknown as { mockRestore?: () => void }).mockRestore?.();
  }
});

describe('memberInvitationsService reads', () => {
  test('list reads the collection with only the paging it was given', async () => {
    const get = spyOn(api, 'get').mockResolvedValue([dto]);
    const page = await memberInvitationsService.list({ pageNo: 1, pageSize: 20 });
    await memberInvitationsService.list();
    expect(get.mock.calls).toEqual([
      ['/invitations/web', { pageNo: 1, pageSize: 20 }],
      ['/invitations/web', {}],
    ]);
    expect(page[0].id).toBe(id);
  });

  test('list throws on a response that is not a list', async () => {
    spyOn(api, 'get').mockResolvedValue({ content: [dto] });
    await expect(memberInvitationsService.list()).rejects.toThrow(ApiError);
  });

  test('assignableRoles follows every page and parses each role', async () => {
    const role = (n: number) => ({
      id: `r-${n}`,
      slug: `role-${n}`,
      name: `Role ${n}`,
      subtitle: null,
      description: null,
      organizationWideOnly: n === 1,
    });
    const get = spyOn(api, 'get')
      .mockResolvedValueOnce({ content: [role(1)], page: 0, size: 500, totalElements: 2, totalPages: 2 })
      .mockResolvedValueOnce({ content: [role(2)], page: 1, size: 500, totalElements: 2, totalPages: 2 });

    const roles = await memberInvitationsService.assignableRoles();

    expect(get.mock.calls).toEqual([
      ['/invitations/web/assignable-roles', { page: 0, size: 500 }],
      ['/invitations/web/assignable-roles', { page: 1, size: 500 }],
    ]);
    expect(roles).toEqual([
      { id: 'r-1', slug: 'role-1', name: 'Role 1', subtitle: undefined, description: undefined, organizationWideOnly: true },
      { id: 'r-2', slug: 'role-2', name: 'Role 2', subtitle: undefined, description: undefined, organizationWideOnly: false },
    ]);
  });

  test('assignableRoles reads a role with no organizationWideOnly as organization wide', async () => {
    spyOn(api, 'get').mockResolvedValue({
      content: [{ id: 'r-1', slug: 'hr-admin', name: 'HR Admin' }],
      page: 0,
      size: 500,
      totalElements: 1,
      totalPages: 1,
    });
    const [role] = await memberInvitationsService.assignableRoles();
    expect(role.organizationWideOnly).toBe(true);
  });

  test('assignableRoles throws on a malformed role or a body that is not a page', async () => {
    spyOn(api, 'get').mockResolvedValueOnce({ content: [{ slug: 'no id' }], totalPages: 1 });
    await expect(memberInvitationsService.assignableRoles()).rejects.toThrow(ApiError);
    (api.get as unknown as { mockRestore: () => void }).mockRestore();
    spyOn(api, 'get').mockResolvedValueOnce({ unexpected: true });
    await expect(memberInvitationsService.assignableRoles()).rejects.toThrow(ApiError);
  });

  test('get reads one invitation by id', async () => {
    spyOn(api, 'get').mockResolvedValue(dto);
    const invitation = await memberInvitationsService.get(id);
    expect(api.get).toHaveBeenCalledWith(`/invitations/web/${id}`);
    expect(invitation.email).toBe('ravi.kumar@example.com');
  });

  test('a malformed invitation is an ApiError, never a half-parsed object', async () => {
    spyOn(api, 'get').mockResolvedValue({ email: 'no id' });
    await expect(memberInvitationsService.get(id)).rejects.toThrow(ApiError);
  });
});

describe('memberInvitationsService writes', () => {
  test('create posts the serialized body to the collection', async () => {
    const post = spyOn(api, 'post').mockResolvedValue(dto);
    await memberInvitationsService.create({
      email: 'ravi.kumar@example.com',
      roles: [{ roleId: 'r-1' }],
      employee: { managerId: 5 },
    });
    expect(post).toHaveBeenCalledWith('/invitations/web', {
      email: 'ravi.kumar@example.com',
      roles: [{ roleId: 'r-1' }],
      employee: { status: 'active', managerId: 5 },
    });
  });

  test('resend and revoke post to their actions with no body', async () => {
    const post = spyOn(api, 'post').mockResolvedValue({ ...dto, status: 'REVOKED' });
    await memberInvitationsService.resend(id);
    const revoked = await memberInvitationsService.revoke(id);
    expect(post.mock.calls).toEqual([[`/invitations/web/${id}/resend`], [`/invitations/web/${id}/revoke`]]);
    expect(revoked.status).toBe('REVOKED');
  });
});
