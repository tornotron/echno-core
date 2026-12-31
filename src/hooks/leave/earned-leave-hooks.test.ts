import { describe } from 'bun:test';
import {
  describeMutations,
  describeQueries,
  useHookHarness,
  type QueryCase,
} from '../../../test/hook-harness';
import { earnedLeaveService as s } from '../../services/earned-leave-service';
import { EncashmentStatus } from '../../types/leave';
import * as h from './use-earned-leave';
import { earnedLeaveKeys as k } from './use-earned-leave';
import { leaveKeys } from './use-leave';

useHookHarness();

const id = '0b6f1c9e-4d0a-4c1e-9f3a-2f6d8a1b7c55';

const c = (
  name: string,
  use: QueryCase['use'],
  method: string,
  key: QueryCase['key'],
  args: unknown[],
  off?: QueryCase['off']
): QueryCase => ({ name, use, service: s, method, key, args, off });

describe('earned leave queries', () => {
  describeQueries([
    c('useEarnedLeaveSettings', () => h.useEarnedLeaveSettings(), 'getSettings', k.settings(), [], [
      () => h.useEarnedLeaveSettings(false),
    ]),
    c('useEarnedLeaveAccruals', () => h.useEarnedLeaveAccruals(18), 'getAccruals', k.employeeAccruals(18), [18, 0, 12], [
      () => h.useEarnedLeaveAccruals(0),
    ]),
    c('useEmployeeEncashments', () => h.useEmployeeEncashments(18, 1, 5), 'getEmployeeEncashments', k.employeeEncashments(18, 1, 5), [18, 1, 5], [
      () => h.useEmployeeEncashments(0),
    ]),
    c('useEncashmentQueue', () => h.useEncashmentQueue(EncashmentStatus.PENDING), 'getEncashmentQueue', k.encashmentQueue(EncashmentStatus.PENDING), ['PENDING', 0, 10], [
      () => h.useEncashmentQueue(undefined, 0, 10, false),
    ]),
    c('useEncashment', () => h.useEncashment(id), 'getEncashment', k.encashment(id), [id], [() => h.useEncashment('')]),
  ]);
});

const keys = {
  settings: k.settings(),
  accruals: k.employeeAccruals(18),
  mine: k.employeeEncashments(18),
  queue: k.encashmentQueue(EncashmentStatus.PENDING),
  wholeQueue: k.encashmentQueue(),
  otherDetail: k.encashment('other'),
  balances: leaveKeys.employeeBalances(18),
  summary: leaveKeys.employeeBalanceSummary(18),
  transactions: leaveKeys.transactions(18),
  policies: leaveKeys.policies(),
  requests: leaveKeys.requests(),
};

const encashment = { id, employeeId: 18, status: 'PENDING' };
const settled = ['mine', 'queue', 'wholeQueue', 'balances', 'summary', 'transactions'];

describe('earned leave mutations', () => {
  describeMutations(keys, [
    {
      name: 'useUpdateEarnedLeaveSettings',
      use: h.useUpdateEarnedLeaveSettings,
      service: s,
      method: 'updateSettings',
      variables: { accrualEnabled: true },
      args: [{ accrualEnabled: true }],
      answer: { accrualEnabled: true },
      stale: ['settings', 'balances', 'summary', 'transactions'],
    },
    {
      name: 'useRunEarnedLeaveAccrual',
      use: h.useRunEarnedLeaveAccrual,
      service: s,
      method: 'runAccrual',
      variables: undefined,
      args: [],
      answer: { monthsPosted: 3 },
      stale: ['accruals', 'balances', 'summary', 'transactions'],
    },
    {
      name: 'useRequestEncashment',
      use: h.useRequestEncashment,
      service: s,
      method: 'requestEncashment',
      variables: { employeeId: 18, days: 10 },
      args: [{ employeeId: 18, days: 10 }],
      answer: encashment,
      stale: settled,
    },
    {
      name: 'useApproveEncashment',
      use: h.useApproveEncashment,
      service: s,
      method: 'approveEncashment',
      variables: { id, note: 'ok' },
      args: [id, { note: 'ok' }],
      answer: encashment,
      stale: settled,
    },
    {
      name: 'useRejectEncashment',
      use: h.useRejectEncashment,
      service: s,
      method: 'rejectEncashment',
      variables: { id },
      args: [id, { note: undefined }],
      answer: encashment,
      stale: settled,
    },
    {
      name: 'useCancelEncashment',
      use: h.useCancelEncashment,
      service: s,
      method: 'cancelEncashment',
      variables: { id },
      args: [id, { note: undefined }],
      answer: encashment,
      stale: settled,
    },
  ]);
});
