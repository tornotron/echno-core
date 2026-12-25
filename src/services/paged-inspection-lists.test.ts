/**
 * The paged inspection and NCR readers keep the page totals the plain
 * `getAll`/`getSummaries` readers throw away, which is what a server-paged
 * list needs to draw its pager and its counts.
 */
import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import { api } from '../lib/api/api-client';
import { inspectionService } from './inspection-service';
import { ncrService } from './ncr-service';

const UUID = '33333333-3333-3333-3333-333333333333';

afterEach(() => {
  (api.get as unknown as { mockRestore?: () => void }).mockRestore?.();
});

describe('inspectionService.getSummaryPage', () => {
  test('sends the filters and the page, and keeps the totals', async () => {
    const get = spyOn(api, 'get').mockResolvedValue({
      content: [
        { id: UUID, inspectionNumber: 'INSP-1', title: 'Slab', type: 'quality', status: 'scheduled' },
      ],
      totalElements: 41,
      totalPages: 3,
      number: 2,
      size: 20,
    });
    const page = await inspectionService.getSummaryPage({
      category: 'qa-qc',
      search: 'slab',
      inspectorId: 7,
      page: 2,
      size: 20,
    });
    expect(get).toHaveBeenCalledWith(
      '/inspections/web/summary',
      expect.objectContaining({ category: 'qa-qc', search: 'slab', inspectorId: 7, page: 2, size: 20 })
    );
    expect(page.content).toHaveLength(1);
    expect(page.totalElements).toBe(41);
    expect(page.totalPages).toBe(3);
    expect(page.number).toBe(2);
  });

  test('reads the page index from `page` when the envelope names it so', async () => {
    spyOn(api, 'get').mockResolvedValue({
      content: [],
      totalElements: 0,
      totalPages: 0,
      page: 4,
      size: 10,
    });
    expect((await inspectionService.getSummaryPage()).number).toBe(4);
  });
});

describe('inspectionService.getPage', () => {
  test('reads the full rows from the list endpoint with the totals', async () => {
    const get = spyOn(api, 'get').mockResolvedValue({
      content: [
        { id: UUID, inspectionNumber: 'INSP-2', title: 'Rebar', type: 'quality', status: 'scheduled' },
      ],
      totalElements: 12,
      totalPages: 2,
      number: 1,
      size: 10,
    });
    const page = await inspectionService.getPage({ status: 'scheduled', size: 10 });
    expect(get).toHaveBeenCalledWith(
      '/inspections/web',
      expect.objectContaining({ status: 'scheduled', size: 10 })
    );
    expect(page.content[0].title).toBe('Rebar');
    expect(page.totalElements).toBe(12);
    expect(page.number).toBe(1);
  });
});

describe('ncrService.getPage', () => {
  test('keeps the totals and accepts either page field', async () => {
    const get = spyOn(api, 'get').mockResolvedValue({
      content: [{ id: UUID, inspectionId: UUID, status: 'open' }],
      totalElements: 25,
      totalPages: 3,
      page: 1,
      size: 10,
    });
    const page = await ncrService.getPage({ search: 'crack', size: 10 });
    expect(get).toHaveBeenCalledWith(
      '/ncrs/web',
      expect.objectContaining({ search: 'crack', size: 10 })
    );
    expect(page.totalElements).toBe(25);
    expect(page.totalPages).toBe(3);
    expect(page.number).toBe(1);
  });
});
