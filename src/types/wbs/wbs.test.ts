import { describe, expect, test } from 'bun:test';
import {
  WbsDependencyType,
  WbsImportAction,
  WbsStatus,
  parseWbsActivity,
  parseWbsDependency,
  parseWbsImportPreview,
  parseWbsSchedule,
} from './wbs';

const activity = {
  id: 42,
  wbsCode: '1.2',
  title: 'RCC Column Casting - Block A',
  level: 1,
  sortOrder: 0,
  status: 'IN_PROGRESS',
  startDate: '2026-09-01',
  endDate: '2026-09-10',
  actualStartDate: '2026-09-02',
  forecastEndDate: '2026-09-25',
  progress: 40,
  weight: 1.5,
  budgetedCost: '850000.00',
  actualCost: 612340.5,
  isLeaf: true,
  isMilestone: false,
  parentId: 12,
  projectId: 7,
  responsibleEmployeeId: 14,
  responsibleEmployeeName: 'Ravi Kumar',
  responsibleSubContractId: 3,
  responsibleSubContractorName: 'Sree Builders',
  delayDays: 15,
  children: null,
};

describe('parseWbsActivity', () => {
  test('reads the schedule fields the backend publishes', () => {
    const row = parseWbsActivity(activity);
    expect(row.status).toBe(WbsStatus.IN_PROGRESS);
    expect(row.endDate).toBe('2026-09-10');
    expect(row.forecastEndDate).toBe('2026-09-25');
    expect(row.delayDays).toBe(15);
    expect(row.budgetedCost).toBe(850000);
    expect(row.responsibleSubContractorName).toBe('Sree Builders');
    expect(row).not.toHaveProperty('children');
  });

  test('defaults what an older backend leaves out', () => {
    const row = parseWbsActivity({ id: '9', status: 'SOMETHING_NEW', budgetedCost: 0, actualCost: 0 });
    expect(row.id).toBe(9);
    expect(row.status).toBe(WbsStatus.NOT_STARTED);
    expect(row.isMilestone).toBe(false);
    expect(row.isLeaf).toBe(true);
    expect(row.delayDays).toBeUndefined();
  });

  test('refuses an activity with no cost rather than reading it as 0', () => {
    expect(() => parseWbsActivity({ ...activity, budgetedCost: undefined })).toThrow();
    expect(() => parseWbsActivity({ ...activity, actualCost: null })).toThrow();
  });

  test('an on-time activity keeps a delay of zero, not absent', () => {
    expect(parseWbsActivity({ ...activity, delayDays: 0 }).delayDays).toBe(0);
  });
});

describe('parseWbsDependency and parseWbsSchedule', () => {
  test('an unknown link type reads as finish-to-start', () => {
    const link = parseWbsDependency({ id: 1, predecessorId: 41, successorId: 42, type: 'XX' });
    expect(link.type).toBe(WbsDependencyType.FS);
    expect(link.lagDays).toBe(0);
  });

  test('the schedule carries activities and links', () => {
    const schedule = parseWbsSchedule({
      activities: [activity],
      dependencies: [{ id: 1, predecessorId: 41, predecessorWbsCode: '1.1', successorId: 42, successorWbsCode: '1.2', type: 'SS', lagDays: 2 }],
    });
    expect(schedule.activities).toHaveLength(1);
    expect(schedule.dependencies[0]).toEqual({
      id: 1,
      predecessorId: 41,
      predecessorWbsCode: '1.1',
      successorId: 42,
      successorWbsCode: '1.2',
      type: WbsDependencyType.SS,
      lagDays: 2,
    });
  });

  test('an empty schedule is empty, not an error', () => {
    expect(parseWbsSchedule({})).toEqual({ activities: [], dependencies: [] });
  });
});

describe('parseWbsImportPreview', () => {
  test('reads rows with their action, errors and warnings', () => {
    const preview = parseWbsImportPreview({
      sheetName: 'WBS',
      rows: [
        {
          rowNumber: 7,
          wbsCode: '1.1.1',
          level: 3,
          title: 'Appoint designer',
          doneBy: 'Owner',
          scheduleId: 'A010',
          budgetedCost: '120000.00',
          parentWbsCode: '1.1',
          action: 'UPDATE',
          errors: ['Schedule ID A010 is also on row 4.'],
          warnings: null,
        },
      ],
      fileErrors: null,
      createCount: 0,
      updateCount: 1,
      unchangedCount: 0,
      errorCount: 1,
      applied: false,
    });
    const row = preview.rows[0]!;
    expect(row.action).toBe(WbsImportAction.UPDATE);
    expect(row.budgetedCost).toBe(120000);
    expect(row.errors).toHaveLength(1);
    expect(row.warnings).toEqual([]);
    expect(preview.fileErrors).toEqual([]);
    expect(preview.errorCount).toBe(1);
  });

  test('a file the backend could not read has no rows and one file error', () => {
    const preview = parseWbsImportPreview({ rows: [], fileErrors: ['Not an .xlsx'], errorCount: 1 });
    expect(preview.rows).toEqual([]);
    expect(preview.applied).toBe(false);
    expect(preview.fileErrors).toHaveLength(1);
  });
});

describe('schedule identifiers', () => {
  test('an activity carries its Schedule ID, work package and done-by', () => {
    const a = parseWbsActivity({ ...activity, id: 1, scheduleId: 'A010', workPackage: 'OC', doneBy: 'Designer, SE' });
    expect(a.scheduleId).toBe('A010');
    expect(a.workPackage).toBe('OC');
    expect(a.doneBy).toBe('Designer, SE');
    expect(parseWbsActivity({ ...activity, id: 2, scheduleId: null }).scheduleId).toBeUndefined();
  });
});
