import { describe } from 'bun:test';
import { describeMutations, describeQueries, useHookHarness, type MutationCase } from '../../../test/hook-harness';
import { contractBillingService as s } from '../../services/contract-billing-service';
import { contractBillingKeys as k } from './keys';
import * as q from './use-contract-billing';
import * as m from './use-contract-billing-mutations';

useHookHarness();

describe('contract billing queries', () => {
  describeQueries([
    {
      name: 'useBillingOverview',
      use: () => q.useBillingOverview(),
      service: s,
      method: 'getOverview',
      key: k.overview(),
      off: [() => q.useBillingOverview({ enabled: false })],
    },
    {
      name: 'useBillingProjects',
      use: () => q.useBillingProjects({ page: 2 } as never),
      service: s,
      method: 'listProjects',
      key: k.projects({ page: 2 } as never),
      args: [{ page: 2 }],
      off: [() => q.useBillingProjects({}, { enabled: false })],
    },
    {
      name: 'useBillingProject',
      use: () => q.useBillingProject(3),
      service: s,
      method: 'getProject',
      key: k.project(3),
      args: [3],
      off: [() => q.useBillingProject(undefined)],
    },
    {
      name: 'useBillingActivity',
      use: () => q.useBillingActivity({ projectId: 3, limit: 5 }),
      service: s,
      method: 'listActivity',
      key: k.activity({ projectId: 3, limit: 5 }),
      args: [{ projectId: 3, limit: 5 }],
      off: [() => q.useBillingActivity({}, { enabled: false })],
    },
    {
      name: 'usePaymentAuthorizer',
      use: () => q.usePaymentAuthorizer(3),
      service: s,
      method: 'getPaymentAuthorizer',
      key: k.paymentAuthorizer(3),
      args: [3],
      off: [() => q.usePaymentAuthorizer(undefined), () => q.usePaymentAuthorizer(3, { enabled: false })],
    },
    {
      name: 'useBillPayments',
      use: () => q.useBillPayments('b1'),
      service: s,
      method: 'getBillPayments',
      key: k.payments('b1'),
      args: ['b1'],
      off: [() => q.useBillPayments(undefined), () => q.useBillPayments('b1', { enabled: false })],
    },
    {
      name: 'useBillingContracts',
      use: () => q.useBillingContracts(),
      service: s,
      method: 'listContracts',
      key: k.contracts(),
      args: [{}],
      off: [() => q.useBillingContracts({}, { enabled: false })],
    },
    {
      name: 'useContractBilling',
      use: () => q.useContractBilling(4),
      service: s,
      method: 'getContract',
      key: k.contract(4),
      args: [4],
      off: [() => q.useContractBilling(undefined)],
    },
    {
      name: 'useBills',
      use: () => q.useBills(),
      service: s,
      method: 'listBills',
      key: k.bills(),
      args: [{}],
      off: [() => q.useBills({}, { enabled: false })],
    },
    ...(
      [
        ['useBill', q.useBill, 'getBill', k.bill('b1')],
        ['useBillEvents', q.useBillEvents, 'getEvents', k.events('b1')],
        ['useBillDocuments', q.useBillDocuments, 'getDocuments', k.documents('b1')],
      ] as const
    ).map(([name, hook, method, key]) => ({
      name,
      use: () => hook('b1'),
      service: s,
      method,
      key,
      args: ['b1'],
      off: [() => hook(undefined)],
    })),
  ]);
});

const keys = {
  overview: k.overview(),
  project: k.project(3),
  contract: k.contract(4),
  bills: k.bills(),
  bill: k.bill('b1'),
  payments: k.payments('b1'),
};

const req = { any: 'body' };

