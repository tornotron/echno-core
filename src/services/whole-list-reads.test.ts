import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api } from '../lib/api/api-client';
import { ALL_PAGES_LIMIT, ALL_PAGES_SIZE, readAllPages } from '../lib/utils/page';

const envelope = (page: number, totalPages: number, content: unknown[]) => ({
  content,
  page,
  size: ALL_PAGES_SIZE,
  totalElements: totalPages * content.length,
  totalPages,
});

describe('readAllPages', () => {
  test('follows the pages to the last one and joins their rows', async () => {
    const asked: number[] = [];
    const rows = await readAllPages(async (page) => {
      asked.push(page);
      return envelope(page, 3, [page * 2, page * 2 + 1]);
    });
    expect(rows).toEqual([0, 1, 2, 3, 4, 5]);
    expect(asked).toEqual([0, 1, 2]);
  });

  test('hands back a bare array or an unexpected shape as it came', async () => {
    expect(await readAllPages(async () => [1, 2])).toEqual([1, 2]);
    expect(await readAllPages(async () => null)).toBeNull();
  });

  test('stops at the page limit', async () => {
    let calls = 0;
    const rows = await readAllPages(async (page) => {
      calls += 1;
      return envelope(page, ALL_PAGES_LIMIT + 5, [page]);
    });
    expect(calls).toBe(ALL_PAGES_LIMIT);
    expect(rows).toHaveLength(ALL_PAGES_LIMIT);
  });
});

describe('a paged read of a whole list', () => {
  let get: ReturnType<typeof spyOn> | undefined;
  afterEach(() => get?.mockRestore());

  test('the /web/all reads take their rows from the envelope', async () => {
    const { grnService } = await import('./grn-service');
    const { purchaseOrdersService } = await import('./purchase-orders-service');
    const { siteTransfersService } = await import('./site-transfers-service');
    get = spyOn(api, 'get').mockResolvedValue(envelope(0, 1, []) as never);

    expect(await grnService.getAllPaginated()).toEqual([]);
    expect(await purchaseOrdersService.getAllPaginated()).toEqual([]);
    expect(await siteTransfersService.getAllPaginated()).toEqual([]);
  });
});
