/**
 * Indent, purchase order, labour and vendor figures (echno-backend#1130): the
 * request each read sends, and that a payload missing a figure fails the read
 * rather than showing a zero.
 */
import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api } from '../lib/api/api-client';
import { indentsService } from './indents-service';
import { labourService } from './labour-service';
import { purchaseOrdersService } from './purchase-orders-service';
import { vendorService } from './vendor-service';

afterEach(() => {
  (api.get as unknown as { mockRestore?: () => void }).mockRestore?.();
});

describe('indent counts', () => {
  test('send the project and mine, and keep the counts', async () => {
    const get = spyOn(api, 'get').mockResolvedValue({
      total: 6,
      byStatus: { ON_SITE: 2, DELAYED: 0, PENDING: 3, ORDERED: 1, CANCELLED: 0 },
      open: 4,
      overdue: 1,
    });

    const stats = await indentsService.getStats({ projectId: 9, mine: true });

    expect(get).toHaveBeenCalledWith('/indents/web/stats', {
      projectId: 9,
      mine: true,
    });
    expect(stats.byStatus.PENDING).toBe(3);
    expect(stats.overdue).toBe(1);
  });

  test('a body without the counts is an error', async () => {
    spyOn(api, 'get').mockResolvedValue({ total: 2 });

    await expect(indentsService.getStats()).rejects.toThrow();
  });
});

describe('purchase order figures', () => {
  test('send the filters and keep the ordered value', async () => {
    const get = spyOn(api, 'get').mockResolvedValue({
      total: 3,
      byStatus: { DRAFT: 1, APPROVED: 1, SENT_TO_VENDOR: 1 },
      open: 2,
      overdueDeliveries: 0,
      orderedValue: 1250.5,
    });

    const stats = await purchaseOrdersService.getStats({ vendorId: 2 });

    expect(get).toHaveBeenCalledWith('/purchase-orders/web/stats', {
      vendorId: 2,
    });
    expect(stats.orderedValue).toBe(1250.5);
    expect(stats.byStatus.SENT_TO_VENDOR).toBe(1);
  });

  test('a null figure is an error, never a zero', async () => {
    spyOn(api, 'get').mockResolvedValue({
      total: 3,
      byStatus: {},
      open: 2,
      overdueDeliveries: 0,
      orderedValue: null,
    });

    await expect(purchaseOrdersService.getStats()).rejects.toThrow();
  });
});

describe('labour counts', () => {
  test('send the project and keep the counts', async () => {
    const get = spyOn(api, 'get').mockResolvedValue({
      total: 12,
      byStatus: { ACTIVE: 9, INACTIVE: 1, ON_LEAVE: 2, TERMINATED: 0 },
      byEmploymentType: { DAILY_WAGE: 10, MONTHLY: 2, CONTRACT: 0, PIECE_RATE: 0 },
      active: 9,
      onLeave: 2,
    });

    const stats = await labourService.getStats({ projectId: 4 });

    expect(get).toHaveBeenCalledWith('/labour/web/stats', { projectId: 4 });
    expect(stats.active).toBe(9);
    expect(stats.byEmploymentType.DAILY_WAGE).toBe(10);
  });

  test('a body without the counts is an error', async () => {
    spyOn(api, 'get').mockResolvedValue({ total: 1, active: 1 });

    await expect(labourService.getStats()).rejects.toThrow();
  });
});

describe('vendor figures', () => {
  const counts = {
    total: 5,
    byStatus: { ACTIVE: 4, INACTIVE: 1, SUSPENDED: 0, BLACKLISTED: 0 },
    byType: { MATERIALS: 5 },
    active: 4,
  };

  test('keep the money the caller can see', async () => {
    const get = spyOn(api, 'get').mockResolvedValue({
      ...counts,
      purchaseValue: 9000,
      outstanding: 1200,
    });

    const stats = await vendorService.getStats();

    expect(get).toHaveBeenCalledWith('/vendors/web/stats');
    expect(stats.purchaseValue).toBe(9000);
    expect(stats.outstanding).toBe(1200);
  });

  test('a money figure the caller may not read stays null', async () => {
    spyOn(api, 'get').mockResolvedValue({
      ...counts,
      purchaseValue: null,
      outstanding: null,
    });

    const stats = await vendorService.getStats();

    expect(stats.purchaseValue).toBeNull();
    expect(stats.outstanding).toBeNull();
  });

  test('a missing money figure is an error', async () => {
    spyOn(api, 'get').mockResolvedValue(counts);

    await expect(vendorService.getStats()).rejects.toThrow();
  });
});
