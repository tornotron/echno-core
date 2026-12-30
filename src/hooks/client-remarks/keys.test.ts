import { describe, expect, test } from 'bun:test';

import { clientRemarkKeys } from './keys';
import { ClientRemarkItemType, ClientRemarkStatus } from '../../types/client-remarks';

describe('clientRemarkKeys', () => {
  test('every list and detail key sits under the namespace root', () => {
    for (const key of [
      clientRemarkKeys.item(ClientRemarkItemType.task, 4),
      clientRemarkKeys.project(9, { routedToMe: true }),
      clientRemarkKeys.detail('x'),
    ]) {
      expect(key.slice(0, 1)).toEqual([...clientRemarkKeys.all]);
    }
  });

  test('an item id reads the same as a number or a string', () => {
    expect(clientRemarkKeys.item(ClientRemarkItemType.task, 4)).toEqual(
      clientRemarkKeys.item(ClientRemarkItemType.task, '4')
    );
  });

  test('filters are part of the key, so a filtered page is never served to the whole list', () => {
    expect(clientRemarkKeys.item(ClientRemarkItemType.bill, 'b', { status: ClientRemarkStatus.open })).not.toEqual(
      clientRemarkKeys.item(ClientRemarkItemType.bill, 'b')
    );
    expect(clientRemarkKeys.project(9, { routedToMe: true })).not.toEqual(clientRemarkKeys.project(9));
  });
});
