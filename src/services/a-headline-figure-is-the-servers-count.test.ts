/**
 * The figures on the inspection, NCR, project and issue screens.
 *
 * The screens used to count the rows they had loaded, so past one page (or
 * one capped read) every figure but the total quietly described the first
 * rows only. These read the backend's own counts (echno-backend#1130), and
 * the tests pin the request each sends and that the parsers keep the
 * backend's figures as they are, filling only what an older backend left out.
 */
import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api } from '../lib/api/api-client';
import { inspectionService } from './inspection-service';
import { issueService } from './issue-service';
import { ncrService } from './ncr-service';
import { projectService } from './project-service';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

afterEach(() => {
  (api.get as unknown as { mockRestore?: () => void }).mockRestore?.();
});

const inspectionFigures: Raw = {
  total: 156,
  byStatus: { scheduled: 3, passed: 140, 'passed-with-remarks': 4, failed: 9 },
  byCategory: { 'qa-qc': 150, safety: 6 },
  byResult: { passed: 140 },
  open: 3,
  overdue: 1,
  concluded: 153,
  awaitingVerdict: 0,
  passed: 144,
  failed: 9,
  passRate: 94.1,
  defectsFound: 12,
  averageCompliance: 88.5,
  from: '2026-12-01',
  to: '2026-12-31',
  previousPeriod: { total: 120, passRate: null, previousPeriod: null },
  somethingNew: 'ignored',
};

describe('inspection figures', () => {
  test('ask the stats endpoint with the listing filters, minus status and result', async () => {
    const get = spyOn(api, 'get').mockResolvedValue(inspectionFigures);

    const stats = await inspectionService.getStats({
      projectId: 4,
      category: 'qa-qc',
      status: 'passed',
      result: 'failed',
      from: '2026-12-01',
      to: '2026-12-31',
    });

    expect(get).toHaveBeenCalledWith('/inspections/web/stats', {
      projectId: 4,
      category: 'qa-qc',
      from: '2026-12-01',
      to: '2026-12-31',
    });
    expect(stats.total).toBe(156);
    expect(stats.passRate).toBe(94.1);
    expect(stats.byStatus['passed-with-remarks']).toBe(4);
    expect(stats.previousPeriod?.total).toBe(120);
    expect(stats.previousPeriod?.passRate).toBeNull();
    expect(stats.previousPeriod?.open).toBe(0);
    expect(stats.previousPeriod?.previousPeriod).toBeNull();
  });
});

describe('NCR figures', () => {
  test('send category and the period with the register filters', async () => {
    const get = spyOn(api, 'get').mockResolvedValue({
      total: 7,
      open: 4,
      awaitingAction: 3,
      overdue: 1,
      byStatus: { closed: 3, assigned: 3, verified: 1 },
      bySeverity: { critical: 2, major: 5, minor: 0 },
      awaitingActionBySeverity: { critical: 1, major: 2, minor: 0 },
      averageDaysToClose: 4.5,
      from: null,
      to: null,
      previousPeriod: null,
    });

    const stats = await ncrService.getStats({ projectId: 2, category: 'safety', from: '2026-12-01' });

    expect(get).toHaveBeenCalledWith('/ncrs/web/stats', {
      projectId: 2,
      category: 'safety',
      from: '2026-12-01',
    });
    expect(stats.awaitingAction).toBe(3);
    expect(stats.awaitingActionBySeverity.critical).toBe(1);
    expect(stats.averageDaysToClose).toBe(4.5);
    expect(stats.previousPeriod).toBeNull();
  });
});

describe('project figures', () => {
  test('come from the stats endpoint, with a null average kept null', async () => {
    const get = spyOn(api, 'get').mockResolvedValue({
      total: 0,
      byStatus: { open: 0 },
      active: 0,
      completed: 0,
      cities: 0,
      workforce: 0,
      averageProgress: null,
    });

    const stats = await projectService.getStats({ search: 'tower' });

    expect(get).toHaveBeenCalledWith('/project/web/stats', { search: 'tower' });
    expect(stats.averageProgress).toBeNull();
    expect(stats.total).toBe(0);
  });
});

describe('issue figures', () => {
  test('read open and blocked from the backend, and send mine', async () => {
    const get = spyOn(api, 'get').mockResolvedValue({
      total: 5,
      byStatus: { open: 1, blocked: 2, closed: 2 },
      open: 3,
      blocked: 2,
    });

    const stats = await issueService.getStats({ mine: true });

    expect(get).toHaveBeenCalledWith('/issues/web/stats', { mine: true });
    expect(stats.open).toBe(3);
    expect(stats.blocked).toBe(2);
  });

  test('work open and blocked out of byStatus when an older backend leaves them out', async () => {
    spyOn(api, 'get').mockResolvedValue({
      total: 6,
      byStatus: { open: 1, inProgress: 2, blocked: 1, resolved: 1, closed: 1 },
    });

    const stats = await issueService.getStats();

    expect(stats.open).toBe(4);
    expect(stats.blocked).toBe(1);
  });
});
