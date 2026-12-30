/**
 * The request each finance service method sends, and what it does with a reply
 * it cannot read. Money moves through these calls, so the verb, the path and
 * the query or body are pinned per method.
 */
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';

import { api, ApiError } from '../lib/api/api-client';
import { logger } from '../lib/logger';
import { financeAccountService as accounts } from './finance-account-service';
import { financeBankAccountService as banks } from './finance-bank-account-service';
import { financeConstructionInvoiceService as siteInvoices } from './finance-construction-invoice-service';
import { financeConstructionPaymentService as sitePayments } from './finance-construction-payment-service';
import { financeCostCategoryService as categories } from './finance-cost-category-service';
import { financeCustomerService as customers } from './finance-customer-service';
import { financeExpenseService as expenses } from './finance-expense-service';
import { financeInvoiceService as invoices } from './finance-invoice-service';
import { financeJournalService as journal } from './finance-journal-service';
import { financePaymentService as payments } from './finance-payment-service';
import { CustomerPaymentStatus } from '../types/finance';
import { financePostingAccountService as postingAccounts } from './finance-posting-account-service';
import { financeProjectBudgetService as budgets } from './finance-project-budget-service';
import { financeReceiptService as receipts } from './finance-receipt-service';
import { financeReportsService as reports } from './finance-reports-service';
import { financeSettingsService as settings } from './finance-settings-service';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;
type Verb = 'get' | 'post' | 'put' | 'delete' | 'getBlob' | 'postFormData';
const VERBS: Verb[] = ['get', 'post', 'put', 'delete', 'getBlob', 'postFormData'];

const ID = '3f1c7e60-0f7a-4a1a-9a3e-2b7d5a1c9e01';

let calls: { verb: Verb; args: Raw[] }[] = [];
let reply: unknown;
let restore: (() => void)[] = [];

beforeEach(() => {
  calls = [];
  reply = {};
  restore = VERBS.map((verb) => {
    const spy = spyOn(api, verb).mockImplementation((async (...args: Raw[]) => {
      calls.push({ verb, args });
      return reply;
    }) as Raw);
    return () => spy.mockRestore();
  });
  const quiet = spyOn(logger, 'error').mockImplementation((() => {}) as Raw);
  restore.push(() => quiet.mockRestore());
});

afterEach(() => restore.forEach((undo) => undo()));

/** Runs the call, whatever the parser makes of the empty reply. */
async function sent(run: () => Promise<unknown>) {
  await run().catch((error) => {
    if (!(error instanceof ApiError)) throw error;
  });
  expect(calls).toHaveLength(1);
  return calls[0]!;
}

const A = '/finance/accounts/web';
const B = '/finance/company-bank-accounts/web';
const CI = '/finance/construction-invoices/web';
const CP = '/finance/construction-payments/web';
const CC = '/finance/cost-categories/web';
const CU = '/finance/customers/web';

type Case = [name: string, run: () => Promise<unknown>, verb: Verb, args: Raw[]];

