import { describe, expect, test } from 'bun:test';
import { waitFor } from '@testing-library/react';
import {
  describeMutations,
  describeQueries,
  invalidated,
  mutate,
  newClient,
  render,
  seed,
  stub,
  useHookHarness,
  type MutationCase,
  type QueryCase,
} from '../../../test/hook-harness';
import { financeAccountService as accounts } from '../../services/finance-account-service';
import { financeBankAccountService as banks } from '../../services/finance-bank-account-service';
import { financeConstructionInvoiceService as construction } from '../../services/finance-construction-invoice-service';
import { financeCostCategoryService as categories } from '../../services/finance-cost-category-service';
import { financeCustomerService as customers } from '../../services/finance-customer-service';
import { financeExpenseService as expenses } from '../../services/finance-expense-service';
import { financeInvoiceService as invoices } from '../../services/finance-invoice-service';
import { financeJournalService as journals } from '../../services/finance-journal-service';
import { financePaymentService as payments } from '../../services/finance-payment-service';
import { financePostingAccountService as posting } from '../../services/finance-posting-account-service';
import { financeProjectBudgetService as budgets } from '../../services/finance-project-budget-service';
import { financeReceiptService as receipts } from '../../services/finance-receipt-service';
import { financeReportsService as reports } from '../../services/finance-reports-service';
import { financeSettingsService as settings } from '../../services/finance-settings-service';
import { financeKeys as k } from './keys';
import * as q from './use-finance';
import * as m from './use-finance-mutations';

useHookHarness();

/** A query with no condition on it. */
const open = (name: string, use: QueryCase['use'], service: object, method: string, key: QueryCase['key'], args: unknown[] = []): QueryCase => ({
  name,
  use,
  service,
  method,
  key,
  args,
});

/** A query that waits for an id. */
const byId = <T>(name: string, hook: (id: T) => ReturnType<QueryCase['use']>, service: object, method: string, key: (id: T) => QueryCase['key'], id: T, empty: T): QueryCase => ({
  name,
  use: () => hook(id),
  service,
  method,
  key: key(id),
  args: [id],
  off: [() => hook(empty)],
});

