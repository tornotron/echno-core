import { describe, expect, test } from 'bun:test';
import { waitFor } from '@testing-library/react';
import {
  describeQueries,
  invalidated,
  mutate,
  newClient,
  refusal,
  render,
  seed,
  stub,
  stubFailure,
  useHookHarness,
  type QueryCase,
} from '../../../test/hook-harness';
import { leaveService as s } from '../../services/leave-service';
import { LeaveStatus } from '../../types/leave';
import { useApprovalsForApprover } from './use-approvals-for-approver';
import * as q from './use-leave';
import { leaveKeys as k } from './use-leave';
import * as m from './use-leave-mutations';

useHookHarness();

const from = '2026-01-01';
const to = '2026-01-31';
const status = 'PENDING' as LeaveStatus;

const c = (
  name: string,
  use: QueryCase['use'],
  method: string,
  key: QueryCase['key'],
  args: unknown[],
  off?: QueryCase['off']
): QueryCase => ({ name, use, service: s, method, key, args, off });

describe('leave queries', () => {
  describeQueries([
    c('useLeavePolicy', () => q.useLeavePolicy(1), 'getPolicyById', k.policy(1), [1], [() => q.useLeavePolicy(0)]),
    c('useAllLeavePolicies', () => q.useAllLeavePolicies(), 'getAllPolicies', k.policies(), []),
    c('useLeavePoliciesByEmployee', () => q.useLeavePoliciesByEmployee(2), 'getPoliciesByEmployee', k.policiesByEmployee(2), [2], [
      () => q.useLeavePoliciesByEmployee(0),
    ]),
    c('useEmployeeBalances', () => q.useEmployeeBalances(2, 2026), 'getEmployeeBalances', k.employeeBalances(2, 2026), [2, 2026], [
      () => q.useEmployeeBalances(0),
    ]),
    c('useEmployeePolicyBalance', () => q.useEmployeePolicyBalance(2, 1), 'getEmployeePolicyBalance', k.employeePolicyBalance(2, 1), [2, 1], [
      () => q.useEmployeePolicyBalance(0, 1),
      () => q.useEmployeePolicyBalance(2, 0),
    ]),
    c('useEmployeeBalanceSummary', () => q.useEmployeeBalanceSummary(2), 'getEmployeeBalanceSummary', k.employeeBalanceSummary(2), [2, undefined], [
      () => q.useEmployeeBalanceSummary(0),
    ]),
    c('useTransactionHistory', () => q.useTransactionHistory(2), 'getTransactionHistory', k.transactions(2), [2], [
      () => q.useTransactionHistory(0),
    ]),
    c('useLeaveRequest', () => q.useLeaveRequest(5), 'getRequestById', k.request(5), [5], [
      () => q.useLeaveRequest(0),
      () => q.useLeaveRequest(5, false),
    ]),
    c('useEmployeeRequests', () => q.useEmployeeRequests(2, 0, 10), 'getEmployeeRequests', k.employeeRequests(2, 0, 10), [2, 0, 10], [
      () => q.useEmployeeRequests(0),
      () => q.useEmployeeRequests(2, 0, 10, false),
    ]),
    c('useEmployeeRequestsByStatus', () => q.useEmployeeRequestsByStatus(2, status), 'getEmployeeRequestsByStatus', k.employeeRequestsByStatus(2, status), [2, status], [
      () => q.useEmployeeRequestsByStatus(0, status),
      () => q.useEmployeeRequestsByStatus(2, '' as LeaveStatus),
    ]),
    c('useOrganizationRequests', () => q.useOrganizationRequests(1, 10), 'getOrganizationRequests', k.organizationRequests(1, 10), [1, 10]),
    c('useApproverRequests', () => q.useApproverRequests(2), 'getApproverRequests', k.approverRequests(2), [], [
      () => q.useApproverRequests(0),
    ]),
    c('usePendingApprovals', () => q.usePendingApprovals(2), 'getPendingApprovals', k.pendingApprovals(2), [], [
      () => q.usePendingApprovals(0),
    ]),
    c('usePendingApprovalsCount', () => q.usePendingApprovalsCount(2), 'getPendingApprovalsCount', k.pendingApprovalsCount(2), [], [
      () => q.usePendingApprovalsCount(0),
    ]),
    c('useApprovalHistory', () => q.useApprovalHistory(5), 'getApprovalHistory', k.approvalHistory(5), [5], [
      () => q.useApprovalHistory(0),
      () => q.useApprovalHistory(5, false),
    ]),
    c('useApprovalChain', () => q.useApprovalChain(5), 'getApprovalChain', k.approvalChain(5), [5], [() => q.useApprovalChain(0)]),
    c('useCanApprove', () => q.useCanApprove(5, 2), 'canApprove', k.canApprove(5, 2), [5], [
      () => q.useCanApprove(0, 2),
      () => q.useCanApprove(5, 0),
      () => q.useCanApprove(5, 2, false),
    ]),
    c('useOrganizationCalendar', () => q.useOrganizationCalendar(1, from, to), 'getOrganizationCalendar', k.organizationCalendar(1, from, to), [1, from, to], [
      () => q.useOrganizationCalendar(0, from, to),
      () => q.useOrganizationCalendar(1, '', to),
      () => q.useOrganizationCalendar(1, from, ''),
    ]),
    c('useDepartmentCalendar', () => q.useDepartmentCalendar(1, 'Site', from, to), 'getDepartmentCalendar', k.departmentCalendar(1, 'Site', from, to), [1, 'Site', from, to], [
      () => q.useDepartmentCalendar(1, '', from, to),
    ]),
    c('useEmployeeCalendar', () => q.useEmployeeCalendar(2, from, to), 'getEmployeeCalendar', k.employeeCalendar(2, from, to), [2, from, to], [
      () => q.useEmployeeCalendar(0, from, to),
    ]),
    c('useTeamCalendar', () => q.useTeamCalendar(2, from, to), 'getTeamCalendar', k.teamCalendar(2, from, to), [2, from, to], [
      () => q.useTeamCalendar(0, from, to),
    ]),
    c('useGroupedCalendar', () => q.useGroupedCalendar(1, from, to), 'getGroupedCalendar', k.groupedCalendar(1, from, to), [1, from, to], [
      () => q.useGroupedCalendar(0, from, to),
    ]),
    c('useLeaveCount', () => q.useLeaveCount(1, from), 'getLeaveCount', k.leaveCount(1, from), [1, from], [
      () => q.useLeaveCount(0, from),
      () => q.useLeaveCount(1, ''),
    ]),
    c('useLeaveNotifications', () => q.useLeaveNotifications(2, 0, 10), 'getNotifications', k.employeeNotifications(2, 0, 10), [2, 0, 10], [
      () => q.useLeaveNotifications(0),
    ]),
    c('useUnreadNotifications', () => q.useUnreadNotifications(2), 'getUnreadNotifications', k.unreadNotifications(2), [2], [
      () => q.useUnreadNotifications(0),
    ]),
    c('useUnreadNotificationsCount', () => q.useUnreadNotificationsCount(2), 'getUnreadCount', k.unreadCount(2), [2], [
      () => q.useUnreadNotificationsCount(0),
    ]),
  ]);
});

