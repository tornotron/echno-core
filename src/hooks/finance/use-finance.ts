/**
 * @module hooks/finance/use-finance
 *
 * Read-only React Query hooks for the finance (general-ledger) domain:
 * accounts, company bank accounts, customers, invoices, payments, and reports.
 * Mutation hooks live in `use-finance-mutations.ts`. Query keys come from
 * {@link financeKeys}.
 */

import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { financeKeys } from './keys';
import { financeAccountService } from '../../services/finance-account-service';
import { financeBankAccountService } from '../../services/finance-bank-account-service';
import {
  financeCustomerService,
  type CustomerListParams,
} from '../../services/finance-customer-service';
import {
  financeInvoiceService,
  type InvoiceListParams,
} from '../../services/finance-invoice-service';
import {
  financePaymentService,
  type PaymentListParams,
} from '../../services/finance-payment-service';
import {
  financeExpenseService,
  type ExpensePageParams,
} from '../../services/finance-expense-service';
import {
  financeReceiptService,
  type ReceiptPageParams,
} from '../../services/finance-receipt-service';
import { financeJournalService } from '../../services/finance-journal-service';
import { financeReportsService } from '../../services/finance-reports-service';
import { financePostingAccountService } from '../../services/finance-posting-account-service';
import { financeCostCategoryService } from '../../services/finance-cost-category-service';
import { financeProjectBudgetService } from '../../services/finance-project-budget-service';
import { financeSettingsService } from '../../services/finance-settings-service';
import {
  standardQueryOptions,
  staticQueryOptions,
} from '../../lib/query/options';

// ==================== Accounts ====================

/**
 * Lists ledger accounts.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min,
 * `refetchOnWindowFocus` in production only).
 *
 * @param activeOnly - When true, restrict to active accounts.
 * @returns A TanStack `UseQueryResult` wrapping `Account[]`.
 */
export const useFinanceAccounts = (activeOnly?: boolean) =>
  useQuery({
    queryKey: financeKeys.accountsList(activeOnly),
    queryFn: () => financeAccountService.list(activeOnly),
    ...standardQueryOptions,
  });

/**
 * Fetches the full chart-of-accounts hierarchy.
 *
 * Uses the **static** query profile (`staleTime` 10 min, `gcTime` 30 min, no
 * focus refetch) — the account tree changes rarely.
 *
 * @returns A TanStack `UseQueryResult` wrapping `AccountTreeNode[]`.
 */
export const useFinanceAccountTree = () =>
  useQuery({
    queryKey: financeKeys.accountTree(),
    queryFn: () => financeAccountService.getTree(),
    ...staticQueryOptions,
  });

/**
 * Fetches a single account by id.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Disabled until `id` is truthy.
 *
 * @param id - UUID of the account.
 * @returns A TanStack `UseQueryResult` wrapping `Account`.
 */
export const useFinanceAccount = (id: string) =>
  useQuery({
    queryKey: financeKeys.account(id),
    queryFn: () => financeAccountService.getById(id),
    enabled: !!id,
    ...standardQueryOptions,
  });

/**
 * Fetches a single account by code.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Disabled until `code` is truthy.
 *
 * @param code - Account code.
 * @returns A TanStack `UseQueryResult` wrapping `Account`.
 */
export const useFinanceAccountByCode = (code: string) =>
  useQuery({
    queryKey: financeKeys.accountByCode(code),
    queryFn: () => financeAccountService.getByCode(code),
    enabled: !!code,
    ...standardQueryOptions,
  });

// ==================== Company Bank Accounts ====================

/**
 * Lists company bank accounts.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 *
 * @param activeOnly - When true, restrict to active accounts.
 * @returns A TanStack `UseQueryResult` wrapping `CompanyBankAccount[]`.
 */
export const useFinanceBankAccounts = (activeOnly?: boolean) =>
  useQuery({
    queryKey: financeKeys.bankAccountsList(activeOnly),
    queryFn: () => financeBankAccountService.list(activeOnly),
    ...standardQueryOptions,
  });

/**
 * Fetches a single company bank account by id.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Disabled until `id` is truthy.
 *
 * @param id - UUID of the bank account.
 * @returns A TanStack `UseQueryResult` wrapping `CompanyBankAccount`.
 */
export const useFinanceBankAccount = (id: string) =>
  useQuery({
    queryKey: financeKeys.bankAccount(id),
    queryFn: () => financeBankAccountService.getById(id),
    enabled: !!id,
    ...standardQueryOptions,
  });

