import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api, ApiError } from '../lib/api/api-client';
import { organizationService } from './organization-service';
import {
  DOCUMENT_NUMBER_PREVIEW_FAMILIES,
  documentNumberPrefixError,
  formatDocumentNumber,
} from '../types/organization/organization-document-numbering';

afterEach(() => {
  for (const m of ['get', 'put'] as const) {
    (api[m] as unknown as { mockRestore?: () => void }).mockRestore?.();
  }
});

const STORED = {
  organizationId: 7,
  prefix: 'SCH',
  includeMonth: false,
  exampleNumber: 'SCH-PO-0042/2027',
  exampleInvoiceNumber: 'SCH/0123/2027',
};

describe('organizationService document numbering', () => {
  test('reads the settings from the per-organization endpoint', async () => {
    spyOn(api, 'get').mockResolvedValue(STORED);
    const settings = await organizationService.getDocumentNumbering(7);
    expect(api.get).toHaveBeenCalledWith('/organization/web/7/document-numbering');
    expect(settings).toEqual(STORED);
  });

  test('a body without a prefix is a parse failure, not an empty prefix', async () => {
    spyOn(api, 'get').mockResolvedValue({ organizationId: 7, includeMonth: true });
    await expect(organizationService.getDocumentNumbering(7)).rejects.toBeInstanceOf(ApiError);
  });

  test('sends both fields, the month flag even when false', async () => {
    spyOn(api, 'put').mockResolvedValue({ ...STORED, prefix: 'ABC' });
    const settings = await organizationService.setDocumentNumbering(7, {
      prefix: 'ABC',
      includeMonth: false,
    });
    expect(api.put).toHaveBeenCalledWith('/organization/web/7/document-numbering', {
      prefix: 'ABC',
      includeMonth: false,
    });
    expect(settings.prefix).toBe('ABC');
  });
});

describe('document number prefix rules', () => {
  test.each(['SC', 'SCH', 'AB12C', '99'])('accepts %s', (prefix) => {
    expect(documentNumberPrefixError(prefix)).toBeNull();
  });

  test('refuses a prefix that is too short or too long', () => {
    expect(documentNumberPrefixError('S')).toContain('at least 2');
    expect(documentNumberPrefixError('SCHREI')).toContain('at most 5');
  });

  test('refuses lowercase, spaces and punctuation', () => {
    for (const prefix of ['sch', 'S H', 'S-H', 'SÇH']) {
      expect(documentNumberPrefixError(prefix)).toContain('uppercase letters');
    }
  });
});

describe('formatDocumentNumber, the backend shapes', () => {
  const march = new Date(2027, 2, 15);
  const { purchaseOrder, invoice, constructionInvoice } = DOCUMENT_NUMBER_PREVIEW_FAMILIES;

  test('a standard number, with and without the month', () => {
    expect(formatDocumentNumber(purchaseOrder, { prefix: 'SCH', includeMonth: false }, 42, march))
      .toBe('SCH-PO-0042/2027');
    expect(formatDocumentNumber(purchaseOrder, { prefix: 'SCH', includeMonth: true }, 42, march))
      .toBe('SCH-PO-0042/03/2027');
  });

  test('GST invoices never carry the month', () => {
    const scheme = { prefix: 'SCH', includeMonth: true };
    expect(formatDocumentNumber(invoice, scheme, 123, march)).toBe('SCH/0123/2027');
    expect(formatDocumentNumber(constructionInvoice, scheme, 123, march)).toBe('SCH/C0123/2027');
  });

  test('the sequence grows past four digits without truncation', () => {
    expect(formatDocumentNumber(purchaseOrder, { prefix: 'SCH', includeMonth: false }, 123456, march))
      .toBe('SCH-PO-123456/2027');
  });

  test('a long GST number drops to a two-digit year, then is refused', () => {
    const scheme = { prefix: 'ABCDE', includeMonth: false };
    expect(formatDocumentNumber(constructionInvoice, scheme, 9999, march)).toBe('ABCDE/C9999/2027');
    expect(formatDocumentNumber(constructionInvoice, scheme, 10000, march)).toBe('ABCDE/C10000/27');
    expect(formatDocumentNumber(constructionInvoice, scheme, 10_000_000, march)).toBeNull();
  });
});
