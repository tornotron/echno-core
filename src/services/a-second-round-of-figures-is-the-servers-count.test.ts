/**
 * Task, goods receipt and project activity figures (echno-backend#1130): the
 * request each read sends, and that a payload missing a figure fails the read
 * rather than showing a zero.
 */
import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api } from '../lib/api/api-client';
import { grnService } from './grn-service';
import { projectService } from './project-service';
import { taskService } from './task-service';

afterEach(() => {
  (api.get as unknown as { mockRestore?: () => void }).mockRestore?.();
});

describe('task figures', () => {
  test('send the filters and mine, and keep the counts', async () => {
    const get = spyOn(api, 'get').mockResolvedValue({
      total: 7,
      byStatus: { upcoming: 2, onGoing: 3, onHold: 0, completed: 2 },
      active: 5,
      overdue: 1,
    });

    const stats = await taskService.getStats({ projectId: 4, mine: true });

    expect(get).toHaveBeenCalledWith('/tasks/web/stats', {
      projectId: 4,
      mine: true,
    });
    expect(stats.active).toBe(5);
    expect(stats.byStatus.onGoing).toBe(3);
  });

  test('a body without the counts is an error', async () => {
    spyOn(api, 'get').mockResolvedValue({});

    await expect(taskService.getStats()).rejects.toThrow();
  });
});

describe('goods receipt figures', () => {
  const figures = {
    total: 4,
    reversed: 1,
    overReceipts: 0,
    invoiceAmount: 120.5,
  };

  test('send the period and keep the one before', async () => {
    const get = spyOn(api, 'get').mockResolvedValue({
      ...figures,
      previousPeriod: { ...figures, total: 2, previousPeriod: null },
    });

    const stats = await grnService.getStats({
      from: '2026-12-01',
      to: '2026-12-31',
    });

    expect(get).toHaveBeenCalledWith('/grns/web/stats', {
      from: '2026-12-01',
      to: '2026-12-31',
    });
    expect(stats.invoiceAmount).toBe(120.5);
    expect(stats.previousPeriod?.total).toBe(2);
  });

  test('a null figure is an error, never a zero', async () => {
    spyOn(api, 'get').mockResolvedValue({ ...figures, total: null });

    await expect(grnService.getStats()).rejects.toThrow();
  });

  test('a body without the figures is an error', async () => {
    spyOn(api, 'get').mockResolvedValue({ total: 1 });

    await expect(grnService.getStats()).rejects.toThrow();
  });
});

describe('project activity', () => {
  test('asks for one month and reads its weeks', async () => {
    const get = spyOn(api, 'get').mockResolvedValue({
      year: 2026,
      month: 3,
      buckets: [{ number: 1, started: 2, completed: 0 }],
      years: [2026, 2025],
    });

    const activity = await projectService.getActivity({
      year: 2026,
      month: 3,
    });

    expect(get).toHaveBeenCalledWith('/project/web/stats/activity', {
      year: 2026,
      month: 3,
    });
    expect(activity.buckets[0].started).toBe(2);
  });

  test('a body without buckets is an error', async () => {
    spyOn(api, 'get').mockResolvedValue({ year: 2026 });

    await expect(projectService.getActivity()).rejects.toThrow();
  });
});
