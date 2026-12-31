import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api, ApiError } from '../lib/api/api-client';
import { EncashmentStatus } from '../types/leave';
import { earnedLeaveService as s } from './earned-leave-service';

const id = '0b6f1c9e-4d0a-4c1e-9f3a-2f6d8a1b7c55';
const encashment = {
  id,
  employeeId: 18,
  leavePolicyId: 3,
  days: 10,
  balanceAtRequest: 38.5,
  status: 'PENDING',
};
const settings = {
  leavePolicyId: 3,
  accrualEnabled: true,
  accrualDays: 0.5,
  accrualPerDaysWorked: 20,
  encashmentEnabled: true,
  encashmentThreshold: 36,
  encashmentMaxDaysPerRequest: null,
};
const accrual = {
  id,
  employeeId: 18,
  leavePolicyId: 3,
  periodYear: 2027,
  periodMonth: 1,
  daysWorked: 21,
  accrualDays: 0.5,
  accrualPerDaysWorked: 20,
  daysCredited: 0.5,
};
const pageOf = (row: unknown) => ({ content: [row], page: 0, size: 10, totalElements: 1, totalPages: 1 });

afterEach(() => {
  for (const method of ['get', 'post', 'put'] as const) {
    (api[method] as unknown as { mockRestore?: () => void }).mockRestore?.();
  }
});

describe('earnedLeaveService settings', () => {
  test('getSettings reads the rules', async () => {
    const get = spyOn(api, 'get').mockResolvedValue(settings);
    expect((await s.getSettings()).encashmentThreshold).toBe(36);
    expect(get).toHaveBeenCalledWith('/earned-leave/web/settings');
  });

  test('updateSettings puts the rules whole', async () => {
    const put = spyOn(api, 'put').mockResolvedValue(settings);
    await s.updateSettings({
      leavePolicyId: 3,
      accrualEnabled: true,
      accrualDays: 0.5,
      accrualPerDaysWorked: 20,
      encashmentEnabled: true,
      encashmentThreshold: 36,
    });
    expect(put).toHaveBeenCalledWith('/earned-leave/web/settings', {
      leavePolicyId: 3,
      accrualEnabled: true,
      accrualDays: 0.5,
      accrualPerDaysWorked: 20,
      encashmentEnabled: true,
      encashmentThreshold: 36,
      encashmentMaxDaysPerRequest: null,
    });
  });

  test('a payload it cannot read becomes a 422', async () => {
    spyOn(api, 'get').mockResolvedValue({ accrualEnabled: 'yes' });
    const error = await s.getSettings().catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(422);
  });
});

describe('earnedLeaveService accrual', () => {
  test('getAccruals reads one page for an employee', async () => {
    const get = spyOn(api, 'get').mockResolvedValue(pageOf(accrual));
    const page = await s.getAccruals(18);
    expect(get).toHaveBeenCalledWith('/earned-leave/web/accruals', { employeeId: 18, pageNo: 0, pageSize: 12 });
    expect(page.content[0].daysCredited).toBe(0.5);
    expect(page.totalElements).toBe(1);
  });

  test('runAccrual posts and reads the months posted', async () => {
    const post = spyOn(api, 'post').mockResolvedValue({ monthsPosted: 4 });
    expect(await s.runAccrual()).toEqual({ monthsPosted: 4 });
    expect(post).toHaveBeenCalledWith('/earned-leave/web/accruals/run');
  });
});

describe('earnedLeaveService encashment', () => {
  test('requestEncashment posts the request', async () => {
    const post = spyOn(api, 'post').mockResolvedValue(encashment);
    const made = await s.requestEncashment({ employeeId: 18, days: 10, note: 'Festival' });
    expect(post).toHaveBeenCalledWith('/earned-leave/web/encashments', {
      employeeId: 18,
      days: 10,
      note: 'Festival',
    });
    expect(made.id).toBe(id);
  });

  test('getEmployeeEncashments reads one employee', async () => {
    const get = spyOn(api, 'get').mockResolvedValue(pageOf(encashment));
    const page = await s.getEmployeeEncashments(18, 1, 5);
    expect(get).toHaveBeenCalledWith('/earned-leave/web/encashments', { employeeId: 18, pageNo: 1, pageSize: 5 });
    expect(page.content).toHaveLength(1);
  });

  test('getEncashmentQueue sends the status only when given', async () => {
    const get = spyOn(api, 'get').mockResolvedValue(pageOf(encashment));
    await s.getEncashmentQueue(EncashmentStatus.PENDING);
    await s.getEncashmentQueue();
    expect(get.mock.calls).toEqual([
      ['/earned-leave/web/encashments/queue', { pageNo: 0, pageSize: 10, status: 'PENDING' }],
      ['/earned-leave/web/encashments/queue', { pageNo: 0, pageSize: 10 }],
    ]);
  });

  test('getEncashment reads one by id', async () => {
    const get = spyOn(api, 'get').mockResolvedValue(encashment);
    await s.getEncashment(id);
    expect(get).toHaveBeenCalledWith(`/earned-leave/web/encashments/${id}`);
  });

  test.each([
    ['approveEncashment', 'approve', 'APPROVED'],
    ['rejectEncashment', 'reject', 'REJECTED'],
    ['cancelEncashment', 'cancel', 'CANCELLED'],
  ] as const)('%s posts the note to its action', async (method, action, status) => {
    const post = spyOn(api, 'post').mockResolvedValue({ ...encashment, status });
    const decided = await s[method](id, { note: 'Done' });
    expect(post).toHaveBeenCalledWith(`/earned-leave/web/encashments/${id}/${action}`, { note: 'Done' });
    expect(decided.status).toBe(status as EncashmentStatus);
  });

  test('a decision without a note posts an empty body', async () => {
    const post = spyOn(api, 'post').mockResolvedValue(encashment);
    await s.approveEncashment(id);
    expect(post).toHaveBeenCalledWith(`/earned-leave/web/encashments/${id}/approve`, {});
  });

  test('a page with a row it cannot read becomes a 422', async () => {
    spyOn(api, 'get').mockResolvedValue(pageOf({ id, employeeId: null }));
    await expect(s.getEncashmentQueue()).rejects.toBeInstanceOf(ApiError);
  });
});
