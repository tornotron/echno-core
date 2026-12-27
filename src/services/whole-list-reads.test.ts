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
    const { inventoryTransactionsService } = await import(
      './inventory-transactions-service'
    );
    get = spyOn(api, 'get').mockResolvedValue(envelope(0, 1, []) as never);

    expect(await grnService.getAllPaginated()).toEqual([]);
    expect(await purchaseOrdersService.getAllPaginated()).toEqual([]);
    expect(await siteTransfersService.getAllPaginated()).toEqual([]);
  });
});

describe('a named page of the stock ledger', () => {
  let get: ReturnType<typeof spyOn> | undefined;
  afterEach(() => get?.mockRestore());

  test('returns the rows of the envelope it asked for', async () => {
    const { inventoryTransactionsService } = await import(
      './inventory-transactions-service'
    );
    get = spyOn(api, 'get').mockResolvedValue(envelope(1, 3, [ledgerRow(1)]) as never);

    const rows = await inventoryTransactionsService.getAllPaginated(1, 10);

    expect(rows.map((tx) => tx.id)).toEqual([1]);
    expect(get).toHaveBeenCalledWith('/inventory-transactions/web/all', {
      pageNo: 1,
      pageSize: 10,
    });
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

const ledgerRow = (id: number) => ({
  id,
  transactionDate: '2026-01-01T00:00:00Z',
  materialId: 2,
  projectId: 3,
  storageLocationId: 4,
  quantityChanged: -5,
  transactionType: 'GRN',
  createdBy: { id: 7, employeeName: 'Asha' },
});

describe('the lists the backend moved onto the envelope in echno-backend#918', () => {
  let get: ReturnType<typeof spyOn> | undefined;
  afterEach(() => get?.mockRestore());

  const pagedTwice = () =>
    spyOn(api, 'get').mockImplementation((async (
      _url: string,
      query: { pageNo: number }
    ) => envelope(query.pageNo, 2, [{}])) as never);

  test.each([
    ['getByMaterial', [4], '/inventory-transactions/web/material/4', {}],
    ['getByType', ['GRN'], '/inventory-transactions/web/type/GRN', {}],
    [
      'getByDateRange',
      ['2026-12-01T00:00:00', '2026-12-31T23:59:59'],
      '/inventory-transactions/web/date-range',
      { startDate: '2026-12-01T00:00:00', endDate: '2026-12-31T23:59:59' },
    ],
    [
      'getByStorageLocation',
      [2],
      '/inventory-transactions/web/storage-location/2',
      {},
    ],
    [
      'getByStorageLocationAndMaterial',
      [2, 4, 6],
      '/inventory-transactions/web/storage-location/2/material/4/project/6',
      {},
    ],
  ] as const)('inventory %s follows every page', async (method, args, url, query) => {
    const { inventoryTransactionsService } = await import(
      './inventory-transactions-service'
    );
    get = spyOn(api, 'get').mockImplementation((async (
      _url: string,
      q: { pageNo: number }
    ) => envelope(q.pageNo, 2, [ledgerRow(q.pageNo + 1)])) as never);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows = await (inventoryTransactionsService as any)[method](...args);

    expect(rows.map((tx: { id: number }) => tx.id)).toEqual([1, 2]);
    expect(get.mock.calls).toEqual([
      [url, { ...query, pageNo: 0, pageSize: ALL_PAGES_SIZE }],
      [url, { ...query, pageNo: 1, pageSize: ALL_PAGES_SIZE }],
    ]);
  });

  test.each([
    ['listBoqItems', [3], '/contract-billing/web/contracts/3/boq-items', {}],
    ['listDeductionRules', [3], '/contract-billing/web/contracts/3/deduction-rules', {}],
    [
      'listRequirements',
      [3, 4],
      '/contract-billing/web/contracts/3/milestones/4/requirements',
      {},
    ],
    ['getEvents', ['b'], '/contract-billing/web/bills/b/events', {}],
    ['getDocuments', ['b'], '/contract-billing/web/bills/b/documents', {}],
    [
      'listActivity',
      [{ projectId: 7, limit: 8 }],
      '/contract-billing/web/activity',
      { projectId: 7, limit: 8 },
    ],
  ] as const)('contract billing %s follows every page', async (method, args, url, query) => {
    const { contractBillingService } = await import('./contract-billing-service');
    get = pagedTwice();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (contractBillingService as any)[method](...args).catch(() => {});

    expect(get.mock.calls).toEqual([
      [url, { ...query, pageNo: 0, pageSize: ALL_PAGES_SIZE }],
      [url, { ...query, pageNo: 1, pageSize: ALL_PAGES_SIZE }],
    ]);
  });

  test('the rows of every page come back in page order', async () => {
    const { contractBillingService } = await import('./contract-billing-service');
    get = spyOn(api, 'get').mockImplementation((async (
      _url: string,
      q: { pageNo: number }
    ) =>
      envelope(q.pageNo, 2, [{ id: q.pageNo + 1, rate: 10, amount: 100 }])) as never);

    const items = await contractBillingService.listBoqItems(3);

    expect(items.map((item) => item.id)).toEqual(['1', '2']);
  });

  test('a bare array from an older backend is still the whole list', async () => {
    const { contractBillingService } = await import('./contract-billing-service');
    get = spyOn(api, 'get').mockResolvedValue([] as never);

    expect(await contractBillingService.listBoqItems(3)).toEqual([]);
    expect(get.mock.calls).toHaveLength(1);
  });
});

describe('the inspection, leave calendar and billing lists moved onto the envelope', () => {
  let get: ReturnType<typeof spyOn> | undefined;
  afterEach(() => get?.mockRestore());

  const range = { startDate: '2026-12-01', endDate: '2026-12-31' };

  test.each([
    ['tradeService', 'list', [], '/inspections/web/trades', {}],
    ['tradeService', 'list', [true], '/inspections/web/trades', { includeInactive: true }],
    ['tradeService', 'catalogue', [], '/inspections/web/trades/catalogue', {}],
    ['elementTypeService', 'list', [], '/inspections/web/element-types', {}],
    ['elementTypeService', 'catalogue', [], '/inspections/web/element-types/catalogue', {}],
  ] as const)('%s.%s follows every page', async (service, method, args, url, query) => {
    const services = await import('./trade-service');
    get = spyOn(api, 'get').mockImplementation((async (
      _url: string,
      q: { pageNo: number }
    ) => envelope(q.pageNo, 2, [{}])) as never);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (services as any)[service][method](...args).catch(() => {});

    expect(get.mock.calls).toEqual([
      [url, { ...query, pageNo: 0, pageSize: ALL_PAGES_SIZE }],
      [url, { ...query, pageNo: 1, pageSize: ALL_PAGES_SIZE }],
    ]);
  });

  test('an observation\'s evidence follows every page', async () => {
    const { observationService } = await import('./observation-service');
    get = spyOn(api, 'get').mockImplementation((async (
      _url: string,
      q: { pageNo: number }
    ) => envelope(q.pageNo, 2, [{}])) as never);

    await observationService.getEvidence('o-1').catch(() => {});

    expect(get.mock.calls).toEqual([
      ['/inspections/web/observations/o-1/evidence', { pageNo: 0, pageSize: ALL_PAGES_SIZE }],
      ['/inspections/web/observations/o-1/evidence', { pageNo: 1, pageSize: ALL_PAGES_SIZE }],
    ]);
  });

  test.each([
    [
      'getOrganizationCalendar',
      [3, range.startDate, range.endDate],
      '/leave-calendar/web/organization',
      { organizationId: 3, ...range },
    ],
    [
      'getDepartmentCalendar',
      [3, 'Civil', range.startDate, range.endDate],
      '/leave-calendar/web/department',
      { organizationId: 3, department: 'Civil', ...range },
    ],
    [
      'getEmployeeCalendar',
      [5, range.startDate, range.endDate],
      '/leave-calendar/web/employee',
      { employeeId: 5, ...range },
    ],
    [
      'getTeamCalendar',
      [5, range.startDate, range.endDate],
      '/leave-calendar/web/team',
      { managerId: 5, ...range },
    ],
  ] as const)('leave %s follows every page', async (method, args, url, query) => {
    const { leaveService } = await import('./leave-service');
    get = spyOn(api, 'get').mockImplementation((async (
      _url: string,
      q: { pageNo: number }
    ) => envelope(q.pageNo, 2, [{}])) as never);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (leaveService as any)[method](...args).catch(() => {});

    expect(get.mock.calls).toEqual([
      [url, { ...query, pageNo: 0, pageSize: ALL_PAGES_SIZE }],
      [url, { ...query, pageNo: 1, pageSize: ALL_PAGES_SIZE }],
    ]);
  });

  test.each([
    ['listPublicPlans', '/billing/plans/web/public'],
    ['getSubscriptionHistory', '/billing/subscriptions/web/history'],
    ['listBillingEvents', '/billing/events/web'],
  ] as const)('billing %s follows every page', async (method, url) => {
    const { billingService } = await import('./billing-service');
    get = spyOn(api, 'get').mockImplementation((async (
      _url: string,
      q: { pageNo: number }
    ) => envelope(q.pageNo, 2, [{}])) as never);

    await billingService[method]().catch(() => {});

    expect(get.mock.calls).toEqual([
      [url, { pageNo: 0, pageSize: ALL_PAGES_SIZE }],
      [url, { pageNo: 1, pageSize: ALL_PAGES_SIZE }],
    ]);
  });

  test('a bare array from an older backend is still the whole calendar', async () => {
    const { leaveService } = await import('./leave-service');
    get = spyOn(api, 'get').mockResolvedValue([] as never);

    expect(await leaveService.getTeamCalendar(5, range.startDate, range.endDate)).toEqual([]);
    expect(get.mock.calls).toHaveLength(1);
  });
});