describe('finance queries', () => {
  describeQueries([
    open('useFinanceAccounts', () => q.useFinanceAccounts(true), accounts, 'list', k.accountsList(true), [true]),
    open('useFinanceAccountTree', () => q.useFinanceAccountTree(), accounts, 'getTree', k.accountTree()),
    byId('useFinanceAccount', q.useFinanceAccount, accounts, 'getById', k.account, 'a1', ''),
    byId('useFinanceAccountByCode', q.useFinanceAccountByCode, accounts, 'getByCode', k.accountByCode, '1000', ''),
    open('useFinanceBankAccounts', () => q.useFinanceBankAccounts(), banks, 'list', k.bankAccountsList(), [undefined]),
    byId('useFinanceBankAccount', q.useFinanceBankAccount, banks, 'getById', k.bankAccount, 'b1', ''),
    open('useFinanceCustomers', () => q.useFinanceCustomers(), customers, 'list', k.customersList(), [{}]),
    byId('useFinanceCustomer', q.useFinanceCustomer, customers, 'getById', k.customer, 'c1', ''),
    open('useFinanceInvoices', () => q.useFinanceInvoices(), invoices, 'list', k.invoicesList(), [{}]),
    byId('useFinanceInvoice', q.useFinanceInvoice, invoices, 'getById', k.invoice, 'i1', ''),
    byId('useFinancePayment', q.useFinancePayment, payments, 'getById', k.payment, 'p1', ''),
    open('useExpenses', () => q.useExpenses(), expenses, 'getAll', k.expensesList()),
    open('useExpensesPage', () => q.useExpensesPage(), expenses, 'getPage', k.expensesPage(), [{}]),
    byId('useExpense', q.useExpense, expenses, 'getById', k.expense, 5, 0),
    open('useReceipts', () => q.useReceipts(), receipts, 'getAll', k.receiptsList()),
    open('useReceiptsPage', () => q.useReceiptsPage(), receipts, 'getPage', k.receiptsPage(), [{}]),
    byId('useReceipt', q.useReceipt, receipts, 'getById', k.receipt, 5, 0),
    open('useJournalEntries', () => q.useJournalEntries(1, 20), journals, 'listAll', k.journalEntriesList(1, 20), [1, 20]),
    byId('useJournalEntry', q.useJournalEntry, journals, 'getById', k.journalEntry, 'j1', ''),
    open('usePostingAccountMappings', () => q.usePostingAccountMappings(), posting, 'list', k.postingAccountsList()),
    open('useCostCategories', () => q.useCostCategories(false), categories, 'list', k.costCategoriesList(false), [false]),
    byId('useCostCategory', q.useCostCategory, categories, 'getById', k.costCategory, 'cc1', ''),
    byId('useProjectBudget', q.useProjectBudget, budgets, 'getBudget', k.projectBudget, 3, 0),
    byId('useProjectCostControl', q.useProjectCostControl, budgets, 'getCostControl', k.projectCostControl, 3, 0),
    open('useFinanceSettings', () => q.useFinanceSettings(), settings, 'get', k.settings()),
    byId('useTrialBalance', q.useTrialBalance, reports, 'trialBalance', k.trialBalance, '2026-03-31', ''),
    byId('useBalanceSheet', q.useBalanceSheet, reports, 'balanceSheet', k.balanceSheet, '2026-03-31', ''),
    {
      name: 'useProfitAndLoss',
      use: () => q.useProfitAndLoss('2026-01-01', '2026-03-31'),
      service: reports,
      method: 'profitAndLoss',
      key: k.profitAndLoss('2026-01-01', '2026-03-31'),
      args: ['2026-01-01', '2026-03-31'],
      off: [() => q.useProfitAndLoss('', '2026-03-31'), () => q.useProfitAndLoss('2026-01-01', '')],
    },
  ]);

  test('useExpensesPage keeps the last page on screen while the next loads', async () => {
    stub(expenses, 'getPage', 'page one');
    let pageNo = 0;
    const { result, rerender } = render(() => q.useExpensesPage({ pageNo } as never));
    await waitFor(() => expect(result.current.data as unknown).toBe('page one'));

    pageNo = 1;
    rerender();

    expect(result.current.isPlaceholderData).toBe(true);
    expect(result.current.data as unknown).toBe('page one');
  });
});

const keys = {
  accounts: k.accountsList(),
  accountTree: k.accountTree(),
  account: k.account('1'),
  banks: k.bankAccountsList(),
  bank: k.bankAccount('1'),
  customers: k.customersList(),
  customer: k.customer('1'),
  invoices: k.invoicesList(),
  invoice: k.invoice('1'),
  otherInvoice: k.invoice('2'),
  payment: k.payment('1'),
  construction: k.constructionInvoicesList(),
  constructionInvoice: k.constructionInvoice('1'),
  expenses: k.expensesList(),
  expensesPage: k.expensesPage(),
  expense: k.expense(1),
  receipts: k.receiptsList(),
  receiptsPage: k.receiptsPage(),
  receipt: k.receipt(1),
  journals: k.journalEntriesList(),
  journal: k.journalEntry('1'),
  posting: k.postingAccountsList(),
  categories: k.costCategoriesList(),
  category: k.costCategory('1'),
  budget: k.projectBudget(3),
  otherBudget: k.projectBudget(4),
  costControl: k.projectCostControl(3),
  settings: k.settings(),
  report: k.trialBalance('2026-03-31'),
};

const dto = { any: 'body' };
const ACCOUNTS = ['account', 'accountTree', 'accounts'];
const BANKS = ['bank', 'banks'];
const CUSTOMERS = ['customer', 'customers'];
const CONSTRUCTION = ['construction', 'constructionInvoice'];
const EXPENSES = ['expense', 'expenses', 'expensesPage'];
const RECEIPTS = ['receipt', 'receipts', 'receiptsPage'];
const JOURNALS = ['journal', 'journals'];
const CATEGORIES = ['categories', 'category'];
const BUDGET = ['budget', 'costControl'];