const cases: Case[] = [
  ['accounts.list', () => accounts.list(), 'get', [A, { pageNo: 0, pageSize: 500 }]],
  ['accounts.list(false)', () => accounts.list(false), 'get', [A, { activeOnly: false, pageNo: 0, pageSize: 500 }]],
  ['accounts.getTree', () => accounts.getTree(), 'get', [`${A}/tree`, { pageNo: 0, pageSize: 500 }]],
  ['accounts.getById', () => accounts.getById(ID), 'get', [`${A}/${ID}`]],
  ['accounts.getByCode encodes', () => accounts.getByCode('10/1 a'), 'get', [`${A}/by-code/10%2F1%20a`]],
  ['accounts.create', () => accounts.create({ code: '1000', name: 'Cash' }), 'post', [A, { code: '1000', name: 'Cash' }]],
  ['accounts.update', () => accounts.update(ID, { code: '1100', name: 'Bank', active: false }), 'put', [`${A}/${ID}`, { code: '1100', name: 'Bank', active: false }]],
  ['accounts.deactivate', () => accounts.deactivate(ID), 'post', [`${A}/${ID}/deactivate`, {}]],
  ['banks.list', () => banks.list(true), 'get', [B, { activeOnly: true, pageNo: 0, pageSize: 500 }]],
  ['banks.getById', () => banks.getById(ID), 'get', [`${B}/${ID}`]],
  ['banks.create', () => banks.create({ ledgerAccountId: ID, isDefault: false }), 'post', [B, { ledgerAccountId: ID, isDefault: false }]],
  ['banks.deactivate', () => banks.deactivate(ID), 'post', [`${B}/${ID}/deactivate`, {}]],
  ['siteInvoices.getAll', () => siteInvoices.getAll(), 'get', [CI, { page: 0, size: 500 }]],
  ['siteInvoices.getAll filtered', () => siteInvoices.getAll({ projectId: 0, vendorId: 2, status: 'DRAFT', type: 'X' }), 'get', [CI, { projectId: 0, vendorId: 2, status: 'DRAFT', type: 'X', page: 0, size: 500 }]],
  ['siteInvoices.getById', () => siteInvoices.getById(ID), 'get', [`${CI}/${ID}`]],
  ['siteInvoices.submit', () => siteInvoices.submit(ID), 'post', [`${CI}/${ID}/submit`, {}]],
  ['siteInvoices.approve', () => siteInvoices.approve(ID), 'post', [`${CI}/${ID}/approve`, {}]],
  ['siteInvoices.cancel', () => siteInvoices.cancel(ID, 'dup'), 'post', [`${CI}/${ID}/cancel`, {}, { reason: 'dup' }]],
  ['siteInvoices.recordPayment', () => siteInvoices.recordPayment(ID, 1180.5), 'post', [`${CI}/${ID}/record-payment`, {}, { amount: 1180.5 }]],
  ['sitePayments.getAll', () => sitePayments.getAll(), 'get', [CP, { page: 0, size: 500 }]],
  ['sitePayments.getAll filtered', () => sitePayments.getAll({ projectId: 1, vendorId: 2, status: 'S', type: 'T', payeeType: 'P', employeeId: 3, verifiedBy: 4, raisedBy: 5 }), 'get', [CP, { projectId: 1, vendorId: 2, status: 'S', type: 'T', payeeType: 'P', employeeId: 3, verifiedBy: 4, raisedBy: 5, page: 0, size: 500 }]],
  ['sitePayments.getById', () => sitePayments.getById(ID), 'get', [`${CP}/${ID}`]],
  ['sitePayments.verify', () => sitePayments.verify(ID), 'post', [`${CP}/${ID}/verify`, null]],
  ['sitePayments.cancel', () => sitePayments.cancel(ID, 'wrong payee'), 'post', [`${CP}/${ID}/cancel`, { reason: 'wrong payee' }]],
  ['categories.list', () => categories.list(), 'get', [CC, { pageNo: 0, pageSize: 500 }]],
  ['categories.getById', () => categories.getById(ID), 'get', [`${CC}/${ID}`]],
  ['categories.deactivate', () => categories.deactivate(ID), 'post', [`${CC}/${ID}/deactivate`, {}]],
  ['categories.seedDefaults', () => categories.seedDefaults(), 'post', [`${CC}/seed-defaults`, {}]],
  ['customers.getById', () => customers.getById(ID), 'get', [CU, { id: ID }]],
  ['customers.list', () => customers.list(), 'get', [`${CU}/all`, undefined]],
  ['customers.list paged', () => customers.list({ name: 'A', page: 0, size: 5, sort: ['name,asc', 'code'] }), 'get', [`${CU}/all`, { name: 'A', page: 0, size: 5, sort: 'name,asc,code' }]],
  ['customers.create', () => customers.create({ name: 'A', creditLimit: 0 }), 'post', [CU, { name: 'A', creditLimit: 0 }]],
  ['customers.update', () => customers.update(ID, { paymentTermsDays: 30 }), 'put', [`${CU}/${ID}`, { paymentTermsDays: 30 }]],
  ['customers.deactivate', () => customers.deactivate(ID), 'post', [`${CU}/${ID}/deactivate`, {}]],
  ['expenses.getAll', () => expenses.getAll(), 'get', ['/expenses/web']],
  ['expenses.getPage renames paging', () => expenses.getPage({ page: 0, size: 10, search: 'a', status: 'PAID' }), 'get', ['/expenses/web/paginated', { pageNo: 0, pageSize: 10, search: 'a', status: 'PAID' }]],
  ['expenses.getById', () => expenses.getById(9), 'get', ['/expenses/web/9']],
  ['expenses.remove', () => expenses.remove(9), 'delete', ['/expenses/web/9']],
  ['invoices.getById', () => invoices.getById(ID), 'get', [`/finance/invoices/web/${ID}`]],
  ['invoices.issue', () => invoices.issue(ID), 'post', [`/finance/invoices/web/${ID}/issue`, {}]],
  ['invoices.cancel', () => invoices.cancel(ID, 'dup'), 'post', [`/finance/invoices/web/${ID}/cancel`, {}, { reason: 'dup' }]],
  ['journal.getById', () => journal.getById(ID), 'get', ['/finance/journal-entries/web', { id: ID }]],
  ['journal.listAll', () => journal.listAll(), 'get', ['/finance/journal-entries/web/all', undefined]],
  ['journal.listAll paged', () => journal.listAll(0, 50), 'get', ['/finance/journal-entries/web/all', { pageNo: 0, pageSize: 50 }]],
  ['journal.reverse', () => journal.reverse(ID), 'post', ['/finance/journal-entries/web/reverse', {}, { id: ID }]],
  ['journal.reverse with reason', () => journal.reverse(ID, { reason: 'r' }), 'post', ['/finance/journal-entries/web/reverse', { reason: 'r' }, { id: ID }]],
  ['journal.export', () => journal.exportJournalEntries(), 'getBlob', ['/finance/journal/web/export', undefined]],
  ['journal.export range', () => journal.exportJournalEntries({ from: '2026-04-01', to: '2027-03-31' }), 'getBlob', ['/finance/journal/web/export', { from: '2026-04-01', to: '2027-03-31' }]],
  ['accounts.export', () => accounts.exportChartOfAccounts(), 'getBlob', [`${A}/export`]],
  ['payments.getById', () => payments.getById(ID), 'get', [`/finance/payments/web/${ID}`]],
  ['payments.list', () => payments.list(), 'get', ['/finance/payments/web', { pageNo: 0, pageSize: 20 }]],
  [
    'payments.list filtered',
    () => payments.list({ pageNo: 2, pageSize: 10, invoiceId: ID, customerId: ID, status: CustomerPaymentStatus.REVERSED, from: '2026-08-01', to: '2026-08-31' }),
    'get',
    ['/finance/payments/web', { pageNo: 2, pageSize: 10, invoiceId: ID, customerId: ID, status: 'REVERSED', from: '2026-08-01', to: '2026-08-31' }],
  ],
  ['postingAccounts.list', () => postingAccounts.list(), 'get', ['/finance/posting-accounts/web', { pageNo: 0, pageSize: 500 }]],
  ['postingAccounts.remove', () => postingAccounts.remove('A/B' as Raw), 'delete', ['/finance/posting-accounts/web/A%2FB']],
  ['budgets.getBudget', () => budgets.getBudget(7), 'get', ['/finance/projects/7/budget/web', { pageNo: 0, pageSize: 500 }]],
  ['budgets.deleteAllocation', () => budgets.deleteAllocation(7, 'a b'), 'delete', ['/finance/projects/7/budget/web/a%20b']],
  ['budgets.getCostControl', () => budgets.getCostControl(7), 'get', ['/finance/projects/7/cost-control/web']],
  ['receipts.getAll', () => receipts.getAll(), 'get', ['/receipts/web']],
  ['receipts.getPage', () => receipts.getPage({ page: 1, size: 10 }), 'get', ['/receipts/web/paginated', { pageNo: 1, pageSize: 10 }]],
  ['receipts.getById', () => receipts.getById(4), 'get', ['/receipts/web/4']],
  ['receipts.remove', () => receipts.remove(4), 'delete', ['/receipts/web/4']],
  ['reports.trialBalance', () => reports.trialBalance('2026-03-31'), 'get', ['/finance/reports/web/trial-balance', { asOfDate: '2026-03-31' }]],
  ['reports.profitAndLoss', () => reports.profitAndLoss('2026-04-01', '2026-06-30'), 'get', ['/finance/reports/web/profit-and-loss', { fromDate: '2026-04-01', toDate: '2026-06-30' }]],
  ['reports.balanceSheet', () => reports.balanceSheet('2026-03-31'), 'get', ['/finance/reports/web/balance-sheet', { asOfDate: '2026-03-31' }]],
  ['settings.get', () => settings.get(), 'get', ['/finance/settings/web']],
];

