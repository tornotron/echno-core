/**
 * The project attendance figures (echno-backend#1273): the request the read
 * sends, that a payload missing a figure fails rather than showing a zero, and
 * that the writes which move a figure refetch it while the list updaters leave
 * the cached figures object alone.
 */
import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import { invalidated, mutate, newClient, stub, useHookHarness } from '../../../test/hook-harness';
import { api } from '../../lib/api/api-client';
import { attendanceRegularizationService } from '../../services/attendance-regularization-service';
import { attendanceService } from '../../services/attendance-service';
import { useProcessRegularization } from '../attendance-regularization/use-attendance-regularization-mutations';
import { attendanceKeys } from './keys';
import {
  useApproveAttendance,
  useDeleteAttendance,
  useMarkAbsent,
} from './use-attendance-mutations';

useHookHarness();

afterEach(() => {
  (api.get as unknown as { mockRestore?: () => void }).mockRestore?.();
});

const body = {
  total: 60,
  byStatus: { PRESENT: 45, OVERTIME: 5, LATE: 4, HALF_DAY: 2, ABSENT: 4 },
  present: 50,
  pendingApproval: 56,
  averageWorkHours: 7.4,
  attendanceRate: 91.7,
};

describe('attendance figures', () => {
  test('send the project, day and the list filters, without status or paging', async () => {
    const get = spyOn(api, 'get').mockResolvedValue(body);

    const stats = await attendanceService.getStats({
      projectId: 7,
      date: '2026-09-03',
      approvalStatus: 'pending',
      requiresApproval: false,
      search: 'ra',
    });

    expect(get).toHaveBeenCalledWith('/attendance/web/stats', {
      projectId: 7,
      date: '2026-09-03',
      approvalStatus: 'PENDING',
      requiresApproval: false,
      search: 'ra',
    });
    expect(stats.present).toBe(50);
    expect(stats.byStatus.LATE).toBe(4);
    expect(stats.attendanceRate).toBe(91.7);
  });

  test('an empty day reads its rate and average as null', async () => {
    spyOn(api, 'get').mockResolvedValue({
      ...body,
      total: 0,
      present: 0,
      pendingApproval: 0,
      averageWorkHours: null,
      attendanceRate: undefined,
    });

    const stats = await attendanceService.getStats({ projectId: 7, date: '2026-09-03' });

    expect(stats.averageWorkHours).toBeNull();
    expect(stats.attendanceRate).toBeNull();
  });

  test('a body without the counts is an error', async () => {
    spyOn(api, 'get').mockResolvedValue({ total: 2 });

    await expect(
      attendanceService.getStats({ projectId: 7, date: '2026-09-03' })
    ).rejects.toThrow();
  });
});

describe('writes refetch the figures and leave the cached object alone', () => {
  const statsKey = attendanceKeys.stats({ projectId: 7, date: '2026-09-03' });
  const listKey = attendanceKeys.byProject({ projectId: 7, date: '2026-09-03' });
  const record = { id: 1, employeeId: 3, approvalStatus: 'approved' };

  test('approving a day', async () => {
    const client = newClient();
    client.setQueryData(statsKey, body);
    client.setQueryData(listKey, { content: [{ id: 1, employeeId: 3, approvalStatus: 'pending' }] });
    stub(attendanceService, 'approve', record);

    await mutate(useApproveAttendance, { id: 1, approvalStatus: 'APPROVED' }, client);

    expect(client.getQueryData(statsKey)).toEqual(body);
    expect(invalidated(client, { figures: statsKey })).toEqual(['figures']);
  });

  test('marking absent and deleting a day', async () => {
    const client = newClient();
    client.setQueryData(statsKey, body);
    stub(attendanceService, 'markAbsent', record);
    stub(attendanceService, 'deleteAttendance', undefined);

    await mutate(useMarkAbsent, { employeeId: 3, projectId: 7, date: '2026-09-03' }, client);
    expect(invalidated(client, { figures: statsKey })).toEqual(['figures']);

    client.setQueryData(statsKey, body);
    await mutate(useDeleteAttendance, 1, client);
    expect(invalidated(client, { figures: statsKey })).toEqual(['figures']);
  });

  test('deciding a regularization', async () => {
    const client = newClient();
    client.setQueryData(statsKey, body);
    stub(attendanceRegularizationService, 'process', {
      id: 9,
      attendanceId: 1,
      employeeId: 3,
      status: 'APPROVED',
    });

    await mutate(
      useProcessRegularization,
      { id: 9, status: 'APPROVED', approvedBy: 'a' },
      client
    );

    expect(invalidated(client, { figures: statsKey })).toEqual(['figures']);
  });
});
