import { describe, expect, test } from 'bun:test';
import {
  isEmailChangeOpen,
  isEmailChangePending,
  parseEmailChangeRequest,
} from './email-change-requests';

const RAW = {
  id: '5e0f6a52-2f0b-4c0e-9a77-0e0c3f0a9b11',
  userId: 31,
  userName: 'Asha',
  currentEmail: 'asha@old.test',
  newEmail: 'asha@new.test',
  status: 'PENDING',
  requestedAt: '2026-12-25T10:00:00Z',
  decidedByUserId: null,
  decidedByName: null,
  decidedAt: null,
  rejectionReason: null,
  appliedAt: null,
  failureReason: null,
};

describe('parseEmailChangeRequest', () => {
  test('reads a pending request', () => {
    const request = parseEmailChangeRequest(RAW);
    expect(request.id).toBe(RAW.id);
    expect(request.newEmail).toBe('asha@new.test');
    expect(request.status).toBe('PENDING');
    expect(request.requestedAt?.toISOString()).toBe('2026-12-25T10:00:00.000Z');
    expect(request.decidedByUserId).toBeUndefined();
  });

  test('reads a rejected request with its reason', () => {
    const request = parseEmailChangeRequest({
      ...RAW,
      status: 'REJECTED',
      decidedByUserId: 2,
      decidedByName: 'Admin',
      decidedAt: '2026-12-25T11:00:00Z',
      rejectionReason: 'Use the company address',
    });
    expect(request.status).toBe('REJECTED');
    expect(request.decidedByName).toBe('Admin');
    expect(request.rejectionReason).toBe('Use the company address');
  });

  test('a status this client does not know reads as UNKNOWN', () => {
    expect(parseEmailChangeRequest({ ...RAW, status: 'ON_HOLD' }).status).toBe('UNKNOWN');
  });

  test('a payload without the new address is refused', () => {
    const { newEmail: _dropped, ...withoutAddress } = RAW;
    expect(() => parseEmailChangeRequest(withoutAddress)).toThrow();
  });
});

describe('open and pending', () => {
  test('only a pending request waits for a decision', () => {
    expect(isEmailChangePending({ status: 'PENDING' })).toBe(true);
    expect(isEmailChangePending({ status: 'APPROVED' })).toBe(false);
  });

  test('a pending or approved request is open', () => {
    expect(isEmailChangeOpen({ status: 'PENDING' })).toBe(true);
    expect(isEmailChangeOpen({ status: 'APPROVED' })).toBe(true);
    expect(isEmailChangeOpen({ status: 'APPLIED' })).toBe(false);
    expect(isEmailChangeOpen({ status: 'FAILED' })).toBe(false);
  });
});
