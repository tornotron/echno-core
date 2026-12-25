import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api } from '../lib/api/api-client';
import { parseAttachment } from '../types/attachment/attachment';
import { attachmentService } from './attachment-service';

// A client or owner reads only the files shared with them (echno-backend
// #1144). Staff share a file through PATCH /attachment/web/attachment-id/{id}/sharing.

afterEach(() => {
  (api.patch as unknown as { mockRestore?: () => void }).mockRestore?.();
});

describe('sharing a file with the client', () => {
  test('sends the flag and reads the saved file back', async () => {
    spyOn(api, 'patch').mockResolvedValue({
      id: 88,
      fileName: 'drawings.pdf',
      contentType: 'application/pdf',
      sharedWithClient: true,
    });

    const file = await attachmentService.setSharedWithClient(88, true);

    expect(api.patch).toHaveBeenCalledWith(
      '/attachment/web/attachment-id/88/sharing',
      { sharedWithClient: true }
    );
    expect(file.sharedWithClient).toBe(true);
  });

  test('a file the backend sends without the flag reads as unshared', () => {
    expect(parseAttachment({ id: 1, fileName: 'a.pdf' }).sharedWithClient).toBe(
      false
    );
    expect(
      parseAttachment({ id: 1, fileName: 'a.pdf', sharedWithClient: false })
        .sharedWithClient
    ).toBe(false);
  });
});
