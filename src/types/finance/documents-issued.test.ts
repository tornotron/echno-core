import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api, ApiError } from '../../lib/api/api-client';
import { financeReportsService } from '../../services/finance-reports-service';
import { DocumentsIssuedSeries, parseDocumentsIssuedReport } from './documents-issued';

afterEach(() => {
  (api.get as unknown as { mockRestore?: () => void }).mockRestore?.();
});

const ROW = {
  series: 'INVOICE',
  seriesLabel: 'Customer invoices',
  numberShape: 'SCH/NNNN/YYYY',
  firstNumber: 'SCH/0001/2027',
  lastNumber: 'SCH/0004/2027',
  totalIssued: 4,
  cancelledCount: 1,
  draftCount: 0,
  netIssued: 3,
  excludedLinkedCount: 1,
};

describe('documents-issued summary', () => {
  test('asks for the range on the reports path and parses the rows', async () => {
    spyOn(api, 'get').mockResolvedValue({ fromDate: '2027-01-01', toDate: '2027-01-31', rows: [ROW] });
    const report = await financeReportsService.documentsIssued('2027-01-01', '2027-01-31');
    expect(api.get).toHaveBeenCalledWith('/finance/reports/web/documents-issued', {
      fromDate: '2027-01-01',
      toDate: '2027-01-31',
    });
    expect(report.rows).toHaveLength(1);
    expect(report.rows[0].series).toBe(DocumentsIssuedSeries.INVOICE);
    expect(report.rows[0].netIssued).toBe(3);
    expect(report.rows[0].excludedLinkedCount).toBe(1);
  });

  test('an empty range parses to no rows', () => {
    expect(parseDocumentsIssuedReport({ fromDate: '2027-01-01', toDate: '2027-01-31', rows: [] }).rows)
      .toEqual([]);
  });

  test('a row without its counts is refused, not filed as zeros', async () => {
    const { cancelledCount: _dropped, ...withoutCancelled } = ROW;
    spyOn(api, 'get').mockResolvedValue({ rows: [withoutCancelled] });
    await expect(financeReportsService.documentsIssued('2027-01-01', '2027-01-31'))
      .rejects.toBeInstanceOf(ApiError);
  });

  test('a blank, null or missing count is refused, not read as zero', () => {
    for (const bad of ['', null, false, undefined]) {
      expect(() => parseDocumentsIssuedReport({ rows: [{ ...ROW, draftCount: bad }] })).toThrow();
      expect(() =>
        parseDocumentsIssuedReport({ rows: [{ ...ROW, excludedLinkedCount: bad }] })
      ).toThrow();
    }
  });

  test('an unknown series is refused', () => {
    expect(() => parseDocumentsIssuedReport({ rows: [{ ...ROW, series: 'CREDIT_NOTE' }] })).toThrow();
  });
});
