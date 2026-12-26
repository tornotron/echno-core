import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api } from '../lib/api/api-client';
import { WbsDependencyType, WbsImportAction } from '../types/wbs/wbs';
import { wbsService } from './wbs-service';

afterEach(() => {
  for (const method of ['get', 'post', 'put', 'delete', 'postFormData'] as const) {
    (api[method] as unknown as { mockRestore?: () => void }).mockRestore?.();
  }
});

describe('wbsService paths', () => {
  test('the schedule is one read on the web twin', async () => {
    spyOn(api, 'get').mockResolvedValue({ activities: [], dependencies: [] });
    await wbsService.getSchedule(7);
    expect(api.get).toHaveBeenCalledWith('/project/7/wbs/web/schedule');
  });

  test('create sends only the fields given', async () => {
    spyOn(api, 'post').mockResolvedValue({ id: 1, wbsCode: '1', budgetedCost: 0, actualCost: 0 });
    await wbsService.createActivity(7, { wbsCode: '1', title: 'Footings', endDate: '2026-09-10', isMilestone: true });
    expect(api.post).toHaveBeenCalledWith('/project/7/wbs/web', {
      wbsCode: '1',
      title: 'Footings',
      endDate: '2026-09-10',
      isMilestone: true,
    });
  });

  test('update is a partial PUT on the element', async () => {
    spyOn(api, 'put').mockResolvedValue({ id: 5, budgetedCost: 0, actualCost: 0 });
    await wbsService.updateActivity(7, 5, { forecastEndDate: '2026-09-25' });
    expect(api.put).toHaveBeenCalledWith('/project/7/wbs/web/5', { forecastEndDate: '2026-09-25' });
  });

  test('links are added and removed under the project', async () => {
    spyOn(api, 'post').mockResolvedValue({ id: 3, predecessorId: 1, successorId: 2 });
    spyOn(api, 'delete').mockResolvedValue({ message: 'removed' });
    const link = await wbsService.addDependency(7, { predecessorId: 1, successorId: 2, type: WbsDependencyType.SS });
    expect(api.post).toHaveBeenCalledWith('/project/7/wbs/web/dependencies', {
      predecessorId: 1,
      successorId: 2,
      type: 'SS',
    });
    expect(link.id).toBe(3);
    await wbsService.removeDependency(7, 3);
    expect(api.delete).toHaveBeenCalledWith('/project/7/wbs/web/dependencies/3');
  });

  test('the schedule identifiers travel on create and update', async () => {
    spyOn(api, 'post').mockResolvedValue({ id: 1, wbsCode: '1.1.1', scheduleId: 'A010', budgetedCost: 0, actualCost: 0 });
    spyOn(api, 'put').mockResolvedValue({ id: 1, budgetedCost: 0, actualCost: 0 });
    const created = await wbsService.createActivity(7, {
      wbsCode: '1.1.1',
      title: 'Appoint designer',
      scheduleId: 'A010',
      workPackage: 'OC',
      doneBy: 'Owner',
    });
    expect(api.post).toHaveBeenCalledWith('/project/7/wbs/web', {
      wbsCode: '1.1.1',
      title: 'Appoint designer',
      scheduleId: 'A010',
      workPackage: 'OC',
      doneBy: 'Owner',
    });
    expect(created.scheduleId).toBe('A010');
    await wbsService.updateActivity(7, 1, { scheduleId: '' });
    expect(api.put).toHaveBeenCalledWith('/project/7/wbs/web/1', { scheduleId: '' });
  });

  test('preview and import post the sheet as the file part', async () => {
    const spy = spyOn(api, 'postFormData').mockResolvedValue({
      sheetName: 'WBS',
      rows: [{ rowNumber: 4, wbsCode: '1', action: 'CREATE', errors: [], warnings: [] }],
      fileErrors: [],
      createCount: 1,
      updateCount: 0,
      unchangedCount: 0,
      errorCount: 0,
      applied: false,
    });
    const sheet = new Blob(['x']);
    const preview = await wbsService.previewImport(7, sheet);
    expect(spy.mock.calls[0]![0]).toBe('/project/7/wbs/web/import/preview');
    expect((spy.mock.calls[0]![1] as FormData).get('file')).toBeInstanceOf(Blob);
    expect(preview.rows[0]!.action).toBe(WbsImportAction.CREATE);
    expect(preview.createCount).toBe(1);
    await wbsService.importSheet(7, sheet);
    expect(spy.mock.calls[1]![0]).toBe('/project/7/wbs/web/import');
  });
});
