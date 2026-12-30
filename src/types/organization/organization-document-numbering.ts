/**
 * @module organization-document-numbering
 *
 * An organization's document numbering: the prefix every new document number
 * opens with and whether numbers carry the document date's month (backend
 * `DocumentNumberingDto`, `GET/PUT /organization/web/{id}/document-numbering`,
 * org admin only).
 *
 * Also the number shapes themselves, written by the same rules as the
 * backend's `DocumentNumberFormat`, so a settings screen can preview what a
 * change would print before it is saved:
 *
 * - standard: `<prefix>-<code>-<sequence>/<year>`, or with the month
 *   `<prefix>-<code>-<sequence>/<MM>/<year>` (`SCH-PO-0042/2027`,
 *   `SCH-PO-0042/03/2027`);
 * - GST invoices: `<prefix>/<series><sequence>/<year>` (`SCH/0123/2027`,
 *   `SCH/C0123/2027`), never with the month, at most 16 characters; past that
 *   the year is written with two digits.
 */

import { z } from 'zod';

/** Fewest characters a prefix may have. */
export const DOCUMENT_NUMBER_PREFIX_MIN_LENGTH = 2;

/** Most characters a prefix may have. */
export const DOCUMENT_NUMBER_PREFIX_MAX_LENGTH = 5;

/** What a stored prefix must match: 2 to 5 uppercase letters or digits. */
export const DOCUMENT_NUMBER_PREFIX_PATTERN = /^[A-Z0-9]{2,5}$/;

/** The longest invoice number GST accepts. */
export const GST_INVOICE_NUMBER_MAX_LENGTH = 16;

/** The organization's document numbering as stored. */
export interface DocumentNumbering {
  /** The organization the settings belong to. */
  organizationId: number;
  /** Prefix every new document number opens with, for example `SCH`. */
  prefix: string;
  /** True when the document date's month goes between the sequence and the year. */
  includeMonth: boolean;
  /** A purchase order number under these settings, dated today. */
  exampleNumber: string;
  /** A GST invoice number under these settings, dated today. */
  exampleInvoiceNumber: string;
}

/** Body of `PUT /organization/web/{id}/document-numbering`. Both fields are required. */
export interface DocumentNumberingUpdateRequest {
  /** Prefix for new document numbers, 2 to 5 uppercase letters or digits. */
  prefix: string;
  /** True to put the document date's month between the sequence and the year. */
  includeMonth: boolean;
}

const documentNumberingSchema = z.object({
  organizationId: z.number().int(),
  prefix: z.string(),
  includeMonth: z.boolean().default(false),
  exampleNumber: z.string().nullish(),
  exampleInvoiceNumber: z.string().nullish(),
});

/**
 * Parses a raw `DocumentNumberingDto` body.
 *
 * @throws {ZodError} When `organizationId` or `prefix` is missing.
 */
export function parseDocumentNumbering(data: unknown): DocumentNumbering {
  const raw = documentNumberingSchema.parse(data);
  return {
    organizationId: raw.organizationId,
    prefix: raw.prefix,
    includeMonth: raw.includeMonth,
    exampleNumber: raw.exampleNumber ?? '',
    exampleInvoiceNumber: raw.exampleInvoiceNumber ?? '',
  };
}

/** Serializes a {@link DocumentNumberingUpdateRequest} to the backend field names. */
export function documentNumberingUpdateToJson(
  dto: DocumentNumberingUpdateRequest
): Record<string, unknown> {
  return { prefix: dto.prefix, includeMonth: dto.includeMonth };
}

/**
 * Why a prefix would be refused, in the backend's words, or `null` when it
 * would be stored. Checks the length before the characters, so a prefix that
 * is both too long and lowercase is told about its length first.
 */
export function documentNumberPrefixError(prefix: string): string | null {
  if (prefix.length < DOCUMENT_NUMBER_PREFIX_MIN_LENGTH) {
    return `A prefix needs at least ${DOCUMENT_NUMBER_PREFIX_MIN_LENGTH} characters.`;
  }
  if (prefix.length > DOCUMENT_NUMBER_PREFIX_MAX_LENGTH) {
    return `A prefix can have at most ${DOCUMENT_NUMBER_PREFIX_MAX_LENGTH} characters.`;
  }
  if (!DOCUMENT_NUMBER_PREFIX_PATTERN.test(prefix)) {
    return 'A prefix can use only uppercase letters A to Z and digits 0 to 9.';
  }
  return null;
}

/**
 * A document family as it appears in a number: its code in the standard
 * shape, or its series code in the GST shape (empty for plain invoices).
 */
export type DocumentNumberFamily =
  | { kind: 'standard'; code: string }
  | { kind: 'gst'; series: string };

/** The families a settings preview shows, keyed for display. */
export const DOCUMENT_NUMBER_PREVIEW_FAMILIES = {
  purchaseOrder: { kind: 'standard', code: 'PO' },
  invoice: { kind: 'gst', series: '' },
  constructionInvoice: { kind: 'gst', series: 'C' },
} as const satisfies Record<string, DocumentNumberFamily>;

/**
 * Writes a document number the way the backend's `DocumentNumberFormat` does.
 *
 * @param family - The family, from {@link DOCUMENT_NUMBER_PREVIEW_FAMILIES} or another code.
 * @param scheme - The prefix and the month flag.
 * @param sequence - The sequence, from 1; padded to four digits and never truncated.
 * @param date - The document date; its year (and month, when included) label the number.
 * @returns The number, or `null` for a GST number that cannot fit in 16 characters.
 */
export function formatDocumentNumber(
  family: DocumentNumberFamily,
  scheme: { prefix: string; includeMonth: boolean },
  sequence: number,
  date: Date
): string | null {
  const padded = String(Math.max(1, Math.trunc(sequence))).padStart(4, '0');
  const year = date.getFullYear();
  if (family.kind === 'gst') {
    const head = `${scheme.prefix}/${family.series}${padded}/`;
    const fullYear = `${head}${year}`;
    if (fullYear.length <= GST_INVOICE_NUMBER_MAX_LENGTH) {
      return fullYear;
    }
    const shortYear = `${head}${String(year % 100).padStart(2, '0')}`;
    return shortYear.length <= GST_INVOICE_NUMBER_MAX_LENGTH ? shortYear : null;
  }
  const month = scheme.includeMonth
    ? `${String(date.getMonth() + 1).padStart(2, '0')}/`
    : '';
  return `${scheme.prefix}-${family.code}-${padded}/${month}${year}`;
}
