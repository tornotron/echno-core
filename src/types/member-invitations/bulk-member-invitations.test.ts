import { describe, expect, test } from 'bun:test';

import {
  bulkMemberInvitationRequestToJson,
  parseBulkMemberInvitationPreview,
  parseBulkMemberInvitationResult,
  readyBulkMemberInvitationRows,
} from './bulk-member-invitations';

describe('bulk member invitations', () => {
  test('an unknown status or outcome reads as UNKNOWN and is never sent', () => {
    const preview = parseBulkMemberInvitationPreview({
      rows: [
        { rowNumber: 2, name: 'A', email: 'a@example.com', status: 'READY' },
        { rowNumber: 3, name: 'B', email: 'b@example.com', status: 'SOMETHING_NEW' },
      ],
    });

    expect(preview.rows.map((row) => row.status)).toEqual(['READY', 'UNKNOWN']);
    expect(readyBulkMemberInvitationRows(preview)).toEqual([
      { rowNumber: 2, name: 'A', email: 'a@example.com', designation: undefined, phone: undefined },
    ]);
    expect(parseBulkMemberInvitationResult({ rows: [{ rowNumber: 2, outcome: 'LATER' }] }).rows[0].outcome).toBe(
      'UNKNOWN'
    );
  });

  test('missing counts are worked out from the rows, and missing lists are empty', () => {
    const preview = parseBulkMemberInvitationPreview({
      rows: [
        { rowNumber: 2, status: 'READY' },
        { rowNumber: 3, status: 'ALREADY_MEMBER', errors: ['Already an employee of this organization.'] },
        { rowNumber: 4, status: 'INVALID' },
      ],
    });

    expect(preview).toMatchObject({ readyCount: 1, invalidCount: 1, skippedCount: 1, maxRows: 500, fileErrors: [] });
    expect(preview.rows[2].errors).toEqual([]);

    const result = parseBulkMemberInvitationResult({
      rows: [
        { rowNumber: 2, outcome: 'SENT' },
        { rowNumber: 3, outcome: 'FAILED' },
      ],
    });
    expect(result).toMatchObject({ sentCount: 1, skippedCount: 0, failedCount: 1 });
  });

  test('a file the backend could not use comes back with its reason and no rows', () => {
    const preview = parseBulkMemberInvitationPreview({
      sheetName: null,
      rows: [],
      fileErrors: ['The sheet lists more than 500 people.'],
    });

    expect(preview.sheetName).toBeUndefined();
    expect(preview.rows).toEqual([]);
    expect(preview.fileErrors).toEqual(['The sheet lists more than 500 people.']);
  });

  test('the request leaves out an absent role, manager and cell', () => {
    expect(bulkMemberInvitationRequestToJson({ rows: [{ rowNumber: 2, name: 'A', email: 'a@example.com' }] })).toEqual({
      rows: [{ rowNumber: 2, name: 'A', email: 'a@example.com' }],
    });
    expect(
      bulkMemberInvitationRequestToJson({ roleId: 'r', managerId: 5, rows: [{ rowNumber: 2 }] })
    ).toEqual({ roleId: 'r', managerId: 5, rows: [{ rowNumber: 2 }] });
  });
});
