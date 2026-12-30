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
  const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
  const orgRow = (n: number) => ({ id: uuid(n), code: `code-${n}`, name: `Row ${n}` });
  const catalogueRow = (n: number) => ({ code: `code-${n}`, name: `Row ${n}` });
  const calendarRow = (n: number) => ({ id: n, leaveRequestId: 1, employeeId: 1 });
  const prices = { monthlyPrice: 0, annualPrice: 0 };

  type Case = readonly [
    label: string,
    load: () => Promise<unknown[]>,
    url: string,
    query: Record<string, unknown>,
    row: (n: number) => unknown,
    key: (row: never) => unknown,
    keys: unknown[],
  ];

  const byCode = (row: { code: string }) => row.code;
  const byId = (row: { id: unknown }) => row.id;

  const cases = async (): Promise<Case[]> => {
    const { tradeService, elementTypeService } = await import('./trade-service');
    const { observationService } = await import('./observation-service');
    const { leaveService } = await import('./leave-service');
    const { billingService } = await import('./billing-service');
    const codes = ['code-1', 'code-2'];
    return [
      ['trades', () => tradeService.list(), '/inspections/web/trades', {}, orgRow, byCode, codes],
      ['retired trades too', () => tradeService.list(true), '/inspections/web/trades', { includeInactive: true }, orgRow, byCode, codes],
      ['trade catalogue', () => tradeService.catalogue(), '/inspections/web/trades/catalogue', {}, catalogueRow, byCode, codes],
      ['element types', () => elementTypeService.list(), '/inspections/web/element-types', {}, orgRow, byCode, codes],
      ['element type catalogue', () => elementTypeService.catalogue(), '/inspections/web/element-types/catalogue', {}, catalogueRow, byCode, codes],
      ['observation evidence', () => observationService.getEvidence('o-1'), '/inspections/web/observations/o-1/evidence', {}, (n) => ({ id: n }), byId, [1, 2]],
      ['organization calendar', () => leaveService.getOrganizationCalendar(3, range.startDate, range.endDate), '/leave-calendar/web/organization', { organizationId: 3, ...range }, calendarRow, byId, [1, 2]],
      ['department calendar', () => leaveService.getDepartmentCalendar(3, 'Civil', range.startDate, range.endDate), '/leave-calendar/web/department', { organizationId: 3, department: 'Civil', ...range }, calendarRow, byId, [1, 2]],
      ['employee calendar', () => leaveService.getEmployeeCalendar(5, range.startDate, range.endDate), '/leave-calendar/web/employee', { employeeId: 5, ...range }, calendarRow, byId, [1, 2]],
      ['team calendar', () => leaveService.getTeamCalendar(5, range.startDate, range.endDate), '/leave-calendar/web/team', { managerId: 5, ...range }, calendarRow, byId, [1, 2]],
      ['public plans', () => billingService.listPublicPlans(), '/billing/plans/web/public', {}, (n) => ({ id: n, code: `P${n}`, ...prices }), byId, [1, 2]],
      ['subscription history', () => billingService.getSubscriptionHistory(), '/billing/subscriptions/web/history', {}, (n) => ({ id: n, status: 'ACTIVE', plan: { id: 3, code: 'PRO', ...prices } }), byId, [1, 2]],
      ['billing events', () => billingService.listBillingEvents(), '/billing/events/web', {}, (n) => ({ id: n, eventType: 'subscription.charged', amountPaise: 100 }), byId, [1, 2]],
    ];
  };

  test('each read follows every page and returns the rows in page order', async () => {
    for (const [label, load, url, query, row, key, keys] of await cases()) {
      get = spyOn(api, 'get').mockImplementation((async (
        _url: string,
        q: { pageNo: number }
      ) => envelope(q.pageNo, 2, [row(q.pageNo + 1)])) as never);

      const rows = await load();

      expect({ label, keys: rows.map((r) => key(r as never)) }).toEqual({ label, keys });
      expect({ label, calls: get.mock.calls }).toEqual({
        label,
        calls: [
          [url, { ...query, pageNo: 0, pageSize: ALL_PAGES_SIZE }],
          [url, { ...query, pageNo: 1, pageSize: ALL_PAGES_SIZE }],
        ],
      });
      get.mockRestore();
      get = undefined;
    }
  });

  test('a bare array from an older backend is still the whole calendar', async () => {
    const { leaveService } = await import('./leave-service');
    get = spyOn(api, 'get').mockResolvedValue([calendarRow(1), calendarRow(2)] as never);

    const rows = await leaveService.getTeamCalendar(5, range.startDate, range.endDate);

    expect(rows.map((row) => row.id)).toEqual([1, 2]);
    expect(get.mock.calls).toHaveLength(1);
  });
});