// ==================== Customers ====================

/**
 * Lists / searches customers (paged).
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 *
 * @param params - Optional name filter and pagination.
 * @returns A TanStack `UseQueryResult` wrapping the paged customer result.
 */
export const useFinanceCustomers = (params: CustomerListParams = {}) =>
  useQuery({
    queryKey: financeKeys.customersList(params),
    queryFn: () => financeCustomerService.list(params),
    ...standardQueryOptions,
  });

/**
 * Fetches a single customer by id.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Disabled until `id` is truthy.
 *
 * @param id - UUID of the customer.
 * @returns A TanStack `UseQueryResult` wrapping `Customer`.
 */
export const useFinanceCustomer = (id: string) =>
  useQuery({
    queryKey: financeKeys.customer(id),
    queryFn: () => financeCustomerService.getById(id),
    enabled: !!id,
    ...standardQueryOptions,
  });

// ==================== Invoices ====================

/**
 * Lists accounts-receivable invoices for the current tenant.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min). The
 * page envelope is kept rather than unwrapped, because a receivables table
 * pages on `totalElements`.
 *
 * The key includes the filters, so each page and filter combination is cached
 * on its own and `financeKeys.invoices()` invalidates all of them. A mutation
 * that changes an invoice has to invalidate that prefix as well as the detail
 * key the issue and cancel mutations seed.
 *
 * @param params - Optional page plus `customerId` / `status` / `openOnly`
 *   filters.
 * @returns A TanStack `UseQueryResult` wrapping `PagedInvoice`.
 */
export const useFinanceInvoices = (params: InvoiceListParams = {}) =>
  useQuery({
    queryKey: financeKeys.invoicesList(params),
    queryFn: () => financeInvoiceService.list(params),
    ...standardQueryOptions,
  });

/**
 * Fetches a single invoice by id.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Disabled until `id` is truthy.
 *
 * @param id - UUID of the invoice.
 * @returns A TanStack `UseQueryResult` wrapping `Invoice`.
 */
export const useFinanceInvoice = (id: string) =>
  useQuery({
    queryKey: financeKeys.invoice(id),
    queryFn: () => financeInvoiceService.getById(id),
    enabled: !!id,
    ...standardQueryOptions,
  });

// ==================== Payments ====================

/**
 * Lists customer payments for the current tenant, newest payment date first.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Each filter combination is cached under its own key below
 * `financeKeys.payments()`, so invalidating that prefix refreshes every list
 * as well as the details.
 *
 * @param params - Paging plus invoice, customer, status and date filters.
 * @param options - `enabled: false` holds the query, for a section shown
 *   only once its parent has loaded.
 * @returns A TanStack `UseQueryResult` wrapping `PagedPayment`.
 */
export const useFinancePayments = (
  params: PaymentListParams = {},
  options: { enabled?: boolean } = {}
) =>
  useQuery({
    queryKey: financeKeys.paymentsList(params),
    queryFn: () => financePaymentService.list(params),
    enabled: options.enabled ?? true,
    ...standardQueryOptions,
  });

/**
 * Fetches a single payment by id.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Disabled until `id` is truthy.
 *
 * @param id - UUID of the payment.
 * @returns A TanStack `UseQueryResult` wrapping `Payment`.
 */
export const useFinancePayment = (id: string) =>
  useQuery({
    queryKey: financeKeys.payment(id),
    queryFn: () => financePaymentService.getById(id),
    enabled: !!id,
    ...standardQueryOptions,
  });

// ==================== Expenses ====================

/**
 * Lists every expense for the current tenant (unpaginated).
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Backs totals, lookups, and dropdowns; use {@link useExpensesPage} for the
 * server-paginated table.
 *
 * @returns A TanStack `UseQueryResult` wrapping `Expense[]`.
 */
export const useExpenses = () =>
  useQuery({
    queryKey: financeKeys.expensesList(),
    queryFn: () => financeExpenseService.getAll(),
    ...standardQueryOptions,
  });

/**
 * Fetches one page of expenses for a server-paginated table.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * `keepPreviousData` keeps the current page visible while the next loads.
 *
 * @param params - 0-based `page` and `size`, plus optional `search` / `status`.
 * @returns A TanStack `UseQueryResult` wrapping a `PagedExpense` envelope.
 */