/** Every billing write moves totals, so each one refreshes the whole domain. */
const writes: Array<[string, () => never, string, unknown, unknown[]]> = [
  ['useAddBoqItem', m.useAddBoqItem as never, 'addBoqItem', { subContractId: 4, req }, [4, req]],
  ['useUpdateBoqItem', m.useUpdateBoqItem as never, 'updateBoqItem', { itemId: 'i1', req }, ['i1', req]],
  ['useDeleteBoqItem', m.useDeleteBoqItem as never, 'deleteBoqItem', 'i1', ['i1']],
  ['useAddDeductionRule', m.useAddDeductionRule as never, 'addDeductionRule', { subContractId: 4, req }, [4, req]],
  ['useUpdateDeductionRule', m.useUpdateDeductionRule as never, 'updateDeductionRule', { ruleId: 'd1', req }, ['d1', req]],
  ['useDeleteDeductionRule', m.useDeleteDeductionRule as never, 'deleteDeductionRule', 'd1', ['d1']],
  [
    'useAddMilestoneRequirement',
    m.useAddMilestoneRequirement as never,
    'addRequirement',
    { subContractId: 4, milestoneId: 9, req },
    [4, 9, req],
  ],
  [
    'useUpdateMilestoneRequirement',
    m.useUpdateMilestoneRequirement as never,
    'updateRequirement',
    { requirementId: 'q1', req },
    ['q1', req],
  ],
  ['useDeleteMilestoneRequirement', m.useDeleteMilestoneRequirement as never, 'deleteRequirement', 'q1', ['q1']],
  ['useCreateBill', m.useCreateBill as never, 'createBill', req, [req]],
  ['useUpdateBill', m.useUpdateBill as never, 'updateBill', { id: 'b1', req }, ['b1', req]],
  ['useSaveBillMeasurement', m.useSaveBillMeasurement as never, 'saveMeasurement', { id: 'b1', req }, ['b1', req]],
  ['useReplaceBillAdjustments', m.useReplaceBillAdjustments as never, 'replaceAdjustments', { id: 'b1', adjustments: [] }, ['b1', []]],
  ...(['submit', 'cancel', 'verify', 'certify', 'approve'] as const).map(
    (step): [string, () => never, string, unknown, unknown[]] => [
      `useBillStep ${step}`,
      m.useBillStep as never,
      `${step}Bill`,
      { id: 'b1', step },
      ['b1'],
    ]
  ),
  ['useReturnBill', m.useReturnBill as never, 'returnBill', { id: 'b1', reason: 'short' }, ['b1', 'short']],
  ['useAddBillNote', m.useAddBillNote as never, 'addNote', { id: 'b1', text: 'note' }, ['b1', 'note']],
  [
    'useRegisterBillDocuments',
    m.useRegisterBillDocuments as never,
    'registerDocuments',
    { id: 'b1', uploads: [], documentType: 'INVOICE' },
    ['b1', [], 'INVOICE'],
  ],
  ['useDeleteBillDocument', m.useDeleteBillDocument as never, 'deleteDocument', { id: 'b1', attachmentId: 2 }, ['b1', 2]],
  ['useRaiseBillPayment', m.useRaiseBillPayment as never, 'raiseBillPayment', { billId: 'b1', req }, ['b1', req]],
  ['useAuthorizeBillPayment', m.useAuthorizeBillPayment as never, 'authorizeBillPayment', 'p1', ['p1']],
  ['useRejectBillPayment', m.useRejectBillPayment as never, 'rejectBillPayment', { paymentId: 'p1', text: 'no' }, ['p1', 'no']],
  ['useRecordBillPayment', m.useRecordBillPayment as never, 'recordBillPayment', { paymentId: 'p1', req }, ['p1', req]],
  ['useSyncBillPayment', m.useSyncBillPayment as never, 'syncBillPayment', 'p1', ['p1']],
  ['useSetPaymentAuthorizer', m.useSetPaymentAuthorizer as never, 'setPaymentAuthorizer', { projectId: 3, req }, [3, req]],
  ['useClearPaymentAuthorizer', m.useClearPaymentAuthorizer as never, 'clearPaymentAuthorizer', 3, [3]],
];

describe('contract billing mutations', () => {
  describeMutations(
    keys,
    writes.map(
      ([name, use, method, variables, args]): MutationCase => ({
        name,
        use,
        service: s,
        method,
        variables,
        args,
        stale: Object.keys(keys),
      })
    )
  );
});
