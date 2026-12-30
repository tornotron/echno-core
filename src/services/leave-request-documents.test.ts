/**
 * Proof documents on a leave request: the calls that list, attach and remove
 * them, and the rule that says when a leave needs one.
 */
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';

import { api, ApiError } from '../lib/api/api-client';
import { logger } from '../lib/logger';
import { parseLeaveRequest, requiresSupportingDocument } from '../types/leave';
import { leaveService as leave } from './leave-service';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

const DOCS = '/leave-requests/web/request-id/5/attachments';
const certificate = { id: 31, fileName: 'certificate.pdf', contentType: 'application/pdf', fileSize: 2048 };

let restore: (() => void)[] = [];

beforeEach(() => {
  restore = [];
  const quiet = spyOn(logger, 'error').mockImplementation((() => {}) as Raw);
  restore.push(() => quiet.mockRestore());
});

afterEach(() => restore.forEach((undo) => undo()));

function stub<K extends 'get' | 'postFormData' | 'delete'>(verb: K, reply: (...args: Raw[]) => unknown) {
  const calls: Raw[][] = [];
  const spy = spyOn(api, verb).mockImplementation((async (...args: Raw[]) => {
    calls.push(args);
    return reply(...args);
  }) as Raw);
  restore.push(() => spy.mockRestore());
  return calls;
}

describe('leave request documents', () => {
  test('lists every page of a request\'s documents', async () => {
    const calls = stub('get', (_path, params) =>
      params.page === 0
        ? { content: [certificate], page: 0, size: params.size, totalElements: 2, totalPages: 2, last: false }
        : { content: [{ ...certificate, id: 32 }], page: 1, size: params.size, totalElements: 2, totalPages: 2, last: true }
    );

    const documents = await leave.getRequestDocuments(5);

    expect(documents.map((d) => d.id)).toEqual([31, 32]);
    expect(calls[0]![0]).toBe(DOCS);
    expect(calls[0]![1]).toMatchObject({ page: 0 });
    expect(calls[1]![1]).toMatchObject({ page: 1 });
  });

  test('attaches each file as an attachments part', async () => {
    const calls = stub('postFormData', () => [certificate]);
    const files = [
      new File(['a'], 'certificate.pdf', { type: 'application/pdf' }),
      new File(['b'], 'discharge.png', { type: 'image/png' }),
    ];

    const stored = await leave.uploadRequestDocuments(5, files);

    expect(stored[0]!.id).toBe(31);
    expect(calls).toHaveLength(1);
    expect(calls[0]![0]).toBe(DOCS);
    const form = calls[0]![1] as FormData;
    expect(form.getAll('attachments').map((f) => (f as File).name)).toEqual([
      'certificate.pdf',
      'discharge.png',
    ]);
  });

  test('removes one document by id', async () => {
    const calls = stub('delete', () => undefined);

    await leave.deleteRequestDocument(5, 31);

    expect(calls).toEqual([[`${DOCS}/31`]]);
  });

  test('an unreadable document is a 422', async () => {
    stub('postFormData', () => [{ id: 'x' }]);

    const error = await leave.uploadRequestDocuments(5, []).then(
      () => undefined,
      (caught) => caught
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(422);
  });
});

describe('requiresSupportingDocument', () => {
  test('no policy, or a policy that asks for none, needs nothing', () => {
    expect(requiresSupportingDocument(undefined)).toBe(false);
    expect(requiresSupportingDocument({ requiresAttachment: false }, 30)).toBe(false);
  });

  test('a policy with no day threshold needs proof for every leave', () => {
    expect(requiresSupportingDocument({ requiresAttachment: true })).toBe(true);
    expect(requiresSupportingDocument({ requiresAttachment: true }, 0.5)).toBe(true);
  });

  test('with a threshold, only a leave longer than it needs proof', () => {
    const policy = { requiresAttachment: true, attachmentRequiredAfterDays: 2 };
    expect(requiresSupportingDocument(policy, 2)).toBe(false);
    expect(requiresSupportingDocument(policy, 2.5)).toBe(true);
    expect(requiresSupportingDocument(policy)).toBe(false);
  });
});

describe('parseLeaveRequest proof fields', () => {
  const base = { id: 5, employeeId: 4, leavePolicyId: 3, status: 'DRAFT' };

  test('reads them when the backend sends them', () => {
    const request = parseLeaveRequest({ ...base, attachmentRequired: true, attachmentCount: 1 });
    expect(request.attachmentRequired).toBe(true);
    expect(request.attachmentCount).toBe(1);
  });

  test('leaves them unset when it does not', () => {
    const request = parseLeaveRequest({ ...base, attachmentCount: null });
    expect(request.attachmentRequired).toBeUndefined();
    expect(request.attachmentCount).toBeUndefined();
  });
});
