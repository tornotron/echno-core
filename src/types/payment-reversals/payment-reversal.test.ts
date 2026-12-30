import { describe, expect, test } from 'bun:test';
import {
  PaymentReversalStatus,
  ReversiblePaymentType,
  isPaymentReversible,
  parsePaymentReversal,
  rejectPaymentReversalToJson,
  requestPaymentReversalToJson,
} from './index';

const dto = {
  id: '5f0c2b1e-8d3a-4c7b-9e1f-2a3b4c5d6e7f',
  organizationId: 1,
  paymentType: 'CONSTRUCTION_PAYMENT',
  paymentId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  paymentNumber: 'PMT-2026-0031',
  projectId: 12,
  amount: 20000,
  billCount: 2,
  needsSecondApproval: true,
  status: 'AWAITING_SECOND_APPROVAL',
  reason: 'Cheque returned unpaid by the bank',
  requestedBy: 7,
  requestedByName: 'Ravi Kumar',
  requestedAt: '2026-12-30T10:15:00',
  firstApprovedBy: 3,
  firstApprovedByName: 'Meera N',
  firstApprovedAt: '2026-12-30T11:00:00',
  decidedBy: null,
  decidedByName: null,
  decidedAt: null,
  decisionNote: null,
  reversalJournalEntryId: null,
  createdAt: '2026-12-30T10:15:00',
  updatedAt: '2026-12-30T11:00:00',
};

describe('parsePaymentReversal', () => {
  test('reads every field of the backend DTO', () => {
    const r = parsePaymentReversal(dto);
    expect(r.id).toBe(dto.id);
    expect(r.paymentType).toBe(ReversiblePaymentType.constructionPayment);
    expect(r.paymentId).toBe(dto.paymentId);
    expect(r.status).toBe(PaymentReversalStatus.awaitingSecondApproval);
    expect(r.amount).toBe(20000);
    expect(r.billCount).toBe(2);
    expect(r.needsSecondApproval).toBe(true);
    expect(r.requestedBy).toBe(7);
    expect(r.firstApprovedBy).toBe(3);
    expect(r.firstApprovedByName).toBe('Meera N');
    expect(r.decidedBy).toBeUndefined();
    expect(r.reversalJournalEntryId).toBeUndefined();
  });

  test('a contractor bill payment names the bill it pays', () => {
    const billId = '2c4e6a8b-1d3f-4a5b-8c7d-9e0f1a2b3c4d';
    const r = parsePaymentReversal({ ...dto, paymentType: 'CONTRACT_BILL_PAYMENT', billId });
    expect(r.paymentType).toBe(ReversiblePaymentType.contractBillPayment);
    expect(r.billId).toBe(billId);
  });

  test('the other kinds, and a backend without the field, name no bill', () => {
    expect(parsePaymentReversal({ ...dto, billId: null }).billId).toBeUndefined();
    expect(parsePaymentReversal(dto).billId).toBeUndefined();
  });

  test('a customer receipt sits on no project', () => {
    const r = parsePaymentReversal({ ...dto, paymentType: 'CUSTOMER_RECEIPT', projectId: null });
    expect(r.paymentType).toBe(ReversiblePaymentType.customerReceipt);
    expect(r.projectId).toBeUndefined();
  });

  test('an unknown status reads as pending rather than failing the list', () => {
    expect(parsePaymentReversal({ ...dto, status: 'SOMETHING_NEW' }).status).toBe(
      PaymentReversalStatus.pending
    );
  });

  test('a row without an id or payment id is refused', () => {
    expect(() => parsePaymentReversal({ ...dto, id: null })).toThrow(TypeError);
    expect(() => parsePaymentReversal({ ...dto, paymentId: '' })).toThrow(TypeError);
  });
});

describe('payloads', () => {
  test('a request names the payment and the reason, and nothing about who asks', () => {
    expect(
      requestPaymentReversalToJson({
        paymentType: ReversiblePaymentType.contractBillPayment,
        paymentId: 'abc',
        reason: 'Paid twice',
      })
    ).toEqual({ paymentType: 'CONTRACT_BILL_PAYMENT', paymentId: 'abc', reason: 'Paid twice' });
  });

  test('a rejection carries its reason', () => {
    expect(rejectPaymentReversalToJson({ reason: 'The receipt is correct' })).toEqual({
      reason: 'The receipt is correct',
    });
  });
});

describe('isPaymentReversible', () => {
  test('each kind is reversible from its own settled status only', () => {
    expect(isPaymentReversible(ReversiblePaymentType.customerReceipt, 'POSTED')).toBe(true);
    expect(isPaymentReversible(ReversiblePaymentType.constructionPayment, 'COMPLETED')).toBe(true);
    expect(isPaymentReversible(ReversiblePaymentType.contractBillPayment, 'SETTLED')).toBe(true);

    expect(isPaymentReversible(ReversiblePaymentType.customerReceipt, 'REVERSED')).toBe(false);
    expect(isPaymentReversible(ReversiblePaymentType.constructionPayment, 'PENDING')).toBe(false);
    expect(isPaymentReversible(ReversiblePaymentType.constructionPayment, 'POSTED')).toBe(false);
    expect(isPaymentReversible(ReversiblePaymentType.contractBillPayment, 'REVERSED')).toBe(false);
    expect(isPaymentReversible(ReversiblePaymentType.customerReceipt, undefined)).toBe(false);
  });
});