describe('useApprovalsForApprover', () => {
  test('splits this approver\'s queue into urgent and the rest', async () => {
    const day = 24 * 60 * 60 * 1000;
    const request = (id: number, days: number, currentApproverId = 2) => ({
      id,
      currentApproverId,
      startDate: new Date(Date.now() + days * day - 1000),
    });
    stub(s, 'getPendingApprovals', [request(1, 2), request(2, 10), request(3, -3), request(4, 1, 99)]);
    stub(s, 'getPendingApprovalsCount', 3);
    const { result } = render(() => useApprovalsForApprover(2));

    await waitFor(() => expect(result.current.pendingCount).toBe(3));
    expect(result.current.pendingApprovals.map((r) => r.id)).toEqual([1, 2, 3]);
    expect(result.current.urgentApprovals.map((r) => r.id)).toEqual([1]);
    expect(result.current.nonUrgentApprovals.map((r) => r.id)).toEqual([2, 3]);
  });
});

const keys = {
  policy: k.policy(1),
  policies: k.policies(),
  employeePolicies: k.policiesByEmployee(2),
  balances: k.employeeBalances(2),
  otherBalances: k.employeeBalances(3),
  summary: k.employeeBalanceSummary(2),
  policyBalance: k.employeePolicyBalance(2, 1),
  transactions: k.transactions(2),
  request: k.request(5),
  mine: k.employeeRequests(2),
  organization: k.organizationRequests(),
  pending: k.pendingApprovals(9),
  pendingCount: k.pendingApprovalsCount(9),
  delegatePending: k.pendingApprovals(11),
  history: k.approvalHistory(5),
  chain: k.approvalChain(5),
  calendar: k.organizationCalendar(1, from, to),
};