describe('the project, finance and issue lists moved onto the envelope', () => {
  let get: ReturnType<typeof spyOn> | undefined;
  afterEach(() => get?.mockRestore());

  const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
  const byUuid = (row: { id: unknown }) => row.id;
  const byId = (row: { id: unknown }) => row.id;
  const uuids = [uuid(1), uuid(2)];
  const issueRow = (n: number) => ({ id: n, type: 'quality', status: 'open' });

  type Case = readonly [
    label: string,
    load: () => Promise<unknown[]>,
    url: string,
    query: Record<string, unknown>,
    row: (n: number) => unknown,
    key: (row: never) => unknown,
    keys: unknown[],
  ];

  const cases = async (): Promise<Case[]> => {
    const { financeAccountService } = await import('./finance-account-service');
    const { financeBankAccountService } = await import('./finance-bank-account-service');
    const { financeCostCategoryService } = await import('./finance-cost-category-service');
    const { financePostingAccountService } = await import('./finance-posting-account-service');
    const { financeProjectBudgetService } = await import('./finance-project-budget-service');
    const { spatialService } = await import('./spatial-service');
    const { riskService } = await import('./risk-service');
    const { projectService } = await import('./project-service');
    const { issueService } = await import('./issue-service');
    const { issueCommentService } = await import('./issue-comment-service');
    const idRow = (n: number) => ({ id: uuid(n) });
    return [
      ['ledger accounts', () => financeAccountService.list(), '/finance/accounts/web', {}, idRow, byUuid, uuids],
      ['ledger accounts, inactive too', () => financeAccountService.list(false), '/finance/accounts/web', { activeOnly: false }, idRow, byUuid, uuids],
      ['account tree roots', () => financeAccountService.getTree(), '/finance/accounts/web/tree', {}, idRow, byUuid, uuids],
      ['company bank accounts', () => financeBankAccountService.list(true), '/finance/company-bank-accounts/web', { activeOnly: true }, idRow, byUuid, uuids],
      ['cost categories', () => financeCostCategoryService.list(), '/finance/cost-categories/web', {}, idRow, byUuid, uuids],
      ['posting accounts', () => financePostingAccountService.list(), '/finance/posting-accounts/web', {}, (n) => ({ accountId: uuid(n) }), (row: { accountId: string }) => row.accountId, uuids],
      ['project budget', () => financeProjectBudgetService.getBudget(7), '/finance/projects/7/budget/web', {}, (n) => ({ id: uuid(n), projectId: 7, costCategoryId: uuid(n), allocatedAmount: 0 }), byUuid, uuids],
      ['site structure roots', () => spatialService.getTree(7), '/project/7/spatial', {}, idRow, byUuid, uuids],
      ['archived site structure too', () => spatialService.getTree(7, true), '/project/7/spatial', { includeArchived: true }, idRow, byUuid, uuids],
      ['risk register', () => riskService.list(7), '/project/7/risks/web', {}, (n) => ({ id: n }), byId, ['1', '2']],
      ['an employee\'s projects', () => projectService.getProjectsByEmployee(4), '/project/web/employees/4', {}, (n) => ({ id: n }), byId, [1, 2]],
      ['a project\'s employees', () => projectService.getEmployeesByProject(7), '/project/web/7/employees', {}, (n) => ({ id: n, organizationId: 1 }), byId, [1, 2]],
      ['a project\'s issues', () => issueService.getByProjectId(7), '/issues/web/project/7', {}, issueRow, byId, [1, 2]],
      ['a task\'s issues', () => issueService.getByTaskId(9), '/issues/web/task-id/9', {}, issueRow, byId, [1, 2]],
      ['issue comments', () => issueCommentService.getAll(), '/issues/comments/web', {}, (n) => ({ id: n }), byId, [1, 2]],
      ['an issue\'s comments', () => issueCommentService.getByIssueId(3), '/issues/comments/web/issue-id/3', {}, (n) => ({ id: n }), byId, [1, 2]],
    ];
  };

  test('each read follows every page and returns the rows in page order', async () => {
    for (const [label, load, url, query, row, key, keys] of await cases()) {
      get = spyOn(api, 'get').mockImplementation((async (
        _url: string,
        q: { pageNo: number }
      ) => envelope(q.pageNo, 2, [row(q.pageNo + 1)])) as never);

      const rows = await load();

      expect({ label, keys: rows.map((r) => key(r as never)) }).toEqual({ label, keys });
      expect({ label, calls: get.mock.calls }).toEqual({
        label,
        calls: [
          [url, { ...query, pageNo: 0, pageSize: ALL_PAGES_SIZE }],
          [url, { ...query, pageNo: 1, pageSize: ALL_PAGES_SIZE }],
        ],
      });
      get.mockRestore();
      get = undefined;
    }
  });

  test('a bare array from an older backend is still the whole list', async () => {
    const { issueService } = await import('./issue-service');
    get = spyOn(api, 'get').mockResolvedValue([issueRow(1), issueRow(2)] as never);

    const rows = await issueService.getByProjectId(7);

    expect(rows.map((row) => row.id)).toEqual([1, 2]);
    expect(get.mock.calls).toHaveLength(1);
  });
});

