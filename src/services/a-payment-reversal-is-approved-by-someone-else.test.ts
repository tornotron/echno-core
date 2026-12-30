/**
 * The payment reversal service puts the right verbs on the right routes: a
 * request is a POST naming the payment, with the requester left to the
 * session; the two approvals, the rejection and the withdrawal are POSTs on
 * the request's own path; the list sends its filters as query parameters and
 * reads the shared page envelope. Nothing here is a DELETE.
 */
import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api } from '../lib/api/api-client';
import { paymentReversalsService } from './payment-reversals-service';
import {
  PaymentReversalStatus,
  ReversiblePaymentType,
} from '../types/payment-reversals/enums';

afterEach(() => {
  (api.post as unknown as { mockRestore?: () => void }).mockRestore?.();
  (api.get as unknown as { mockRestore?: () => void }).mockRestore?.();
});

const ID = '5f0c2b1e-8d3a-4c7b-9e1f-2a3b4c5d6e7f';
const PAYMENT = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

const reversalDto = {
  id: ID,
  paymentType: 'CUSTOMER_RECEIPT',
  paymentId: PAYMENT,
  paymentNumber: 'PMT-2026-0031',
  amount: 20000,
  billCount: 1,
  needsSecondApproval: false,
  status: 'PENDING',
  reason: 'Cheque returned unpaid by the bank',
  requestedBy: 7,
  requestedByName: 'Ravi Kumar',
  requestedAt: '2026-12-30T10:15:00',
};

describe('paymentReversalsService', () => {
  test('request posts the payment and the reason', async () => {
    const post = spyOn(api, 'post').mockResolvedValue(reversalDto);

    const r = await paymentReversalsService.request({
      paymentType: ReversiblePaymentType.customerReceipt,
      paymentId: PAYMENT,
      reason: 'Cheque returned unpaid by the bank',
    });

    expect(post).toHaveBeenCalledWith('/finance/payment-reversals/web', {
      paymentType: 'CUSTOMER_RECEIPT',
      paymentId: PAYMENT,
      reason: 'Cheque returned unpaid by the bank',
    });
    expect(r.status).toBe(PaymentReversalStatus.pending);
  });

  test('list sends only the filters given and reads the page envelope', async () => {
    const get = spyOn(api, 'get').mockResolvedValue({
      content: [reversalDto],
      page: 1,
      size: 20,
      totalElements: 21,
      totalPages: 2,
    });

    const page = await paymentReversalsService.list({
      pageNo: 1,
      pageSize: 20,
      status: PaymentReversalStatus.pending,
      paymentType: ReversiblePaymentType.customerReceipt,
    });

    expect(get).toHaveBeenCalledWith('/finance/payment-reversals/web', {
      pageNo: 1,
      pageSize: 20,
      status: 'PENDING',
      paymentType: 'CUSTOMER_RECEIPT',
    });
    expect(page.content).toHaveLength(1);
    expect(page.number).toBe(1);
    expect(page.totalElements).toBe(21);
    expect(page.totalPages).toBe(2);
    expect(page.hasMore).toBe(false);
  });

  test('the first approval is a bare POST on the request', async () => {
    const post = spyOn(api, 'post').mockResolvedValue({
      ...reversalDto,
      status: 'AWAITING_SECOND_APPROVAL',
      firstApprovedBy: 3,
    });

    const r = await paymentReversalsService.approve(ID);

    expect(post).toHaveBeenCalledWith(`/finance/payment-reversals/web/${ID}/approve`);
    expect(r.status).toBe(PaymentReversalStatus.awaitingSecondApproval);
  });

  test('the second approval has a path of its own', async () => {
    const post = spyOn(api, 'post').mockResolvedValue({ ...reversalDto, status: 'APPROVED' });

    const r = await paymentReversalsService.secondApprove(ID);

    expect(post).toHaveBeenCalledWith(`/finance/payment-reversals/web/${ID}/second-approval`);
    expect(r.status).toBe(PaymentReversalStatus.approved);
  });

  test('reject carries the reason', async () => {
    const post = spyOn(api, 'post').mockResolvedValue({
      ...reversalDto,
      status: 'REJECTED',
      decisionNote: 'The receipt is correct',
    });

    const r = await paymentReversalsService.reject(ID, { reason: 'The receipt is correct' });

    expect(post).toHaveBeenCalledWith(`/finance/payment-reversals/web/${ID}/reject`, {
      reason: 'The receipt is correct',
    });
    expect(r.decisionNote).toBe('The receipt is correct');
  });

  test('cancel is a bare POST on the request', async () => {
    const post = spyOn(api, 'post').mockResolvedValue({ ...reversalDto, status: 'CANCELLED' });

    const r = await paymentReversalsService.cancel(ID);

    expect(post).toHaveBeenCalledWith(`/finance/payment-reversals/web/${ID}/cancel`);
    expect(r.status).toBe(PaymentReversalStatus.cancelled);
  });
});
