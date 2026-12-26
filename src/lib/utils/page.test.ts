import { describe, expect, test } from 'bun:test';
import { parsePage, readPageMeta } from './page';

const ids = (rows: unknown[]) => rows.map((row) => (row as { id: number }).id);

describe('readPageMeta', () => {
  test('reads the shared envelope', () => {
    expect(
      readPageMeta({ content: [], page: 2, size: 10, totalElements: 37, totalPages: 4 }, 10)
    ).toEqual({ number: 2, size: 10, totalElements: 37, totalPages: 4, hasMore: true });
  });

  test('reads the index from number when an older backend sends no page', () => {
    expect(
      readPageMeta({ number: 3, size: 10, totalElements: 37, totalPages: 4, last: true }, 7)
    ).toEqual({ number: 3, size: 10, totalElements: 37, totalPages: 4, hasMore: false });
  });

  test('prefers page over number when both are sent', () => {
    expect(readPageMeta({ page: 1, number: 9, totalPages: 3 }, 5).number).toBe(1);
  });

  test('takes hasMore from totalPages, not from the deprecated last flag', () => {
    expect(readPageMeta({ page: 0, totalPages: 2, last: true }, 5).hasMore).toBe(true);
    expect(readPageMeta({ page: 1, totalPages: 2, last: false }, 5).hasMore).toBe(false);
  });

  test('falls back to last only when totalPages is missing', () => {
    expect(readPageMeta({ number: 0, last: false }, 5).hasMore).toBe(true);
    expect(readPageMeta({ number: 0, last: true }, 5).hasMore).toBe(false);
    expect(readPageMeta({ number: 0 }, 5).hasMore).toBe(false);
  });

  test('a page past the end has nothing after it', () => {
    expect(readPageMeta({ page: 9, totalPages: 4 }, 0).hasMore).toBe(false);
  });

  test('reads an envelope without totals as one complete page', () => {
    expect(readPageMeta({ content: [] }, 3, { page: 0, size: 20 })).toEqual({
      number: 0,
      size: 20,
      totalElements: 3,
      totalPages: 1,
      hasMore: false,
    });
    expect(readPageMeta({}, 0).totalPages).toBe(0);
  });

  test('uses the requested page and size when the envelope leaves them out', () => {
    const meta = readPageMeta({ totalElements: 50, totalPages: 5 }, 10, { page: 2, size: 10 });
    expect(meta.number).toBe(2);
    expect(meta.size).toBe(10);
    expect(meta.hasMore).toBe(true);
  });

  test('ignores fields that are not finite numbers', () => {
    const meta = readPageMeta(
      { page: '2', number: Number.NaN, size: null, totalElements: '9', totalPages: {} },
      4
    );
    expect(meta).toEqual({ number: 0, size: 4, totalElements: 4, totalPages: 1, hasMore: false });
  });

  test('reads anything that is not an object as an envelope with no fields', () => {
    expect(readPageMeta(null, 0)).toEqual({
      number: 0,
      size: 0,
      totalElements: 0,
      totalPages: 0,
      hasMore: false,
    });
    expect(readPageMeta([1, 2], 2).totalElements).toBe(2);
  });
});

describe('parsePage', () => {
  test('parses the rows and the paging fields of an envelope', () => {
    expect(
      parsePage(
        { content: [{ id: 1 }, { id: 2 }], page: 0, size: 2, totalElements: 5, totalPages: 3 },
        ids
      )
    ).toEqual({ content: [1, 2], number: 0, size: 2, totalElements: 5, totalPages: 3, hasMore: true });
  });

  test('reads a bare array as the only page', () => {
    expect(parsePage([{ id: 4 }], ids, { size: 20 })).toEqual({
      content: [4],
      number: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      hasMore: false,
    });
  });

  test('reads a body without content as an empty page', () => {
    expect(parsePage({ unexpected: true }, ids).content).toEqual([]);
    expect(parsePage(undefined, ids).totalPages).toBe(0);
  });

  test('lets the row parser reject the page', () => {
    expect(() =>
      parsePage({ content: [{}] }, () => {
        throw new Error('bad row');
      })
    ).toThrow('bad row');
  });
});
