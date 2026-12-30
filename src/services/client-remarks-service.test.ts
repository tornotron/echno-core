import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api, ApiError } from '../lib/api/api-client';
import { clientRemarksService } from './client-remarks-service';
import {
  ClientRemarkItemType,
  ClientRemarkStatus,
  readClientRemarkHold,
} from '../types/client-remarks';

const ID = '5f0c2b1e-8d3a-4c7b-9e1f-2a3b4c5d6e7f';

const remark = {
  id: ID,
  itemType: 'TASK',
  itemId: '42',
  itemLabel: 'Pour the slab',
  projectId: 12,
  body: 'The slab looks low on grid C.',
  status: 'OPEN',
  authorId: 31,
  authorName: 'Client',
  routedToId: 7,
  routedToName: 'Site engineer',
  routedToMe: true,
  resolutionNote: null,
  resolvedById: null,
  resolvedByName: null,
  resolvedAt: null,
  createdAt: '2026-12-30T10:00:00',
};

afterEach(() => {
  for (const m of ['get', 'post', 'put'] as const) {
    (api[m] as unknown as { mockRestore?: () => void }).mockRestore?.();
  }
});

describe('clientRemarksService', () => {
  test('leaves a remark with the backend field names, trimming what was typed', async () => {
    spyOn(api, 'post').mockResolvedValue(remark);
    const created = await clientRemarksService.create({
      itemType: ClientRemarkItemType.task,
      itemId: 42,
      body: '  The slab looks low on grid C.  ',
    });
    expect(api.post).toHaveBeenCalledWith('/client-remarks/web', {
      itemType: 'TASK',
      itemId: '42',
      body: 'The slab looks low on grid C.',
    });
    expect(created.status).toBe(ClientRemarkStatus.open);
    expect(created.routedToMe).toBe(true);
    expect(created.resolutionNote).toBeUndefined();
  });

  test('resolves with a note', async () => {
    spyOn(api, 'post').mockResolvedValue({ ...remark, status: 'RESOLVED', resolutionNote: 'Relevelled' });
    const resolved = await clientRemarksService.resolve(ID, { note: ' Relevelled ' });
    expect(api.post).toHaveBeenCalledWith(`/client-remarks/web/${ID}/resolve`, { note: 'Relevelled' });
    expect(resolved.status).toBe(ClientRemarkStatus.resolved);
  });

  test("lists an item's remarks from the page envelope", async () => {
    spyOn(api, 'get').mockResolvedValue({
      content: [remark],
      pageNo: 0,
      pageSize: 20,
      totalElements: 1,
      totalPages: 1,
      last: true,
    });
    const page = await clientRemarksService.listForItem(ClientRemarkItemType.inspection, 'abc', {
      status: ClientRemarkStatus.open,
    });
    expect(api.get).toHaveBeenCalledWith('/client-remarks/web/items/INSPECTION/abc', {
      pageNo: 0,
      pageSize: 20,
      status: 'OPEN',
    });
    expect(page.content).toHaveLength(1);
    expect(page.content[0].itemId).toBe('42');
  });

  test("narrows a project's remarks to the caller's only when asked", async () => {
    spyOn(api, 'get').mockResolvedValue({ content: [] });
    await clientRemarksService.listForProject(12, { routedToMe: true });
    expect(api.get).toHaveBeenCalledWith('/client-remarks/web/projects/12', {
      pageNo: 0,
      pageSize: 20,
      routedToMe: true,
    });
    await clientRemarksService.listForProject(12);
    expect(api.get).toHaveBeenLastCalledWith('/client-remarks/web/projects/12', { pageNo: 0, pageSize: 20 });
  });

  test('a remark without an id is a parse failure', async () => {
    spyOn(api, 'get').mockResolvedValue({ ...remark, id: undefined });
    await expect(clientRemarksService.getById(ID)).rejects.toBeInstanceOf(ApiError);
  });

  test('reads and writes the organization setting, on by default', async () => {
    spyOn(api, 'get').mockResolvedValue({ organizationId: 3 });
    expect(await clientRemarksService.getSetting(3)).toEqual({ organizationId: 3, blockChanges: true });
    expect(api.get).toHaveBeenCalledWith('/organization/web/3/client-remarks-setting');

    spyOn(api, 'put').mockResolvedValue({ organizationId: 3, blockChanges: false });
    const stored = await clientRemarksService.setSetting(3, { blockChanges: false });
    expect(api.put).toHaveBeenCalledWith('/organization/web/3/client-remarks-setting', {
      blockChanges: false,
    });
    expect(stored.blockChanges).toBe(false);
  });
});

describe('readClientRemarkHold', () => {
  test('reads the refusal the server sends while a remark is open', () => {
    const error = new ApiError('This task has an open client remark', 409, undefined, undefined, 'Client Remark Open', {
      code: 'CLIENT_REMARK_OPEN',
      message: 'This task has an open client remark from Client.',
      remarkId: ID,
      itemType: 'TASK',
      itemId: '42',
    });
    expect(readClientRemarkHold(error)).toEqual({
      message: 'This task has an open client remark from Client.',
      remarkId: ID,
      itemType: ClientRemarkItemType.task,
      itemId: '42',
    });
  });

  test('reads the refusal from its title when the body was dropped', () => {
    const error = new ApiError('This bill has an open client remark', 409, undefined, undefined, 'Client Remark Open');
    expect(readClientRemarkHold(error)).toEqual({
      message: 'This bill has an open client remark',
      remarkId: undefined,
      itemType: undefined,
      itemId: undefined,
    });
  });

  test('ignores every other error', () => {
    expect(readClientRemarkHold(new ApiError('Conflict', 409, undefined, undefined, 'Conflict', {}))).toBeNull();
    expect(readClientRemarkHold(new ApiError('Bad', 400, undefined, undefined, undefined, { code: 'CLIENT_REMARK_OPEN' })))
      .toBeNull();
    expect(readClientRemarkHold(new Error('x'))).toBeNull();
    expect(readClientRemarkHold(undefined)).toBeNull();
  });
});
