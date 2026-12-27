/**
 * The request each leave service method sends, and how its replies are read.
 * These calls move leave balances and approvals.
 */
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';

import { api, ApiError } from '../lib/api/api-client';
import { logger } from '../lib/logger';
import { HalfDayType, LeaveStatus, WeekendHolidayTreatment } from '../types/leave';
import { leaveService as leave } from './leave-service';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;
type Verb = 'get' | 'post' | 'patch' | 'delete';
const VERBS: Verb[] = ['get', 'post', 'patch', 'delete'];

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

type Case = [name: string, run: () => Promise<unknown>, verb: Verb, args: Raw[]];

const BAL = '/leave-balances/web';
const REQ = '/leave-requests/web';
const APP = '/leave-approvals/web';
const range = { startDate: '2026-12-01', endDate: '2026-12-05' };

const cases: Case[] = [
  ['getPolicyById', () => leave.getPolicyById(3), 'get', ['/leave-policies/web/policy', { policyId: 3 }]],
  ['getAllPolicies', () => leave.getAllPolicies(), 'get', ['/leave-policies/web']],
  ['getPoliciesByEmployee', () => leave.getPoliciesByEmployee(4), 'get', ['/leave-policies/web/employee', { employeeId: 4 }]],
  ['deletePolicy', () => leave.deletePolicy(3), 'delete', ['/leave-policies/web/deactivate', { policyId: 3 }]],
  ['activatePolicy', () => leave.activatePolicy(3), 'post', ['/leave-policies/web/activate', {}, { policyId: 3 }]],
  ['duplicatePolicy', () => leave.duplicatePolicy(3, 9), 'post', ['/leave-policies/web/duplicate', {}, { policyId: 3, targetOrganizationId: 9 }]],
  ['getEmployeeBalances', () => leave.getEmployeeBalances(4), 'get', [BAL, { employeeId: 4 }]],
  ['getEmployeeBalances by year', () => leave.getEmployeeBalances(4, 2026), 'get', [BAL, { employeeId: 4, year: 2026 }]],
  ['getEmployeePolicyBalance', () => leave.getEmployeePolicyBalance(4, 3, 2026), 'get', [`${BAL}/specific`, { employeeId: 4, policyId: 3, year: 2026 }]],
  ['getEmployeeBalanceSummary', () => leave.getEmployeeBalanceSummary(4, 2026), 'get', [`${BAL}/summary`, { employeeId: 4, year: 2026 }]],
  ['recalculateBalances', () => leave.recalculateBalances(4, 2026), 'post', [`${BAL}/recalculate`, {}, { employeeId: 4, year: 2026 }]],
  ['adjustBalance', () => leave.adjustBalance({ employeeId: 4, leavePolicyId: 3, days: -1.5, reason: 'r', adjustedById: 1 }), 'post', [`${BAL}/adjust`, { employeeId: 4, leavePolicyId: 3, days: -1.5, reason: 'r', adjustedById: 1 }]],
  ['getTransactionHistory', () => leave.getTransactionHistory(4), 'get', [`${BAL}/transactions`, { employeeId: 4 }]],
  ['getTransactionHistoryByBalanceId', () => leave.getTransactionHistoryByBalanceId(8), 'get', [`${BAL}/transactions-by-balance`, { balanceId: 8 }]],
  ['getRequestById', () => leave.getRequestById(5), 'get', [`${REQ}/request`, { requestId: 5 }]],
  ['getEmployeeRequests', () => leave.getEmployeeRequests(4), 'get', [`${REQ}/employee`, { employeeId: 4 }]],
  ['getEmployeeRequests paged', () => leave.getEmployeeRequests(4, 0, 10), 'get', [`${REQ}/employee`, { employeeId: 4, page: 0, size: 10 }]],
  ['getEmployeeRequestsByStatus', () => leave.getEmployeeRequestsByStatus(4, LeaveStatus.APPROVED), 'get', [`${REQ}/employee-by-status`, { employeeId: 4, status: 'APPROVED' }]],
  ['getOrganizationRequests', () => leave.getOrganizationRequests(), 'get', [`${REQ}/organization`, undefined]],
  ['getOrganizationRequests paged', () => leave.getOrganizationRequests(1, 20), 'get', [`${REQ}/organization`, { page: 1, size: 20 }]],
  ['getApproverRequests', () => leave.getApproverRequests(), 'get', [`${REQ}/approver`]],
  ['getPendingApprovals', () => leave.getPendingApprovals(), 'get', [`${REQ}/pending-approvals`]],
  ['submitRequest', () => leave.submitRequest(4, 5), 'post', [`${REQ}/employee-id/4/submit`, {}, { requestId: 5 }]],
  ['cancelRequest', () => leave.cancelRequest(5, 4, 'ill'), 'post', [`${REQ}/cancel`, { reason: 'ill' }, { requestId: 5, employeeId: 4 }]],
  ['withdrawRequest', () => leave.withdrawRequest(5, 4), 'post', [`${REQ}/employee-id/4/withdraw`, {}, { requestId: 5 }]],
  ['getApprovalHistory', () => leave.getApprovalHistory(5), 'get', [`${APP}/history`, { requestId: 5 }]],
  ['getOrganizationCalendar', () => leave.getOrganizationCalendar(1, range.startDate, range.endDate), 'get', ['/leave-calendar/web/organization', { organizationId: 1, ...range, pageNo: 0, pageSize: 500 }]],
  ['getDepartmentCalendar', () => leave.getDepartmentCalendar(1, 'Civil', range.startDate, range.endDate), 'get', ['/leave-calendar/web/department', { organizationId: 1, department: 'Civil', ...range, pageNo: 0, pageSize: 500 }]],
  ['getEmployeeCalendar', () => leave.getEmployeeCalendar(4, range.startDate, range.endDate), 'get', ['/leave-calendar/web/employee', { employeeId: 4, ...range, pageNo: 0, pageSize: 500 }]],
  ['getTeamCalendar', () => leave.getTeamCalendar(2, range.startDate, range.endDate), 'get', ['/leave-calendar/web/team', { managerId: 2, ...range, pageNo: 0, pageSize: 500 }]],
  ['getGroupedCalendar', () => leave.getGroupedCalendar(1, range.startDate, range.endDate), 'get', ['/leave-calendar/web/grouped', { organizationId: 1, ...range }]],
  ['getNotifications', () => leave.getNotifications(4, 0, 10), 'get', ['/notifications/web', { employeeId: 4, page: 0, size: 10 }]],
  ['getUnreadNotifications', () => leave.getUnreadNotifications(4), 'get', ['/notifications/web/unread', { employeeId: 4 }]],
  ['markAsRead', () => leave.markAsRead(6), 'patch', ['/notifications/web/read', {}, { notificationId: 6 }]],
  ['markAllAsRead', () => leave.markAllAsRead(4), 'post', ['/notifications/web/mark-all-read', {}, { employeeId: 4 }]],
];

