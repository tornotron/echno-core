/**
 * @module types/finance/documents-issued
 *
 * The GST documents-issued summary (GSTR-1 Table 13), backend
 * `DocumentsIssuedReport`: for each outward invoice series and number shape,
 * the first and last number dated in a range, how many there are, and how
 * many are cancelled.
 *
 * Rows come one per series and number shape: the current GST shape per
 * organization prefix (`SCH/NNNN/YYYY`), and the earlier `INV-2026-000012` /
 * `CINV-2026-000004` numbers per year label, so first and last never span two
 * shapes.
 */

import { z } from 'zod';
import { nullableString } from '../../lib/validation/backend-schema';

/** The document series a {@link DocumentsIssuedRow} belongs to. */
export enum DocumentsIssuedSeries {
  /** Customer (AR) invoices, `SCH/0123/2027`. */
  INVOICE = 'INVOICE',
  /** Outward construction invoices, sales and service, `SCH/C0123/2027`. */
  CONSTRUCTION_INVOICE = 'CONSTRUCTION_INVOICE',
}

/** One series in one number shape. */
export interface DocumentsIssuedRow {
  /** The document series. */
  series: DocumentsIssuedSeries;
  /** The series as a person reads it, for example `Customer invoices`. */
  seriesLabel: string;
  /** The shape every number on the row shares, for example `SCH/NNNN/YYYY`. */
  numberShape: string;
  /** The lowest number on the row, by sequence; empty when every document was excluded. */
  firstNumber: string;
  /** The highest number on the row, by sequence; empty when every document was excluded. */
  lastNumber: string;
  /** Documents on the row dated in the range, cancelled and draft ones included. */
  totalIssued: number;
  /** Of those, the cancelled ones. */
  cancelledCount: number;
  /** Of those, the ones not yet issued (draft, or awaiting approval). */
  draftCount: number;
  /** Total less cancelled. */
  netIssued: number;
  /**
   * Customer invoices of this shape and range raised automatically when a
   * sales or service construction invoice was approved. They are that
   * construction invoice's receivable record, not a tax invoice of their own,
   * so they are left out of every count above. Always 0 on a construction
   * invoice row.
   */
  excludedLinkedCount: number;
}

/** The documents-issued summary for a date range. */
export interface DocumentsIssuedReport {
  /** Range start (`YYYY-MM-DD`), inclusive, on the document date. */
  fromDate?: string;
  /** Range end (`YYYY-MM-DD`), inclusive, on the document date. */
  toDate?: string;
  /** One row per series and number shape; empty when nothing was numbered. */
  rows: DocumentsIssuedRow[];
}

// Strict numbers: a coerced blank, null or boolean would read as 0.
const count = z.number().int().nonnegative();

const DocumentsIssuedRowSchema = z.object({
  series: z.enum(DocumentsIssuedSeries),
  seriesLabel: nullableString,
  numberShape: nullableString,
  firstNumber: nullableString,
  lastNumber: nullableString,
  totalIssued: count,
  cancelledCount: count,
  draftCount: count,
  netIssued: count,
  excludedLinkedCount: count,
});

const DocumentsIssuedReportSchema = z.object({
  fromDate: nullableString,
  toDate: nullableString,
  rows: z.array(z.unknown()).nullish(),
});

/**
 * Parses one raw row. The counts are required numbers: a row without them,
 * or with a blank or null in their place, could not be filed, so it is a
 * parse failure rather than a row of zeros.
 *
 * @throws {ZodError} When the series is unknown or a required count is missing.
 */
export function parseDocumentsIssuedRow(json: unknown): DocumentsIssuedRow {
  const raw = DocumentsIssuedRowSchema.parse(json);
  return {
    series: raw.series,
    seriesLabel: raw.seriesLabel ?? '',
    numberShape: raw.numberShape ?? '',
    firstNumber: raw.firstNumber ?? '',
    lastNumber: raw.lastNumber ?? '',
    totalIssued: raw.totalIssued,
    cancelledCount: raw.cancelledCount,
    draftCount: raw.draftCount,
    netIssued: raw.netIssued,
    excludedLinkedCount: raw.excludedLinkedCount,
  };
}

/** Parses a raw `DocumentsIssuedReport` body. */
export function parseDocumentsIssuedReport(json: unknown): DocumentsIssuedReport {
  const raw = DocumentsIssuedReportSchema.parse(json);
  return {
    fromDate: raw.fromDate ?? undefined,
    toDate: raw.toDate ?? undefined,
    rows: Array.isArray(raw.rows) ? raw.rows.map((r) => parseDocumentsIssuedRow(r)) : [],
  };
}