const policy = (id: number, name = `policy ${id}`) => ({ id, name });
const leave = (id: number, employeeId = 2) => ({ id, employeeId });
const all = (...names: string[]) => [...names].sort();

describe('leave policy mutations', () => {
  test.each([
    ['useCreateLeavePolicy', m.useCreateLeavePolicy, 'createPolicy', { name: 'x' }, [{ name: 'x' }]],
    ['useDuplicateLeavePolicy', m.useDuplicateLeavePolicy, 'duplicatePolicy', { policyId: 1, targetOrganizationId: 4 }, [1, 4]],
  ] as const)('%s refetches the policy lists instead of appending', async (_name, use, method, variables, args) => {
    const call = stub(s, method, policy(8));
    const client = newClient();
    client.setQueryData(k.policies(), [policy(1)]);
    client.setQueryData(k.policiesByEmployee(2), [policy(1)]);

    await mutate(use as never, variables, client);

    expect(call.mock.calls).toEqual([[...args]]);
    expect(client.getQueryData<unknown>(k.policies())).toEqual([policy(1)]);
    expect(client.getQueryState(k.policies())?.isInvalidated).toBe(true);
    expect(client.getQueryState(k.policiesByEmployee(2))?.isInvalidated).toBe(true);
    expect(client.getQueryData<unknown>(k.policy(8))).toEqual(policy(8));
    expect(client.getQueryState(k.policy(8))?.isInvalidated).toBe(false);
  });

  test.each([
    ['useCreateLeavePolicy', m.useCreateLeavePolicy, 'createPolicy', { name: 'x' }],
    ['useDuplicateLeavePolicy', m.useDuplicateLeavePolicy, 'duplicatePolicy', { policyId: 1, targetOrganizationId: 4 }],
  ] as const)('%s does not fill a list that was never loaded', async (_name, use, method, variables) => {
    stub(s, method, policy(8));
    const client = newClient();

    await mutate(use as never, variables, client);

    expect(client.getQueryData(k.policies())).toBeUndefined();
  });

  test.each([
    ['useUpdateLeavePolicy', m.useUpdateLeavePolicy, 'updatePolicy', { policyId: 1, updates: {} }],
    ['useActivateLeavePolicy', m.useActivateLeavePolicy, 'activatePolicy', 1],
  ] as const)('%s patches the policy in every list', async (_name, use, method, variables) => {
    stub(s, method, policy(1, 'renamed'));
    const client = newClient();
    client.setQueryData(k.policies(), [policy(1), policy(2)]);
    client.setQueryData(k.policiesByEmployee(2), [policy(1)]);

    await mutate(use as never, variables, client);

    expect(client.getQueryData<unknown>(k.policies())).toEqual([policy(1, 'renamed'), policy(2)]);
    expect(client.getQueryData<unknown>(k.policiesByEmployee(2))).toEqual([policy(1, 'renamed')]);
    expect(client.getQueryData<unknown>(k.policy(1))).toEqual(policy(1, 'renamed'));
  });

  test('useActivateLeavePolicy refetches the lists when the answer is only an acknowledgement', async () => {
    stub(s, 'activatePolicy', { message: 'ok' });
    const client = newClient();
    seed(client, keys);

    await mutate(m.useActivateLeavePolicy, 1, client);

    expect(invalidated(client, keys)).toEqual(all('policy', 'policies', 'employeePolicies'));
  });

  test('useDeleteLeavePolicy removes the policy from every list', async () => {
    stub(s, 'deletePolicy');
    const client = newClient();
    client.setQueryData(k.policy(1), policy(1));
    client.setQueryData(k.policies(), [policy(1), policy(2)]);

    await mutate(m.useDeleteLeavePolicy, 1, client);

    expect(client.getQueryState(k.policy(1))).toBeUndefined();
    expect(client.getQueryData<unknown>(k.policies())).toEqual([policy(2)]);
  });
});

