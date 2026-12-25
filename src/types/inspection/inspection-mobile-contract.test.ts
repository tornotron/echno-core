import { describe, expect, test } from 'bun:test';
import {
  CheckItemStatus,
  INSPECTION_CHANGED_TITLE,
  parseInspection,
  parseInspectionSummary,
  readInspectionChanged,
  recordCheckItemToJson,
  updateInspectionToJson,
  InspectionStatus,
  InspectionType,
} from './inspection';
import { parseNcr } from './ncr';

const UUID = '11111111-1111-1111-1111-111111111111';
const ITEM_UUID = '22222222-2222-2222-2222-222222222222';

describe('inspection version and names', () => {
  test('parses version, names and photo URLs, defaulting the URLs to empty', () => {
    const inspection = parseInspection({
      id: UUID,
      version: 3,
      projectName: 'Tower B',
      inspectorName: 'Site Engineer A',
      checkItems: [
        { id: ITEM_UUID, photos: ['k1', 'k2'], photoUrls: ['https://s/k1', null] },
        { id: UUID },
      ],
    });
    expect(inspection.version).toBe(3);
    expect(inspection.projectName).toBe('Tower B');
    expect(inspection.inspectorName).toBe('Site Engineer A');
    expect(inspection.checkItems[0].photoUrls).toEqual(['https://s/k1', null]);
    expect(inspection.checkItems[1].photoUrls).toEqual([]);
  });

  test('sends the version on an update only when set', () => {
    const base = {
      title: 'Slab',
      type: InspectionType.QUALITY,
      status: InspectionStatus.IN_PROGRESS,
      scheduledDate: '2026-12-25',
      inspectorId: 8,
    };
    expect(updateInspectionToJson({ ...base, version: 4 }).version).toBe(4);
    expect('version' in updateInspectionToJson(base)).toBe(false);
  });
});

describe('readInspectionChanged', () => {
  test('reads the 409 body', () => {
    const changed = readInspectionChanged({
      status: 409,
      body: {
        title: INSPECTION_CHANGED_TITLE,
        message: 'Reload it',
        inspectionId: UUID,
        sentVersion: 3,
        currentVersion: 5,
      },
    });
    expect(changed).toEqual({
      message: 'Reload it',
      inspectionId: UUID,
      inspectionNumber: undefined,
      sentVersion: 3,
      currentVersion: 5,
    });
  });

  test('ignores other errors', () => {
    expect(readInspectionChanged({ status: 409, body: { title: 'Other' } })).toBeUndefined();
    expect(readInspectionChanged({ status: 422, body: {} })).toBeUndefined();
    expect(readInspectionChanged(null)).toBeUndefined();
  });
});

test('recordCheckItemToJson sends only the fields set', () => {
  expect(recordCheckItemToJson({ status: CheckItemStatus.PASSED })).toEqual({ status: 'passed' });
  expect(recordCheckItemToJson({ remarks: '', version: 2 })).toEqual({ remarks: '', version: 2 });
});

test('parseInspectionSummary reads a list row with names', () => {
  const row = parseInspectionSummary({
    id: UUID,
    inspectionNumber: 'INSP-1',
    title: 'Slab',
    type: 'QUALITY',
    status: 'in-progress',
    projectId: 3,
    projectName: 'Tower B',
    inspectorId: 8,
    inspectorName: 'Site Engineer A',
    totalCheckPoints: 4,
  });
  expect(row.projectName).toBe('Tower B');
  expect(row.inspectorName).toBe('Site Engineer A');
  expect(row.totalCheckPoints).toBe(4);
  expect(row.passedCheckPoints).toBe(0);
  expect(row.status).toBe(InspectionStatus.IN_PROGRESS);
});

test('parseNcr reads the people names', () => {
  const ncr = parseNcr({
    id: UUID,
    inspectionId: UUID,
    siteEngineerId: 4,
    siteEngineerName: 'Site Engineer A',
    raisedByName: 'QA Lead A',
  });
  expect(ncr.siteEngineerName).toBe('Site Engineer A');
  expect(ncr.raisedByName).toBe('QA Lead A');
  expect(ncr.closedByName).toBeUndefined();
});