export const useExpensesPage = (params: ExpensePageParams = {}) =>
  useQuery({
    queryKey: financeKeys.expensesPage(params),
    queryFn: () => financeExpenseService.getPage(params),
    placeholderData: keepPreviousData,
    ...standardQueryOptions,
  });

/**
 * Fetches a single expense by id.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Disabled until `id` is truthy.
 *
 * @param id - Numeric id of the expense.
 * @returns A TanStack `UseQueryResult` wrapping `Expense`.
 */
export const useExpense = (id: number) =>
  useQuery({
    queryKey: financeKeys.expense(id),
    queryFn: () => financeExpenseService.getById(id),
    enabled: !!id,
    ...standardQueryOptions,
  });

// ==================== Receipts ====================

/**
 * Lists every receipt for the current tenant (unpaginated).
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Backs totals, lookups, and dropdowns; use {@link useReceiptsPage} for the
 * server-paginated table.
 *
 * @returns A TanStack `UseQueryResult` wrapping `Receipt[]`.
 */
export const useReceipts = () =>
  useQuery({
    queryKey: financeKeys.receiptsList(),
    queryFn: () => financeReceiptService.getAll(),
    ...standardQueryOptions,
  });

/**
 * Fetches one page of receipts for a server-paginated table.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * `keepPreviousData` keeps the current page visible while the next loads.
 *
 * @param params - 0-based `page` and `size`, plus optional `search` / `status`.
 * @returns A TanStack `UseQueryResult` wrapping a `PagedReceipt` envelope.
 */
export const useReceiptsPage = (params: ReceiptPageParams = {}) =>
  useQuery({
    queryKey: financeKeys.receiptsPage(params),
    queryFn: () => financeReceiptService.getPage(params),
    placeholderData: keepPreviousData,
    ...standardQueryOptions,
  });

/**
 * Fetches a single receipt by id.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Disabled until `id` is truthy.
 *
 * @param id - Numeric id of the receipt.
 * @returns A TanStack `UseQueryResult` wrapping `Receipt`.
 */
export const useReceipt = (id: number) =>
  useQuery({
    queryKey: financeKeys.receipt(id),
    queryFn: () => financeReceiptService.getById(id),
    enabled: !!id,
    ...standardQueryOptions,
  });

// ==================== Journal Entries ====================

/**
 * Fetches a page of journal entries.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 *
 * @param pageNo - 0-based page index.
 * @param pageSize - Page size.
 * @returns A TanStack `UseQueryResult` wrapping `JournalEntry[]`.
 */
export const useJournalEntries = (pageNo?: number, pageSize?: number) =>
  useQuery({
    queryKey: financeKeys.journalEntriesList(pageNo, pageSize),
    queryFn: () => financeJournalService.listAll(pageNo, pageSize),
    ...standardQueryOptions,
  });

/**
 * Fetches a single journal entry by id.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Disabled until `id` is truthy.
 *
 * @param id - UUID of the entry.
 * @returns A TanStack `UseQueryResult` wrapping `JournalEntry`.
 */
export const useJournalEntry = (id: string) =>
  useQuery({
    queryKey: financeKeys.journalEntry(id),
    queryFn: () => financeJournalService.getById(id),
    enabled: !!id,
    ...standardQueryOptions,
  });

// ==================== Posting-Account Mappings ====================

/**
 * Lists the posting-account mappings (one per resolved posting role).
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 *
 * @returns A TanStack `UseQueryResult` wrapping `PostingAccountMapping[]`.
 */
export const usePostingAccountMappings = () =>
  useQuery({
    queryKey: financeKeys.postingAccountsList(),
    queryFn: () => financePostingAccountService.list(),
    ...standardQueryOptions,
  });

// ==================== Cost Categories ====================

/**
 * Lists cost categories.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 *
 * @param activeOnly - When true, restrict to active categories.
 * @returns A TanStack `UseQueryResult` wrapping `CostCategory[]`.
 */
export const useCostCategories = (activeOnly?: boolean) =>
  useQuery({
    queryKey: financeKeys.costCategoriesList(activeOnly),
    queryFn: () => financeCostCategoryService.list(activeOnly),
    ...standardQueryOptions,
  });

/**
 * Fetches a single cost category by id.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Disabled until `id` is truthy.
 *
 * @param id - UUID of the cost category.
 * @returns A TanStack `UseQueryResult` wrapping `CostCategory`.
 */