describe('leave balance mutations', () => {
  test('useRecalculateBalances refreshes that employee only', async () => {
    const call = stub(s, 'recalculateBalances');
    const client = newClient();
    seed(client, keys);

    await mutate(m.useRecalculateBalances, 2, client);

    expect(call.mock.calls).toEqual([[2]]);
    expect(invalidated(client, keys)).toEqual(all('balances', 'summary', 'policyBalance', 'transactions'));
  });

  test('useAdjustBalance refreshes the balances and ledger of the employee it adjusted', async () => {
    // POST /leave-balances/web/adjust returns a LeaveTransactionDto, which
    // names no leave policy: the caches are keyed from the request.
    const transaction = {
      id: 5031,
      leaveBalanceId: 88,
      employeeId: 2,
      employeeName: 'Ravi Kumar',
      leaveTypeName: 'Casual Leave',
      transactionType: 'ADJUSTMENT',
      days: 1,
      balanceBefore: 3,
      balanceAfter: 4,
      leaveRequestId: null,
      description: 'Carry-over correction',
      transactionDate: '2026-12-26',
      createdById: 1,
      createdAt: '2026-12-26T09:30:00',
    };
    stub(s, 'adjustBalance', transaction);
    const client = newClient();
    seed(client, keys);

    await mutate(
      m.useAdjustBalance,
      { employeeId: 2, leavePolicyId: 1, days: 1, reason: 'Carry-over correction', adjustedById: 1 },
      client
    );

    expect(client.getQueryData<string>(keys.policyBalance)).toBe('seeded');
    expect(invalidated(client, keys)).toEqual(all('balances', 'summary', 'policyBalance', 'transactions'));
  });

  test.each([
    ['useRecalculateBalances', m.useRecalculateBalances, 'recalculateBalances', 2],
    ['useAdjustBalance', m.useAdjustBalance, 'adjustBalance', { employeeId: 2, leavePolicyId: 1, days: 1, reason: 'r', adjustedById: 1 }],
  ] as const)('%s refreshes balances cached for a year', async (_name, use, method, variables) => {
    stub(s, method, { id: 5031, leaveBalanceId: 88, employeeId: 2, transactionType: 'ADJUSTMENT' });
    const yearly = { balances: k.employeeBalances(2, 2026), summary: k.employeeBalanceSummary(2, 2026) };
    const client = newClient();
    seed(client, yearly);

    await mutate(use as never, variables, client);

    expect(invalidated(client, yearly)).toEqual(['balances', 'summary']);
  });
});

describe('leave request mutations', () => {
  test('useCreateLeaveRequest refetches the request lists and leaves approver queues alone', async () => {
    stub(s, 'createRequest', leave(6));
    const client = newClient();
    client.setQueryData(k.employeeRequests(2), [leave(5)]);
    client.setQueryData(k.pendingApprovals(9), [leave(5)]);
    client.setQueryData(k.pendingApprovalsCount(9), 1);
    client.setQueryData(k.employeeBalances(2), 'seeded');

    await mutate(m.useCreateLeaveRequest, {}, client);

    expect(client.getQueryState(k.employeeRequests(2))?.isInvalidated).toBe(true);
    expect(client.getQueryData<unknown>(k.pendingApprovals(9))).toEqual([leave(5)]);
    expect(client.getQueryData<number>(k.pendingApprovalsCount(9))).toBe(1);
    expect(client.getQueryState(k.pendingApprovals(9))?.isInvalidated).toBe(false);
    expect(client.getQueryData<unknown>(k.request(6))).toEqual(leave(6));
    expect(client.getQueryState(k.employeeBalances(2))?.isInvalidated).toBe(true);
  });

  test('useCreateLeaveRequest keeps the request out of lists it does not belong to', async () => {
    stub(s, 'createRequest', leave(6));
    const client = newClient();
    client.setQueryData(k.employeeRequests(3), []);
    client.setQueryData(k.employeeRequestsByStatus(2, 'APPROVED' as LeaveStatus), []);

    await mutate(m.useCreateLeaveRequest, {}, client);

    expect(client.getQueryData<unknown>(k.employeeRequests(3))).toEqual([]);
    expect(client.getQueryData<unknown>(k.employeeRequestsByStatus(2, 'APPROVED' as LeaveStatus))).toEqual([]);
  });

  test('useUpdateLeaveRequest patches the request in place', async () => {
    const updated = { ...leave(5), reason: 'changed' };
    const call = stub(s, 'updateRequest', updated);
    const client = newClient();
    client.setQueryData(k.employeeRequests(2), [leave(5), leave(6)]);

    await mutate(m.useUpdateLeaveRequest, { requestId: 5, employeeId: 2, dto: {} }, client);

    expect(call.mock.calls).toEqual([[5, 2, {}]]);
    expect(client.getQueryData<unknown>(k.employeeRequests(2))).toEqual([updated, leave(6)]);
    expect(client.getQueryData<unknown>(k.request(5))).toEqual(updated);
  });

  test('useSubmitLeaveRequest refreshes every request view and the balances', async () => {
    const call = stub(s, 'submitRequest', leave(5));
    const client = newClient();
    seed(client, keys, []);

    await mutate(m.useSubmitLeaveRequest, { employeeId: 2, requestId: 5 }, client);

    expect(call.mock.calls).toEqual([[2, 5]]);
    expect(invalidated(client, keys)).toEqual(
      all('balances', 'summary', 'policyBalance', 'request', 'mine', 'organization', 'pending', 'pendingCount', 'delegatePending')
    );
  });

  test.each([
    ['useCancelLeaveRequest', m.useCancelLeaveRequest, 'cancelRequest', [5, 2, undefined]],
    ['useWithdrawLeaveRequest', m.useWithdrawLeaveRequest, 'withdrawRequest', [5, 2]],
  ] as const)('%s refreshes the request, the lists and the balances', async (_name, use, method, args) => {
    const call = stub(s, method);
    const client = newClient();
    seed(client, keys);

    await mutate(use as never, { requestId: 5, employeeId: 2 }, client);

    expect(call.mock.calls).toEqual([[...args]]);
    expect(invalidated(client, keys)).toEqual(all('balances', 'summary', 'policyBalance', 'request', 'mine', 'organization'));
  });

  test.each([
    ['useCheckConflicts', m.useCheckConflicts, 'checkConflicts', { employeeId: 2, startDate: from, endDate: to }, [2, from, to]],
    ['useCalculateDays', m.useCalculateDays, 'calculateDays', { days: 1 }, [{ days: 1 }]],
  ] as const)('%s returns the answer and touches no cache', async (_name, use, method, variables, args) => {
    const call = stub(s, method, 'answer');
    const client = newClient();
    seed(client, keys);

    expect(await mutate(use as never, variables, client)).toBe('answer');
    expect(call.mock.calls).toEqual([[...args]]);
    expect(invalidated(client, keys)).toEqual([]);
  });
});

