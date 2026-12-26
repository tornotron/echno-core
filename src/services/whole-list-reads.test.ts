import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api } from '../lib/api/api-client';
import {
  ALL_PAGES_LIMIT,
  ALL_PAGES_SIZE,
  readAllPages,
} from '../lib/utils/page';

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

  test('fails rather than pass part of a list off as all of it', async () => {
    let calls = 0;
    const tooLong = readAllPages(async (page) => {
      calls += 1;
      return envelope(page, ALL_PAGES_LIMIT + 5, [page]);
    });
    await expect(tooLong).rejects.toThrow('too long');
    expect(calls).toBe(ALL_PAGES_LIMIT);

    const broken = readAllPages(async (page) =>
      page === 0 ? envelope(0, 2, [1]) : null
    );
    await expect(broken).rejects.toThrow('could not be read');
  });
});

describe('a caller that names a page', () => {
  let get: ReturnType<typeof spyOn> | undefined;
  afterEach(() => get?.mockRestore());

  test('still gets that page alone', async () => {
    const { ncrService } = await import('./ncr-service');
    const { checklistTemplateService } =
      await import('./checklist-template-service');
    get = spyOn(api, 'get').mockResolvedValue(envelope(1, 3, []) as never);

    await ncrService.getAll({ page: 1, size: 1 });
    await checklistTemplateService.getAll({ page: 1 });

    expect(get.mock.calls.map((call: unknown[]) => call[1])).toEqual([
      { page: 1, size: 1 },
      { page: 1 },
    ]);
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

describe('getAll on a list the unpaged endpoint cuts at 500 rows', () => {
  let get: ReturnType<typeof spyOn> | undefined;
  afterEach(() => get?.mockRestore());

  test.each([
    ['./materials-service', 'materialsService', '/materials/web/all'],
    ['./task-service', 'taskService', '/tasks/web/paginated'],
    ['./employee-service', 'employeeService', '/employee/web/paginated'],
    ['./project-service', 'projectService', '/project/web/paginated'],
    ['./issue-service', 'issueService', '/issues/web/paginated'],
    ['./vendor-service', 'vendorService', '/vendors/web/all'],
    ['./grn-service', 'grnService', '/grns/web/all'],
    [
      './purchase-orders-service',
      'purchaseOrdersService',
      '/purchase-orders/web/all',
    ],
    [
      './site-transfers-service',
      'siteTransfersService',
      '/site-transfers/web/all',
    ],
    [
      './storage-locations-service',
      'storageLocationsService',
      '/storage-locations/web/all',
    ],
    [
      './material-consumption-service',
      'materialConsumptionService',
      '/material-consumptions/web/all',
    ],
    [
      './inventory-transactions-service',
      'inventoryTransactionsService',
      '/inventory-transactions/web/all',
    ],
  ])('%s follows every page', async (path, name, url) => {
    const service = (await import(path))[name];
    get = spyOn(api, 'get').mockImplementation((async (
      _url: string,
      query: { pageNo: number }
    ) => envelope(query.pageNo, 2, [{}])) as never);

    // The stand-in rows are not valid records, so only the requests are read.
    await service.getAll().catch(() => {});

    expect(get.mock.calls).toEqual([
      [url, { pageNo: 0, pageSize: ALL_PAGES_SIZE }],
      [url, { pageNo: 1, pageSize: ALL_PAGES_SIZE }],
    ]);
  });
});
