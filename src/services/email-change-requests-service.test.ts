import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api, ApiError } from '../lib/api/api-client';
import { emailChangeRequestsService } from './email-change-requests-service';

const id = '5e0f6a52-2f0b-4c0e-9a77-0e0c3f0a9b11';
const dto = {
  id,
  userId: 31,
  userName: 'Asha',
  currentEmail: 'asha@old.test',
  newEmail: 'asha@new.test',
  status: 'PENDING',
  requestedAt: '2026-12-25T10:00:00Z',
};

afterEach(() => {
  for (const method of ['get', 'post'] as const) {
    (api[method] as unknown as { mockRestore?: () => void }).mockRestore?.();
  }
});

describe('emailChangeRequestsService, the person', () => {
  test('request posts the trimmed new address', async () => {
    const post = spyOn(api, 'post').mockResolvedValue(dto);
    const asked = await emailChangeRequestsService.request('  asha@new.test ');
    expect(post).toHaveBeenCalledWith('/email-change-requests/web', { newEmail: 'asha@new.test' });
    expect(asked.status).toBe('PENDING');
  });

  test('mine reads the own requests of the caller', async () => {
    const get = spyOn(api, 'get').mockResolvedValue([dto]);
    const mine = await emailChangeRequestsService.mine();
    expect(get).toHaveBeenCalledWith('/email-change-requests/web/mine');
    expect(mine[0].newEmail).toBe('asha@new.test');
  });

  test('cancel posts to the request', async () => {
    const post = spyOn(api, 'post').mockResolvedValue({ ...dto, status: 'CANCELLED' });
    expect((await emailChangeRequestsService.cancel(id)).status).toBe('CANCELLED');
    expect(post).toHaveBeenCalledWith(`/email-change-requests/web/${id}/cancel`);
  });
});

describe('emailChangeRequestsService, the System Admin', () => {
  test('list sends only the filters it was given', async () => {
    const get = spyOn(api, 'get').mockResolvedValue([dto]);
    await emailChangeRequestsService.list({ status: 'PENDING', pageNo: 0 });
    await emailChangeRequestsService.list();
    expect(get.mock.calls).toEqual([
      ['/email-change-requests/web', { status: 'PENDING', pageNo: 0 }],
      ['/email-change-requests/web', {}],
    ]);
  });

  test('list throws on a response that is not a list', async () => {
    spyOn(api, 'get').mockResolvedValue({ content: [dto] });
    await expect(emailChangeRequestsService.list()).rejects.toThrow(ApiError);
  });

  test('approve posts to the request', async () => {
    const post = spyOn(api, 'post').mockResolvedValue({ ...dto, status: 'APPROVED' });
    expect((await emailChangeRequestsService.approve(id)).status).toBe('APPROVED');
    expect(post).toHaveBeenCalledWith(`/email-change-requests/web/${id}/approve`);
  });

  test('reject sends a trimmed reason, or none', async () => {
    const post = spyOn(api, 'post').mockResolvedValue({ ...dto, status: 'REJECTED' });
    await emailChangeRequestsService.reject(id, '  Use the company address ');
    await emailChangeRequestsService.reject(id, '   ');
    expect(post.mock.calls).toEqual([
      [`/email-change-requests/web/${id}/reject`, { reason: 'Use the company address' }],
      [`/email-change-requests/web/${id}/reject`, {}],
    ]);
  });

  test('a malformed request is an ApiError, never a half-parsed object', async () => {
    spyOn(api, 'post').mockResolvedValue({ newEmail: 'no id' });
    await expect(emailChangeRequestsService.approve(id)).rejects.toThrow(ApiError);
  });
});
