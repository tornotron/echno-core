/**
 * The customer payment listing (echno-backend `GET /finance/payments/web`).
 *
 * Until the endpoint existed this client had record and get by id only, and a
 * screen could reach a payment only from the journal entry it posted. These
 * pin what a list screen relies on: the page total, each row's status and its
 * invoice numbers, and that an unreadable row is reported rather than dropped.
 */
import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api, ApiError } from '../lib/api/api-client';
import { logger } from '../lib/logger';
import { financePaymentService, PAYMENT_PAGE_SIZE } from './finance-payment-service';
import { CustomerPaymentStatus } from '../types/finance';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

afterEach(() => {
  (api.get as unknown as { mockRestore?: () => void }).mockRestore?.();
  (logger.error as unknown as { mockRestore?: () => void }).mockRestore?.();
});

const paymentRow: Raw = {
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  paymentNumber: 'PAY-2026-0031',
  customerId: '6b1e9c22-9f8a-4a1b-9c0e-1d2f3a4b5c6d',
  customerName: 'Riverside Builders',
  paymentDate: '2026-08-10',
  amount: 20000,
  status: 'REVERSED',
  allocations: [
    {
      id: 'd4e5f6a7-b8c9-4d0e-8f2a-3b4c5d6e7f80',
      invoiceId: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
      invoiceNumber: 'INV-2026-0042',
      allocatedAmount: 20000,
    },
  ],
};

describe('listing customer payments', () => {
  test('reads the rows with their status and invoice numbers, and keeps the total', async () => {
    spyOn(api, 'get').mockResolvedValue({
      content: [paymentRow],
      page: 1,
      size: 20,
      totalElements: 41,
      totalPages: 3,
    });

    const result = await financePaymentService.list({ pageNo: 1 });

    expect(result.content).toHaveLength(1);
    expect(result.content[0]?.status).toBe(CustomerPaymentStatus.REVERSED);
    expect(result.content[0]?.allocations[0]?.invoiceNumber).toBe('INV-2026-0042');
    expect(result.totalElements).toBe(41);
    expect(result.number).toBe(1);
    expect(result.hasMore).toBe(true);
  });

  test('sends only the filters the caller set', async () => {
    const get = spyOn(api, 'get').mockResolvedValue({ content: [] });

    await financePaymentService.list({ status: CustomerPaymentStatus.POSTED, from: '2026-08-01' });

    expect(get).toHaveBeenCalledWith('/finance/payments/web', {
      pageNo: 0,
      pageSize: PAYMENT_PAGE_SIZE,
      status: 'POSTED',
      from: '2026-08-01',
    });
  });

  test('an unreadable row is a 422, not a shorter list', async () => {
    spyOn(api, 'get').mockResolvedValue({ content: [paymentRow, { paymentNumber: 'no id' }] });
    spyOn(logger, 'error').mockImplementation(() => {});

    const error = await financePaymentService.list().then(
      () => undefined,
      (caught) => caught
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(422);
  });

  test('a reply with no page envelope reads as an empty page', async () => {
    spyOn(api, 'get').mockResolvedValue({});

    const result = await financePaymentService.list();

    expect(result.content).toEqual([]);
    expect(result.totalElements).toBe(0);
    expect(result.hasMore).toBe(false);
  });
});
