import { describe, expect, test } from 'bun:test';
import { CustomerPaymentStatus, parsePayment } from './payment';
import { ConstructionPaymentVoucherStatus, parseConstructionPaymentVoucherStatus } from './construction-payment';

const payment = {
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  paymentNumber: 'PMT-2026-0031',
  amount: 20000,
  allocations: [],
};

describe('a payment carries whether it stands', () => {
  test('POSTED and REVERSED are read', () => {
    expect(parsePayment({ ...payment, status: 'POSTED' }).status).toBe(CustomerPaymentStatus.POSTED);
    expect(parsePayment({ ...payment, status: 'REVERSED' }).status).toBe(CustomerPaymentStatus.REVERSED);
  });

  test('a backend that predates the field leaves it unset', () => {
    expect(parsePayment(payment).status).toBeUndefined();
  });

  test('a voucher can be reversed', () => {
    expect(parseConstructionPaymentVoucherStatus('REVERSED')).toBe(ConstructionPaymentVoucherStatus.REVERSED);
  });
});