describe('leave approval mutations', () => {
  const queue = () => {
    const client = newClient();
    seed(client, keys);
    client.setQueryData(k.pendingApprovals(9), [leave(5), leave(6)]);
    client.setQueryData(k.pendingApprovalsCount(9), 2);
    return client;
  };

  test.each([
    ['useApproveLeaveRequest', m.useApproveLeaveRequest, 'approveRequest', ['calendar']],
    ['useRejectLeaveRequest', m.useRejectLeaveRequest, 'rejectRequest', []],
    ['useDelegateApproval', m.useDelegateApproval, 'delegateApproval', null],
  ] as const)('%s takes the request off the queue', async (_name, use, method, extra) => {
    const call = stub(s, method);
    const client = queue();

    await mutate(use as never, { requestId: 5, approverId: 9, dto: {} }, client);

    expect(call.mock.calls).toEqual([[5, {}]]);
    expect(client.getQueryData<unknown>(k.pendingApprovals(9))).toEqual([leave(6)]);
    expect(client.getQueryData<number>(k.pendingApprovalsCount(9))).toBe(1);
    // A decision also changes the employee and organization lists; a
    // delegation is left as it was.
    const decided = extra
      ? ['mine', 'organization', 'balances', 'otherBalances', 'summary', 'policyBalance', 'transactions', ...extra]
      : [];
    expect(invalidated(client, keys)).toEqual(all('request', 'history', 'chain', ...decided));
  });

  test('useDelegateApproval refreshes the delegate queue', async () => {
    stub(s, 'delegateApproval');
    const client = queue();

    await mutate(m.useDelegateApproval, { requestId: 5, approverId: 9, dto: { delegateToId: 11 } }, client);

    expect(invalidated(client, keys)).toEqual(all('request', 'history', 'chain', 'delegatePending'));
  });
});