type Write = [string, unknown, object, string, unknown, unknown[], string[], unknown?];

const writes: Write[] = [
  ['useCreateAccount', m.useCreateAccount, accounts, 'create', dto, [dto], ACCOUNTS],
  ['useDeactivateAccount', m.useDeactivateAccount, accounts, 'deactivate', '1', ['1'], ACCOUNTS],
  ['useUpdateAccount', m.useUpdateAccount, accounts, 'update', { id: '1', data: dto }, ['1', dto], ACCOUNTS],
  ['useImportChartOfAccounts', m.useImportChartOfAccounts, accounts, 'importChartOfAccounts', 'file', ['file'], ACCOUNTS],
  ['useCreateBankAccount', m.useCreateBankAccount, banks, 'create', dto, [dto], BANKS],
  ['useDeactivateBankAccount', m.useDeactivateBankAccount, banks, 'deactivate', '1', ['1'], BANKS],
  ['useCreateCustomer', m.useCreateCustomer, customers, 'create', dto, [dto], CUSTOMERS],
  ['useUpdateCustomer', m.useUpdateCustomer, customers, 'update', { id: '1', dto }, ['1', dto], CUSTOMERS],
  ['useDeactivateCustomer', m.useDeactivateCustomer, customers, 'deactivate', '1', ['1'], CUSTOMERS],
  ['useIssueInvoice', m.useIssueInvoice, invoices, 'issue', '1', ['1'], ['report'], { id: '9' }],
  ['useCancelInvoice', m.useCancelInvoice, invoices, 'cancel', { id: '1', reason: 'dup' }, ['1', 'dup'], ['report'], { id: '9' }],
  [
    'useRecordPayment',
    m.useRecordPayment,
    payments,
    'record',
    { dto, idempotencyKey: 'once' },
    [dto, 'once'],
    ['invoice', 'report'],
    { id: '9', allocations: [{ invoiceId: '1' }, { invoiceId: null }] },
  ],
  ['useSubmitConstructionInvoice', m.useSubmitConstructionInvoice, construction, 'submit', '1', ['1'], CONSTRUCTION],
  ['useApproveConstructionInvoice', m.useApproveConstructionInvoice, construction, 'approve', '1', ['1'], [...CONSTRUCTION, 'report']],
  [
    'useCancelConstructionInvoice',
    m.useCancelConstructionInvoice,
    construction,
    'cancel',
    { id: '1', reason: 'dup' },
    ['1', 'dup'],
    [...CONSTRUCTION, 'report'],
  ],
  [
    'useRecordConstructionInvoicePayment',
    m.useRecordConstructionInvoicePayment,
    construction,
    'recordPayment',
    { id: '1', amount: 50 },
    ['1', 50],
    [...CONSTRUCTION, 'report'],
  ],
  ['useCreateExpense', m.useCreateExpense, expenses, 'create', dto, [dto], EXPENSES, { id: 1 }],
  ['useUpdateExpense', m.useUpdateExpense, expenses, 'update', { id: 1, data: dto }, [1, dto], EXPENSES, { id: 1 }],
  ['useCreateReceipt', m.useCreateReceipt, receipts, 'create', dto, [dto], RECEIPTS, { id: 1 }],
  ['useUpdateReceipt', m.useUpdateReceipt, receipts, 'update', { id: 1, data: dto }, [1, dto], RECEIPTS, { id: 1 }],
  ['usePostJournalEntry', m.usePostJournalEntry, journals, 'post', dto, [dto], [...JOURNALS, 'report'], { id: '1' }],
  [
    'useReverseJournalEntry',
    m.useReverseJournalEntry,
    journals,
    'reverse',
    { id: '1', dto },
    ['1', dto],
    [...JOURNALS, 'report'],
    { id: '9' },
  ],
  ['useUpsertPostingAccountMapping', m.useUpsertPostingAccountMapping, posting, 'upsert', { role: 'CASH', data: dto }, ['CASH', dto], ['posting']],
  ['useDeletePostingAccountMapping', m.useDeletePostingAccountMapping, posting, 'remove', { role: 'CASH' }, ['CASH'], ['posting']],
  ['useCreateCostCategory', m.useCreateCostCategory, categories, 'create', dto, [dto], CATEGORIES],
  ['useUpdateCostCategory', m.useUpdateCostCategory, categories, 'update', { id: '1', data: dto }, ['1', dto], CATEGORIES],
  ['useDeactivateCostCategory', m.useDeactivateCostCategory, categories, 'deactivate', '1', ['1'], CATEGORIES],
  ['useSeedDefaultCostCategories', m.useSeedDefaultCostCategories, categories, 'seedDefaults', undefined, [], CATEGORIES],
  [
    'useUpsertBudgetAllocation',
    m.useUpsertBudgetAllocation,
    budgets,
    'upsertAllocation',
    { projectId: 3, costCategoryId: 'cc', data: dto },
    [3, 'cc', dto],
    BUDGET,
  ],
  [
    'useDeleteBudgetAllocation',
    m.useDeleteBudgetAllocation,
    budgets,
    'deleteAllocation',
    { projectId: 3, costCategoryId: 'cc' },
    [3, 'cc'],
    BUDGET,
  ],
  ['useUpdateFinanceSettings', m.useUpdateFinanceSettings, settings, 'update', dto, [dto], ['settings'], { id: '1' }],
];

