/**
 * The bodies finance writes send. An unset field must stay off the wire, and a
 * zero amount must not be dropped as if it were unset.
 */
import { describe, expect, test } from 'bun:test';

import { createAccountToJson } from './account-create';
import { createCompanyBankAccountToJson } from './company-bank-account-create';
import { createCustomerToJson } from './customer-create';
import { updateCustomerToJson } from './customer-update';
import { createInvoiceToJson } from './invoice-create';
import { postJournalToJson } from './journal-entry-create';
import { recordPaymentToJson } from './payment-create';

const address = {
  line1: 'a',
  line2: 'b',
  city: 'c',
  state: 'd',
  stateCode: '32',
  postalCode: '1',
  country: 'IN',
};

const customer = {
  name: 'n',
  gstin: 'g',
  pan: 'p',
  email: 'e',
  phone: 'f',
  billingAddress: address,
  creditLimit: 0,
  paymentTermsDays: 0,
};

describe('finance write payloads', () => {
  test.each([
    ['account', createAccountToJson, { code: '1', name: 'n', type: 'ASSET', parentId: 'p', description: 'd' }, {}],
    [
      'bank account',
      createCompanyBankAccountToJson,
      { bankName: 'b', accountNumber: '1', accountHolderName: 'h', ifscCode: 'i', swiftCode: 's', isDefault: false, ledgerAccountId: 'l' },
      { ledgerAccountId: 'l' },
    ],
    ['new customer', createCustomerToJson, { code: 'C1', ...customer }, {}],
    ['customer update', updateCustomerToJson, customer, {}],
  ] as [string, (dto: never) => Record<string, unknown>, object, object][])(
    '%s sends what was set and nothing else',
    (_name, toJson, full, bare) => {
      expect(toJson(full as never)).toEqual(full as Record<string, unknown>);
      expect(toJson(bare as never)).toEqual(bare as Record<string, unknown>);
    }
  );

  test('an empty address is not sent', () => {
    expect(createCustomerToJson({ billingAddress: {} })).toEqual({});
  });

  test('invoice lines keep a zero tax rate', () => {
    const dto = {
      customerId: 'c',
      invoiceDate: '2026-12-01',
      dueDate: '2026-12-31',
      notes: 'n',
      lines: [
        { description: 'x', quantity: 2, unitPrice: 10.5, taxRate: 0, revenueAccountId: 'r' },
        { quantity: 1, unitPrice: 0, taxRate: 18, revenueAccountId: 'r' },
      ],
    };
    expect(createInvoiceToJson(dto)).toEqual(dto);
  });

  test('journal lines keep both sides, including the zero one', () => {
    const dto = {
      entryDate: '2026-12-01',
      description: 'd',
      reference: 'r',
      lines: [
        { accountId: 'a', debit: 100, credit: 0, narration: 'n' },
        { accountId: 'b', debit: 0, credit: 100 },
      ],
    };
    expect(postJournalToJson(dto)).toEqual(dto);
  });

  test('a payment carries its allocations', () => {
    const dto = {
      customerId: 'c',
      paymentDate: '2026-12-01',
      amount: 100,
      companyBankAccountId: 'b',
      allocations: [{ invoiceId: 'i', allocatedAmount: 100 }],
    };
    expect(recordPaymentToJson(dto)).toEqual(dto);
  });
});