describe('procurement reads of a whole list', () => {
  let get: ReturnType<typeof spyOn> | undefined;
  afterEach(() => get?.mockRestore());

  const reads = async () => {
    const { vendorService } = await import('./vendor-service');
    const { materialConsumptionService } =
      await import('./material-consumption-service');
    const { purchaseOrderItemsService } =
      await import('./purchase-order-items-service');
    return [
      () => vendorService.search('cement'),
      () => vendorService.getContacts(1),
      () => vendorService.getTaxIdentifiers(1),
      () => vendorService.getBankAccounts(1),
      () => materialConsumptionService.getByMaterial(1),
      () => materialConsumptionService.getByType('TRANSFERRED' as never),
      () => materialConsumptionService.getByTask(1),
      () => materialConsumptionService.getByDateRange('a', 'b'),
      () => purchaseOrderItemsService.getByPurchaseOrder(1),
      () => purchaseOrderItemsService.getByMaterial(1),
    ];
  };

  test('each asks for the second page when the first says there is one', async () => {
    for (const read of await reads()) {
      get = spyOn(api, 'get').mockImplementation((async (
        _path: string,
        params: { pageNo: number }
      ) => envelope(params.pageNo, 2, [])) as never);
      // An empty page ends the walk, so give page 0 a row the parser never sees.
      get.mockImplementationOnce((async () => ({
        ...envelope(0, 2, []),
        content: [null],
      })) as never);

      await read().catch(() => undefined);

      expect(
        get.mock.calls.map(
          (call: unknown[]) => (call[1] as { pageNo: number }).pageNo
        )
      ).toEqual([0, 1]);
      get.mockRestore();
    }
  });

  test('a bare array from an older backend still reads', async () => {
    get = spyOn(api, 'get').mockResolvedValue([] as never);
    for (const read of await reads()) {
      expect(await read()).toEqual([]);
    }
  });
});
