/**
 * `leaveService.withdrawRequest` posted to `/leave-requests/web/withdraw`,
 * which no controller publishes. The mapping is
 * `POST /leave-requests/web/employee-id/{employeeId}/withdraw` with `requestId`
 * as a query parameter, and `employeeId` has to be in the path because the
 * authorization rule reads it from there. A status code cannot tell a missing
 * route from a present one behind Spring Security, so the path is pinned here.
 */
import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api } from '../lib/api/api-client';
import { leaveService } from './leave-service';

afterEach(() => {
  // spyOn installs on the shared api object; restore so tests stay independent.
  (api.post as unknown as { mockRestore?: () => void }).mockRestore?.();
});

describe('withdrawing a leave request carries the employee in the path', () => {
  test('the post goes to the mapping the authorization rule reads from', async () => {
    const post = spyOn(api, 'post').mockResolvedValue({});

    await leaveService.withdrawRequest(31, 7);

    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0]?.[0]).toBe(
      '/leave-requests/web/employee-id/7/withdraw'
    );
  });

  test('requestId stays a query parameter, which is where the mapping takes it', async () => {
    const post = spyOn(api, 'post').mockResolvedValue({});

    await leaveService.withdrawRequest(31, 7);

    // The third argument is the query object. Sending the request id in the
    // body instead would reach the mapping and then fail to bind.
    expect(post.mock.calls[0]?.[1]).toEqual({});
    expect(post.mock.calls[0]?.[2]).toEqual({ requestId: 31 });
  });
});
