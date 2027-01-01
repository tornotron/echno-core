/**
 * The figures of indents, purchase orders, labour and vendors are cached as an
 * object under each domain's `figures` key. The list updaters in the mutation
 * hooks must leave that entry alone: treating it as a list made the mutation
 * fail after the server had saved the change. The other write paths that move
 * a figure refetch it.
 */
import { describe, expect, spyOn, test } from 'bun:test';
import { invalidated, mutate, newClient, seed, stub, useHookHarness } from '../../test/hook-harness';
import { indentItemsService } from '../services/indent-items-service';
import { indentsService } from '../services/indents-service';
import { labourService } from '../services/labour-service';
import { purchaseOrderItemsService } from '../services/purchase-order-items-service';
import { purchaseOrdersService } from '../services/purchase-orders-service';
import { vendorService } from '../services/vendor-service';
import { useMarkIndentItemConverted } from './indent-items/use-indent-item-mutations';
import { indentsKeys } from './indents/keys';
import { useDeleteIndent, useUpdateIndent } from './indents/use-indents-mutations';
import { labourKeys } from './labour/keys';
import { useDeleteLabour } from './labour/use-labour-mutations';
import { useCreatePOItem } from './purchase-order-items/use-purchase-order-item-mutations';
import { poKeys } from './purchase-orders/purchase-order-keys';
import { useUpdatePOStatus, useUpdatePurchaseOrder } from './purchase-orders/use-purchase-orders-mutations';
import { vendorKeys } from './vendor/keys';
import { useDeleteVendor, useUpdateVendor } from './vendor/use-vendor-mutations';

useHookHarness();

const figures = { total: 2, byStatus: { PENDING: 2 }, open: 2, overdue: 0 };

describe('a cached figures object is not a list', () => {
  test('updating an indent succeeds and refetches the figures', async () => {
    const client = newClient();
    client.setQueryData(indentsKeys.stats({}), figures);
    client.setQueryData(indentsKeys.lists(), [{ id: 1, status: 'PENDING' }]);
    stub(indentsService, 'update', { id: 1, status: 'ORDERED' });

    await mutate(useUpdateIndent, { id: 1, dto: {} }, client);

    expect(client.getQueryData(indentsKeys.lists())).toEqual([{ id: 1, status: 'ORDERED' }]);
    expect(client.getQueryData(indentsKeys.stats({}))).toEqual(figures);
    expect(invalidated(client, { figures: indentsKeys.stats({}) })).toEqual(['figures']);
  });

  test('deleting an indent succeeds', async () => {
    const client = newClient();
    client.setQueryData(indentsKeys.stats({}), figures);
    client.setQueryData(indentsKeys.lists(), [{ id: 1 }, { id: 2 }]);
    stub(indentsService, 'delete', undefined);

    await mutate(useDeleteIndent, 1, client);

    expect(client.getQueryData(indentsKeys.lists())).toEqual([{ id: 2 }]);
    expect(client.getQueryData(indentsKeys.stats({}))).toEqual(figures);
  });

  test('updating a purchase order and its status succeed', async () => {
    const client = newClient();
    client.setQueryData(poKeys.stats({}), figures);
    client.setQueryData(poKeys.lists(), [{ id: 5, status: 'DRAFT' }]);
    stub(purchaseOrdersService, 'update', { id: 5, status: 'DRAFT', remarks: 'x' });
    stub(purchaseOrdersService, 'updateStatus', { id: 5, status: 'APPROVED' });

    await mutate(useUpdatePurchaseOrder, { id: 5 }, client);
    await mutate(useUpdatePOStatus, { id: 5, status: 'APPROVED' }, client);

    expect(client.getQueryData(poKeys.lists())).toEqual([{ id: 5, status: 'APPROVED' }]);
    expect(client.getQueryData(poKeys.stats({}))).toEqual(figures);
  });

  test('updating and deleting a vendor succeed', async () => {
    const client = newClient();
    client.setQueryData(vendorKeys.stats(), figures);
    client.setQueryData(vendorKeys.lists(), [{ id: 3, name: 'A' }, { id: 4, name: 'B' }]);
    stub(vendorService, 'update', { id: 3, name: 'C' });
    stub(vendorService, 'delete', undefined);

    await mutate(useUpdateVendor, { id: 3, data: {} }, client);
    await mutate(useDeleteVendor, 4, client);

    expect(client.getQueryData(vendorKeys.lists())).toEqual([{ id: 3, name: 'C' }]);
    expect(client.getQueryData(vendorKeys.stats())).toEqual(figures);
  });

  test('deleting a labour record reaches the server', async () => {
    const client = newClient();
    client.setQueryData(labourKeys.stats({}), figures);
    client.setQueryData(labourKeys.lists(), [{ id: 7 }, { id: 8 }]);
    const call = stub(labourService, 'delete', undefined);

    await mutate(useDeleteLabour, 7, client);

    expect(call).toHaveBeenCalledWith(7);
    expect(client.getQueryData(labourKeys.lists())).toEqual([{ id: 8 }]);
    expect(invalidated(client, { figures: labourKeys.stats({}) })).toEqual(['figures']);
  });
});

describe('other writes that move a figure refetch it', () => {
  test('a purchase order line refetches the order and vendor figures', async () => {
    const client = newClient();
    const keys = { orders: poKeys.stats({}), vendors: vendorKeys.stats() };
    seed(client, keys);
    stub(purchaseOrderItemsService, 'create', { id: 11 });

    await mutate(() => useCreatePOItem(5), { purchaseOrderId: 5 }, client);

    expect(invalidated(client, keys)).toEqual(['orders', 'vendors']);
  });

  test('converting an indent line refetches the indent figures', async () => {
    const client = newClient();
    const keys = { indents: indentsKeys.stats({}) };
    seed(client, keys);
    stub(indentItemsService, 'markConverted', { id: 12 });

    await mutate(() => useMarkIndentItemConverted(1), { id: 12, purchaseOrderNumber: 'PO-1' }, client);

    expect(invalidated(client, keys)).toEqual(['indents']);
  });
});

describe('a status change whose read-back fails', () => {
  test('still refetches the order and vendor figures', async () => {
    const client = newClient();
    const keys = { orders: poKeys.stats({}), vendors: vendorKeys.stats() };
    seed(client, keys);
    spyOn(purchaseOrdersService, 'updateStatus').mockImplementation(async () => {
      throw new Error('read-back failed');
    });

    await expect(mutate(useUpdatePOStatus, { id: 5, status: 'APPROVED' }, client)).rejects.toThrow();

    expect(invalidated(client, keys)).toEqual(['orders', 'vendors']);
  });
});
