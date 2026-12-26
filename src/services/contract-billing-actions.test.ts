/**
 * The steps a running account bill goes through. Each one is its own endpoint,
 * so a wrong path would take a different step with someone's money.
 */
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';

import { api } from '../lib/api/api-client';
import { contractBillingService as billing } from './contract-billing-service';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;
const VERBS = ['get', 'post', 'put', 'delete'] as const;

let calls: { verb: string; args: Raw[] }[] = [];
let restore: (() => void)[] = [];

beforeEach(() => {
  calls = [];
  restore = VERBS.map((verb) => {
    const spy = spyOn(api, verb).mockImplementation((async (...args: Raw[]) => {
      calls.push({ verb, args });
      return {};
    }) as Raw);
    return () => spy.mockRestore();
  });
});

afterEach(() => restore.forEach((undo) => undo()));

const BASE = '/contract-billing/web';

type Case = [name: string, run: () => Promise<unknown>, verb: string, path: string];

const cases: Case[] = [
  ['overview', () => billing.getOverview(), 'get', '/overview'],
  ['project', () => billing.getProject(7), 'get', '/projects/7'],
  ['contract', () => billing.getContract(3), 'get', '/contracts/3'],
  ['BOQ items', () => billing.listBoqItems(3), 'get', '/contracts/3/boq-items'],
  ['delete BOQ item', () => billing.deleteBoqItem('i'), 'delete', '/boq-items/i'],
  ['deduction rules', () => billing.listDeductionRules(3), 'get', '/contracts/3/deduction-rules'],
  ['delete deduction rule', () => billing.deleteDeductionRule('r'), 'delete', '/deduction-rules/r'],
  ['requirements', () => billing.listRequirements(3, 4), 'get', '/contracts/3/milestones/4/requirements'],
  ['delete requirement', () => billing.deleteRequirement('q'), 'delete', '/requirements/q'],
  ['bill', () => billing.getBill('b'), 'get', '/bills/b'],
  ['submit', () => billing.submitBill('b'), 'post', '/bills/b/submit'],
  ['cancel', () => billing.cancelBill('b'), 'post', '/bills/b/cancel'],
  ['verify', () => billing.verifyBill('b'), 'post', '/bills/b/verify'],
  ['return', () => billing.returnBill('b', 'why'), 'post', '/bills/b/return'],
  ['certify', () => billing.certifyBill('b'), 'post', '/bills/b/certify'],
  ['approve', () => billing.approveBill('b'), 'post', '/bills/b/approve'],
  ['events', () => billing.getEvents('b'), 'get', '/bills/b/events'],
];

describe('contract billing calls the step it names', () => {
  test.each(cases)('%s', async (_name, run, verb, path) => {
    // The empty reply is not a bill; only the request is under test here.
    await run().catch(() => {});
    expect(calls).toHaveLength(1);
    expect(calls[0]!.verb).toBe(verb);
    expect(calls[0]!.args[0]).toBe(`${BASE}${path}`);
  });

  test('a returned bill carries the reason', async () => {
    await billing.returnBill('b', 'short measurement').catch(() => {});
    expect(calls[0]!.args[1]).toEqual({ text: 'short measurement' });
  });
});