describe('notification mutations', () => {
  const inbox = () => {
    const client = newClient();
    const notes = [
      { id: 1, isRead: false },
      { id: 2, isRead: false },
    ];
    client.setQueryData(k.unreadNotifications(2), notes);
    client.setQueryData(k.unreadCount(2), 2);
    client.setQueryData(k.employeeNotifications(2, 0, 10), notes);
    client.setQueryData(k.employeeNotifications(3, 0, 10), notes);
    return client;
  };

  test('useMarkNotificationAsRead patches one notification', async () => {
    const call = stub(s, 'markAsRead');
    const client = inbox();

    await mutate(m.useMarkNotificationAsRead, { notificationId: 1, employeeId: 2 }, client);

    expect(call.mock.calls).toEqual([[1]]);
    expect(client.getQueryData<unknown>(k.unreadNotifications(2))).toEqual([{ id: 2, isRead: false }]);
    expect(client.getQueryData<number>(k.unreadCount(2))).toBe(1);
    expect(client.getQueryData<unknown>(k.employeeNotifications(2, 0, 10))).toEqual([
      { id: 1, isRead: true },
      { id: 2, isRead: false },
    ]);
  });

  test('useMarkAllNotificationsAsRead clears the unread views of that employee only', async () => {
    const call = stub(s, 'markAllAsRead');
    const client = inbox();

    await mutate(m.useMarkAllNotificationsAsRead, 2, client);

    expect(call.mock.calls).toEqual([[2]]);
    expect(client.getQueryData<unknown>(k.unreadNotifications(2))).toEqual([]);
    expect(client.getQueryData<number>(k.unreadCount(2))).toBe(0);
    expect(client.getQueryData<unknown>(k.employeeNotifications(2, 0, 10))).toEqual([
      { id: 1, isRead: true },
      { id: 2, isRead: true },
    ]);
    expect(client.getQueryData<unknown>(k.employeeNotifications(3, 0, 10))).toEqual([
      { id: 1, isRead: false },
      { id: 2, isRead: false },
    ]);
  });
});

describe('leave mutation errors', () => {
  test.each([
    ['useCreateLeavePolicy', m.useCreateLeavePolicy, 'createPolicy', {}],
    ['useUpdateLeavePolicy', m.useUpdateLeavePolicy, 'updatePolicy', { policyId: 1, updates: {} }],
    ['useDeleteLeavePolicy', m.useDeleteLeavePolicy, 'deletePolicy', 1],
    ['useActivateLeavePolicy', m.useActivateLeavePolicy, 'activatePolicy', 1],
    ['useDuplicateLeavePolicy', m.useDuplicateLeavePolicy, 'duplicatePolicy', { policyId: 1, targetOrganizationId: 4 }],
    ['useRecalculateBalances', m.useRecalculateBalances, 'recalculateBalances', 2],
    ['useAdjustBalance', m.useAdjustBalance, 'adjustBalance', {}],
    ['useCreateLeaveRequest', m.useCreateLeaveRequest, 'createRequest', {}],
    ['useUpdateLeaveRequest', m.useUpdateLeaveRequest, 'updateRequest', { requestId: 5, employeeId: 2, dto: {} }],
    ['useSubmitLeaveRequest', m.useSubmitLeaveRequest, 'submitRequest', { requestId: 5, employeeId: 2 }],
    ['useCancelLeaveRequest', m.useCancelLeaveRequest, 'cancelRequest', { requestId: 5, employeeId: 2 }],
    ['useWithdrawLeaveRequest', m.useWithdrawLeaveRequest, 'withdrawRequest', { requestId: 5, employeeId: 2 }],
    ['useApproveLeaveRequest', m.useApproveLeaveRequest, 'approveRequest', { requestId: 5, approverId: 9, dto: {} }],
    ['useRejectLeaveRequest', m.useRejectLeaveRequest, 'rejectRequest', { requestId: 5, approverId: 9, dto: {} }],
    ['useDelegateApproval', m.useDelegateApproval, 'delegateApproval', { requestId: 5, approverId: 9, dto: {} }],
    ['useMarkNotificationAsRead', m.useMarkNotificationAsRead, 'markAsRead', { notificationId: 1, employeeId: 2 }],
    ['useMarkAllNotificationsAsRead', m.useMarkAllNotificationsAsRead, 'markAllAsRead', 2],
  ] as const)('%s rejects with the service error and leaves the cache alone', async (_name, use, method, variables) => {
    const error = refusal();
    stubFailure(s, method, error);
    const client = newClient();
    seed(client, keys);

    await expect(mutate(use as never, variables, client)).rejects.toBe(error);
    expect(invalidated(client, keys)).toEqual([]);
    for (const key of Object.values(keys)) expect(client.getQueryData<string>(key)).toBe('seeded');
  });
});