describe('finance services send the documented request', () => {
  test.each(cases)('%s', async (_name, run, verb, args) => {
    const call = await sent(run);
    expect(call.verb).toBe(verb);
    expect(call.args).toEqual(args);
  });
});

describe('a payment is recorded once', () => {
  const dto = {
    customerId: ID,
    paymentDate: '2026-12-01',
    amount: 100,
    companyBankAccountId: ID,
    allocations: [{ invoiceId: ID, allocatedAmount: 100 }],
  };

  test('the idempotency key travels as a header', async () => {
    const call = await sent(() => payments.record(dto, 'key-1'));
    expect(call.args).toEqual([
      '/finance/payments/web',
      dto,
      undefined,
      { headers: { 'Idempotency-Key': 'key-1' } },
    ]);
  });

  test('no header is invented without one', async () => {
    const call = await sent(() => payments.record({ ...dto, notes: 'n', externalReference: 'UTR1' }));
    expect(call.args[1]).toEqual({ ...dto, notes: 'n', externalReference: 'UTR1' });
    expect(call.args[3]).toBeUndefined();
  });
});

describe('an unreadable reply is a 422', () => {
  const unreadable: [string, () => Promise<unknown>][] = [
    ['account', () => accounts.getById(ID)],
    ['bank account', () => banks.getById(ID)],
    ['construction invoice', () => siteInvoices.getById(ID)],
    ['construction payment', () => sitePayments.getById(ID)],
    ['cost category', () => categories.getById(ID)],
    ['customer', () => customers.getById(ID)],
    ['expense', () => expenses.getById(1)],
    ['invoice', () => invoices.getById(ID)],
    ['journal entry', () => journal.getById(ID)],
    ['payment', () => payments.getById(ID)],
    ['receipt', () => receipts.getById(1)],
  ];

  test.each(unreadable)('%s', async (_name, run) => {
    reply = {};
    const error = await run().then(
      () => undefined,
      (caught) => caught
    );
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(422);
  });
});

test('the seed count defaults to zero', async () => {
  expect(await categories.seedDefaults()).toEqual({ created: 0 });
  reply = { created: '6' };
  expect(await categories.seedDefaults()).toEqual({ created: 6 });
});

test('a chart of accounts import uploads the file under "file"', async () => {
  const call = await sent(() => accounts.importChartOfAccounts(new File(['a'], 'coa.csv')));
  expect(call.verb).toBe('postFormData');
  expect(call.args[0]).toBe(`${A}/import`);
  expect((call.args[1] as FormData).get('file')).toBeInstanceOf(Blob);
});
