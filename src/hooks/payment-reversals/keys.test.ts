import { describe, expect, test } from 'bun:test';
import { paymentReversalKeys } from './keys';
import {
  PaymentReversalStatus,
  ReversiblePaymentType,
} from '../../types/payment-reversals/enums';

describe('paymentReversalKeys', () => {
  test('every key sits under the namespace root', () => {
    expect(paymentReversalKeys.detail('a')[0]).toBe('payment-reversals');
    expect(paymentReversalKeys.list()[0]).toBe('payment-reversals');
    expect(paymentReversalKeys.list().slice(0, 2)).toEqual([...paymentReversalKeys.lists()]);
  });

  test('a filtered page and the unfiltered page are different keys', () => {
    expect(paymentReversalKeys.list({ pageNo: 0 })).not.toEqual(
      paymentReversalKeys.list({ pageNo: 0, status: PaymentReversalStatus.pending })
    );
    expect(paymentReversalKeys.list()).not.toEqual(
      paymentReversalKeys.list({ paymentType: ReversiblePaymentType.contractBillPayment })
    );
  });

  test('defaults and explicit defaults are the same key', () => {
    expect(paymentReversalKeys.list()).toEqual(paymentReversalKeys.list({ pageNo: 0, pageSize: 10 }));
  });
});