export const useCostCategory = (id: string) =>
  useQuery({
    queryKey: financeKeys.costCategory(id),
    queryFn: () => financeCostCategoryService.getById(id),
    enabled: !!id,
    ...standardQueryOptions,
  });

// ==================== Project Budget ====================

/**
 * Lists a project's budget allocations (one per allocated cost category).
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Disabled until `projectId` is truthy.
 *
 * @param projectId - Numeric id of the project.
 * @returns A TanStack `UseQueryResult` wrapping `BudgetAllocation[]`.
 */
export const useProjectBudget = (projectId: number) =>
  useQuery({
    queryKey: financeKeys.projectBudget(projectId),
    queryFn: () => financeProjectBudgetService.getBudget(projectId),
    enabled: !!projectId,
    ...standardQueryOptions,
  });

// ==================== Project Cost Control ====================

/**
 * Fetches the cost-control report for a project (allocated vs committed vs
 * spent, with per-category rows and a totals row).
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Disabled until `projectId` is truthy.
 *
 * @param projectId - Numeric id of the project.
 * @returns A TanStack `UseQueryResult` wrapping `ProjectCostControl`.
 */
export const useProjectCostControl = (projectId: number) =>
  useQuery({
    queryKey: financeKeys.projectCostControl(projectId),
    queryFn: () => financeProjectBudgetService.getCostControl(projectId),
    enabled: !!projectId,
    ...standardQueryOptions,
  });

// ==================== Finance Settings ====================

/**
 * Fetches the organisation-level finance settings.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 *
 * @returns A TanStack `UseQueryResult` wrapping `FinanceSettings`.
 */
export const useFinanceSettings = () =>
  useQuery({
    queryKey: financeKeys.settings(),
    queryFn: () => financeSettingsService.get(),
    ...standardQueryOptions,
  });

// ==================== Reports ====================

/**
 * Fetches a trial balance as of a date.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Disabled until `asOfDate` is truthy.
 *
 * @param asOfDate - As-of date (`YYYY-MM-DD`).
 * @returns A TanStack `UseQueryResult` wrapping the trial-balance report.
 */
export const useTrialBalance = (asOfDate: string) =>
  useQuery({
    queryKey: financeKeys.trialBalance(asOfDate),
    queryFn: () => financeReportsService.trialBalance(asOfDate),
    enabled: !!asOfDate,
    ...standardQueryOptions,
  });

/**
 * Fetches a profit-and-loss report over a date range.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Disabled until both dates are truthy.
 *
 * @param fromDate - Range start (`YYYY-MM-DD`).
 * @param toDate - Range end (`YYYY-MM-DD`).
 * @returns A TanStack `UseQueryResult` wrapping the profit-and-loss report.
 */
export const useProfitAndLoss = (fromDate: string, toDate: string) =>
  useQuery({
    queryKey: financeKeys.profitAndLoss(fromDate, toDate),
    queryFn: () => financeReportsService.profitAndLoss(fromDate, toDate),
    enabled: !!fromDate && !!toDate,
    ...standardQueryOptions,
  });

/**
 * Fetches a balance sheet as of a date.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Disabled until `asOfDate` is truthy.
 *
 * @param asOfDate - As-of date (`YYYY-MM-DD`).
 * @returns A TanStack `UseQueryResult` wrapping the balance-sheet report.
 */
export const useBalanceSheet = (asOfDate: string) =>
  useQuery({
    queryKey: financeKeys.balanceSheet(asOfDate),
    queryFn: () => financeReportsService.balanceSheet(asOfDate),
    enabled: !!asOfDate,
    ...standardQueryOptions,
  });

/**
 * Fetches the GST documents-issued summary (GSTR-1 Table 13) for a date range.
 *
 * Uses the **standard** query profile (`staleTime` 60 s, `gcTime` 5 min).
 * Disabled until both dates are truthy.
 *
 * @param fromDate - Range start (`YYYY-MM-DD`).
 * @param toDate - Range end (`YYYY-MM-DD`).
 * @returns A TanStack `UseQueryResult` wrapping the documents-issued summary.
 */
export const useDocumentsIssued = (fromDate: string, toDate: string) =>
  useQuery({
    queryKey: financeKeys.documentsIssued(fromDate, toDate),
    queryFn: () => financeReportsService.documentsIssued(fromDate, toDate),
    enabled: !!fromDate && !!toDate,
    ...standardQueryOptions,
  });
