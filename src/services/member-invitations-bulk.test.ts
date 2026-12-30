import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api, ApiError } from '../lib/api/api-client';
import { memberInvitationsService } from './member-invitations-service';

afterEach(() => {
  for (const method of ['get', 'post', 'postFormData', 'getBlob'] as const) {
    (api[method] as unknown as { mockRestore?: () => void }).mockRestore?.();
  }
});

const previewDto = {
  sheetName: 'Employees',
  rows: [
    {
      rowNumber: 2,
      name: 'Ravi Kumar',
      email: 'ravi@example.com',
      designation: null,
      phone: '+919847012345',
      status: 'READY',
      errors: [],
    },
    { rowNumber: 3, name: null, email: 'x@example.com', designation: null, phone: null, status: 'INVALID', errors: ['Name is empty.'] },
  ],
  fileErrors: [],
  readyCount: 1,
  invalidCount: 1,
  skippedCount: 0,
  maxRows: 500,
};

describe('memberInvitationsService bulk', () => {
  test('the template is read as bytes', async () => {
    const blob = new Blob(['x']);
    const getBlob = spyOn(api, 'getBlob').mockResolvedValue(blob);

    expect(await memberInvitationsService.downloadBulkTemplate()).toBe(blob);
    expect(getBlob.mock.calls).toEqual([['/invitations/web/bulk/template']]);
  });

  test('the preview posts the file as the multipart field file and parses the rows', async () => {
    const post = spyOn(api, 'postFormData').mockResolvedValue(previewDto);
    const file = new Blob(['Name,Email\n']);

    const preview = await memberInvitationsService.previewBulk(file);

    expect(post.mock.calls[0][0]).toBe('/invitations/web/bulk/preview');
    expect((post.mock.calls[0][1] as FormData).get('file')).toBeInstanceOf(Blob);
    expect(preview.rows[0]).toEqual({
      rowNumber: 2,
      name: 'Ravi Kumar',
      email: 'ravi@example.com',
      designation: undefined,
      phone: '+919847012345',
      status: 'READY',
      errors: [],
    });
    expect(preview.rows[1].status).toBe('INVALID');
    expect(preview.readyCount).toBe(1);
  });

  test('a preview that cannot be read is a 422', async () => {
    spyOn(api, 'postFormData').mockResolvedValue({ rows: [{ name: 'no row number' }] });
    await expect(memberInvitationsService.previewBulk(new Blob([]))).rejects.toThrow(ApiError);
  });

  test('the confirm sends the rows, the role and no absent field, and parses each outcome', async () => {
    const post = spyOn(api, 'post').mockResolvedValue({
      rows: [
        { rowNumber: 2, email: 'ravi@example.com', outcome: 'SENT', invitationId: 'i-1', errors: [] },
        { rowNumber: 4, email: 'asha@example.com', outcome: 'ALREADY_INVITED', invitationId: null, errors: ['Already has an open invitation to this organization.'] },
      ],
      sentCount: 1,
      skippedCount: 1,
      failedCount: 0,
    });

    const result = await memberInvitationsService.inviteBulk({
      roleId: 'r-1',
      rows: [
        { rowNumber: 2, name: 'Ravi', email: 'ravi@example.com', phone: '+919847012345' },
        { rowNumber: 4, name: 'Asha', email: 'asha@example.com' },
      ],
    });

    expect(post.mock.calls).toEqual([
      [
        '/invitations/web/bulk',
        {
          roleId: 'r-1',
          rows: [
            { rowNumber: 2, name: 'Ravi', email: 'ravi@example.com', phone: '+919847012345' },
            { rowNumber: 4, name: 'Asha', email: 'asha@example.com' },
          ],
        },
      ],
    ]);
    expect(result.rows.map((row) => row.outcome)).toEqual(['SENT', 'ALREADY_INVITED']);
    expect(result.rows[0].invitationId).toBe('i-1');
    expect(result.rows[1].invitationId).toBeUndefined();
    expect(result.sentCount).toBe(1);
  });

  test('the confirm sends the file name for the import history', async () => {
    const post = spyOn(api, 'post').mockResolvedValue({ rows: [], sentCount: 0, skippedCount: 0, failedCount: 0 });

    await memberInvitationsService.inviteBulk({ rows: [{ rowNumber: 2, name: 'Ravi' }], fileName: 'site team.xlsx' });

    expect(post.mock.calls[0][1]).toEqual({ rows: [{ rowNumber: 2, name: 'Ravi' }], fileName: 'site team.xlsx' });
  });

  test('the import history asks for the page it is given and reads the envelope', async () => {
    const get = spyOn(api, 'get').mockResolvedValue({
      content: [
        {
          id: 'b-1',
          uploadedAt: '2026-12-30T09:15:00Z',
          uploadedByUserId: 7,
          uploadedByName: 'Asha',
          fileName: 'site team.xlsx',
          totalRows: 3,
          sentCount: 2,
          failedCount: 1,
          skippedCount: 0,
          status: 'PARTIAL',
        },
      ],
      page: 1,
      size: 5,
      totalElements: 6,
      totalPages: 2,
    });

    const page = await memberInvitationsService.listBulkImports({ page: 1, size: 5 });

    expect(get.mock.calls).toEqual([['/invitations/web/bulk/imports', { page: 1, size: 5 }]]);
    expect(page.content.map((entry) => entry.fileName)).toEqual(['site team.xlsx']);
    expect(page.content[0].status).toBe('PARTIAL');
    expect(page).toMatchObject({ number: 1, size: 5, totalElements: 6, totalPages: 2, hasMore: false });
  });

  test('an import entry that cannot be read is a 422', async () => {
    spyOn(api, 'get').mockResolvedValue({ content: [{ fileName: 'no id' }], totalPages: 1 });
    await expect(memberInvitationsService.listBulkImports()).rejects.toThrow(ApiError);
  });
});
