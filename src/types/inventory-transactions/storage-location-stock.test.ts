import { describe, expect, test } from 'bun:test';
import { parseStorageLocationStock } from './storage-location-stock';

describe('parseStorageLocationStock', () => {
  test('parses a valid payload and applies defaults', () => {
    const s = parseStorageLocationStock({
      storageLocationId: 2,
      storageLocationName: 'Main store',
      projectId: 3,
      totalStock: '10',
      totalStockValue: '0',
      materialStock: [
        { materialId: 1, materialName: 'Cement', unit: 'kg', stock: '5', stockValue: 0 },
      ],
    });
    expect(s.storageLocationId).toBe(2);
    expect(s.totalStock).toBe(10);
    expect(s.totalStockValue).toBe(0);
    expect(s.materialStock[0].stock).toBe(5);
    expect(s.materialStock[0].stockValue).toBe(0);
  });

  test('refuses stock with no value rather than reading it as 0', () => {
    expect(() =>
      parseStorageLocationStock({ storageLocationId: 2, projectId: 3, totalStock: 1 })
    ).toThrow();
  });

  test('throws when a numeric field has a non-numeric type', () => {
    expect(() =>
      parseStorageLocationStock({ storageLocationId: 'not-a-number', totalStockValue: 0 })
    ).toThrow();
  });
});