describe('finance mutations', () => {
  describeMutations(
    keys,
    writes.map(
      ([name, use, service, method, variables, args, stale, answer]): MutationCase => ({
        name,
        use: use as MutationCase['use'],
        service,
        method,
        variables,
        args,
        stale,
        answer: answer ?? { id: '1' },
      })
    )
  );

  test.each([
    ['useDeleteExpense', m.useDeleteExpense, expenses, keys.expense, ['expenses', 'expensesPage']],
    ['useDeleteReceipt', m.useDeleteReceipt, receipts, keys.receipt, ['receipts', 'receiptsPage']],
  ] as const)('%s drops the deleted record and refreshes the lists', async (_name, use, service, detail, stale) => {
    const call = stub(service, 'remove');
    const client = newClient();
    seed(client, keys);

    await mutate(use, 1, client);

    expect(call.mock.calls).toEqual([[1]]);
    expect(client.getQueryState(detail)).toBeUndefined();
    expect(invalidated(client, keys)).toEqual([...stale]);
  });

  test('useCreateDraftInvoice stores the draft under its own key', async () => {
    stub(invoices, 'createDraft', { id: '9' });
    const client = newClient();

    await mutate(m.useCreateDraftInvoice, dto, client);

    expect(client.getQueryData<unknown>(k.invoice('9'))).toEqual({ id: '9' });
  });

  // Known bug: no invoice write invalidates the invoice lists, so a list on
  // screen or in cache keeps the old rows and statuses. `test.failing` turns
  // red once the hooks are fixed; make these ordinary tests then.
  test.failing.each([
    ['useCreateDraftInvoice', m.useCreateDraftInvoice, invoices, 'createDraft', dto],
    ['useIssueInvoice', m.useIssueInvoice, invoices, 'issue', '1'],
    ['useCancelInvoice', m.useCancelInvoice, invoices, 'cancel', { id: '1', reason: 'dup' }],
    ['useRecordPayment', m.useRecordPayment, payments, 'record', { dto }],
  ] as const)('%s marks the invoice lists stale', async (_name, use, service, method, variables) => {
    stub(service, method, { id: '1', allocations: [] });
    const client = newClient();
    seed(client, keys);

    await mutate(use as MutationCase['use'], variables, client);

    expect(invalidated(client, keys)).toContain('invoices');
  });
});