describe('leave service sends the documented request', () => {
  test.each(cases)('%s', async (_name, run, verb, args) => {
    await run().catch((error) => {
      if (!(error instanceof ApiError)) throw error;
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.verb).toBe(verb);
    expect(calls[0]!.args).toEqual(args);
  });
});

const balance = { id: 8, employeeId: 4, leavePolicyId: 3, availableBalance: 6.5, pending: 2 };
const request = { id: 5, employeeId: 4, leavePolicyId: 3, status: 'PENDING_APPROVAL', totalDays: 2.5 };

describe('leave balances are read as sent', () => {
  test('one balance', async () => {
    reply = balance;
    const result = await leave.getEmployeePolicyBalance(4, 3);
    expect(result).toMatchObject({ availableBalance: 6.5, pending: 2, used: 0 });
  });

  test('a list, and the summary totals', async () => {
    reply = [balance];
    expect(await leave.getEmployeeBalances(4)).toHaveLength(1);
    reply = { employeeId: 4, year: 2026, balances: [balance], totalAvailable: 6.5 };
    const summary = await leave.getEmployeeBalanceSummary(4);
    expect(summary.balances[0]!.id).toBe(8);
    expect(summary).toMatchObject({ totalAvailable: 6.5, totalUsed: 0, totalPending: 0 });
  });

  test('an adjustment is read as the transaction the backend returns', async () => {
    // LeaveTransactionDto: no leavePolicyId, the reason arrives as description.
    reply = {
      id: 5031,
      leaveBalanceId: 88,
      employeeId: 4,
      employeeName: 'Ravi Kumar',
      leaveTypeName: 'Casual Leave',
      transactionType: 'ADJUSTMENT',
      days: -1.5,
      balanceBefore: 8,
      balanceAfter: 6.5,
      leaveRequestId: null,
      referenceMonth: null,
      referenceYear: null,
      requestNumber: null,
      description: 'Correction',
      transactionDate: '2026-12-26',
      createdById: 1,
      createdByName: null,
      createdAt: '2026-12-26T09:30:00',
    };
    const txn = await leave.adjustBalance({ employeeId: 4, leavePolicyId: 3, days: -1.5, reason: 'Correction', adjustedById: 1 });
    expect(txn).toMatchObject({
      id: 5031,
      leaveBalanceId: 88,
      transactionType: 'ADJUSTMENT',
      days: -1.5,
      balanceBefore: 8,
      balanceAfter: 6.5,
      reason: 'Correction',
      createdById: 1,
    });
  });

  test('a transaction with no type or date is an adjustment', async () => {
    reply = [{ id: 1, leaveBalanceId: 8, days: -0.5 }];
    const [row] = await leave.getTransactionHistory(4);
    expect(row).toMatchObject({ transactionType: 'ADJUSTMENT', days: -0.5 });
  });
});

describe('leave requests', () => {
  test('a list is read row by row', async () => {
    reply = [request];
    const [row] = await leave.getPendingApprovals();
    expect(row).toMatchObject({ status: 'PENDING_APPROVAL', totalDays: 2.5 });
  });

  test('a create names the employee on the query as well as the body', async () => {
    reply = request;
    await leave.createRequest({
      employeeId: 4,
      leavePolicyId: 3,
      startDate: range.startDate,
      endDate: range.endDate,
      reason: 'family',
    });
    expect(calls[0]!.args[0]).toBe(REQ);
    expect(calls[0]!.args[2]).toEqual({ employeeId: 4 });
  });

  test('an update sends only the fields that were set', async () => {
    reply = request;
    await leave.updateRequest(5, 4, { reason: 'changed', endHalfDayType: HalfDayType.FIRST_HALF });
    expect(calls[0]!.args).toEqual([
      `${REQ}/update`,
      { reason: 'changed', endHalfDayType: 'FIRST_HALF' },
      { requestId: 5, employeeId: 4 },
    ]);
  });

  test('pending count defaults to zero', async () => {
    expect(await leave.getPendingApprovalsCount()).toBe(0);
    reply = { count: 3 };
    expect(await leave.getPendingApprovalsCount()).toBe(3);
    expect(await leave.getUnreadCount(4)).toBe(3);
  });

  test('conflicting dates are read from the bare array, and none means none', async () => {
    reply = [];
    expect(await leave.checkConflicts(4, range.startDate, range.endDate)).toEqual({
      hasConflict: false,
      conflictingDates: [],
      conflictingRequests: [],
    });
    reply = ['2026-12-02', '2026-12-03'];
    expect(await leave.checkConflicts(4, range.startDate, range.endDate)).toEqual({
      hasConflict: true,
      conflictingDates: ['2026-12-02', '2026-12-03'],
      conflictingRequests: [],
    });
  });

  test('a conflict reply that is not a date array is refused, not read as clear', async () => {
    reply = { hasConflict: false };
    await expect(
      leave.checkConflicts(4, range.startDate, range.endDate)
    ).rejects.toMatchObject({ status: 422 });
  });

  test('day calculation omits unset options and fills the gaps in the reply', async () => {
    reply = { totalDays: 3 };
    const result = await leave.calculateDays({ ...range, startHalfDayType: null });
    expect(calls[0]!.args[1]).toEqual(range);
    expect(result).toEqual({
      totalDays: 3,
      calendarDays: 3,
      nonWorkingDaysExcluded: 0,
      deductionRule: WeekendHolidayTreatment.CHARGE_ALL_DAYS,
    });
  });

  test('day calculation sends half days and policy, and keeps the rule', async () => {
    reply = { totalDays: 2, calendarDays: 5, nonWorkingDaysExcluded: 2, deductionRule: 'SANDWICH' };
    const dto = {
      ...range,
      startHalfDayType: HalfDayType.SECOND_HALF,
      endHalfDayType: HalfDayType.FIRST_HALF,
      leavePolicyId: 3,
    };
    const result = await leave.calculateDays(dto);
    expect(calls[0]!.args[1]).toEqual(dto);
    expect(result).toMatchObject({ calendarDays: 5, deductionRule: 'SANDWICH' });
  });
});

describe('approvals', () => {
  test.each([
    ['approve', leave.approveRequest],
    ['reject', leave.rejectRequest],
    ['delegate', leave.delegateApproval],
  ] as const)('%s posts against the request', async (path, decide) => {
    await decide.call(leave, 5, { comments: 'ok' } as Raw);
    expect(calls[0]!.verb).toBe('post');
    expect(calls[0]!.args[0]).toBe(`${APP}/${path}`);
    expect(calls[0]!.args[2]).toEqual({ requestId: 5 });
  });

  test('the approve button stays hidden unless the reply says yes', async () => {
    expect(await leave.canApprove(5)).toEqual({ canApprove: false, reason: undefined });
    reply = { canApprove: true };
    expect((await leave.canApprove(5)).canApprove).toBe(true);
  });

  test('a chain with no steps keeps the request it was asked about', async () => {
    expect(await leave.getApprovalChain(5)).toEqual({ requestId: 5, approvals: [] });
  });

  test('the leave count falls back to the day asked for', async () => {
    const result = await leave.getLeaveCount(1, '2026-12-01');
    expect(result.count).toBe(0);
    expect(result.date.getDate()).toBe(1);
  });
});

describe('an unreadable leave reply is a 422', () => {
  const bad = { id: 'x' };
  const one: [string, () => Promise<unknown>][] = [
    ['policy', () => leave.getPolicyById(3)],
    ['balance', () => leave.getEmployeePolicyBalance(4, 3)],
    ['summary', () => leave.getEmployeeBalanceSummary(4)],
    ['request', () => leave.getRequestById(5)],
  ];
  const many: [string, () => Promise<unknown>][] = [
    ['policies', () => leave.getAllPolicies()],
    ['balances', () => leave.getEmployeeBalances(4)],
    ['transactions', () => leave.getTransactionHistory(4)],
    ['balance transactions', () => leave.getTransactionHistoryByBalanceId(8)],
    ['requests', () => leave.getApproverRequests()],
    ['approvals', () => leave.getApprovalHistory(5)],
  ];

  const expect422 = async (run: () => Promise<unknown>) => {
    const error = await run().then(
      () => undefined,
      (caught) => caught
    );
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(422);
  };

  test.each(one)('%s', async (_name, run) => {
    reply = bad;
    await expect422(run);
  });

  test.each(many)('%s', async (_name, run) => {
    reply = [bad];
    await expect422(run);
  });
});
