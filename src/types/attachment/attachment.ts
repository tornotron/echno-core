// types/attachment/attachment.ts
import { z } from 'zod';
import { parsePositiveInt } from '../../lib/utils/parse-id';
import { parseUTCDate } from '../../lib/utils/date-helpers';
import {
  backendDate,
  nullableNumber,
  nullableString,
  opaque,
} from '../../lib/validation/backend-schema';

/**
 * Coarse file category for an {@link Attachment}, derived from the file's MIME
 * type by {@link getFileTypeFromMimeType}. Drives the icon and colour helpers
 * rather than mapping one-to-one to a file extension.
 */
export enum AttachmentType {
  image = 'image',
  pdf = 'pdf',
  document = 'document', // docx, doc, txt
  spreadsheet = 'spreadsheet', // xlsx, xls, csv
  cad = 'cad', // dwg, dxf, step
  other = 'other',
}

/**
 * A file stored against a domain entity (profile picture, CV, organization
 * logo, document, and so on). This is the normalized domain shape produced by
 * {@link parseAttachment}; the backend's raw payload uses several alternate
 * field names for the file URL and timestamps, which the parser collapses into
 * this form. `entityType` records what the file is attached to (for example
 * `'USER_PROFILE_PICTURE'`, `'USER_CV'`, `'ORGANIZATION_LOGO'`).
 */
export interface Attachment {
  id: number;
  fileName: string;
  file: string;
  fileSize: number; // in bytes
  fileType: AttachmentType;
  contentType: string;
  entityType?: string; // e.g., 'USER_PROFILE_PICTURE', 'USER_CV', 'ORGANIZATION_LOGO'
  createdAt: Date;
  updatedAt: Date;
  uploadedBy?: string;
  description?: string;
  /** What kind of document the file is, where its owner files documents by type (for example a bill's `test-report`). */
  documentType?: string;
  /**
   * Whether the client or owner of the file's project may read it. Files start
   * unshared; a client or owner is only ever shown shared files. False when the
   * backend leaves it out.
   */
  sharedWithClient?: boolean;
}

/** Helper: Get file type from mime type */
export function getFileTypeFromMimeType(mimeType: string): AttachmentType {
  if (!mimeType) return AttachmentType.other;

  if (mimeType.startsWith('image/')) return AttachmentType.image;
  if (mimeType === 'application/pdf') return AttachmentType.pdf;

  if (mimeType.includes('word') || mimeType === 'text/plain') {
    return AttachmentType.document;
  }

  if (mimeType.includes('excel') || mimeType === 'text/csv') {
    return AttachmentType.spreadsheet;
  }

  if (
    mimeType.includes('dwg') ||
    mimeType.includes('dxf') ||
    mimeType.includes('step') ||
    mimeType.includes('cad')
  ) {
    return AttachmentType.cad;
  }

  return AttachmentType.other;
}

/** Helper: Get file extension */
export function getFileExtension(fileName: string): string {
  const parts = fileName.split('.');
  return parts.length > 1 ? (parts.at(-1) ?? '').toLowerCase() : '';
}

/** Helper: Format file size */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

/** Helper: Get icon name for file type */
export function getFileTypeIcon(type: AttachmentType): string {
  const iconMap: Record<AttachmentType, string> = {
    [AttachmentType.image]: 'image',
    [AttachmentType.pdf]: 'file-text',
    [AttachmentType.document]: 'file-text',
    [AttachmentType.spreadsheet]: 'table',
    [AttachmentType.cad]: 'box',
    [AttachmentType.other]: 'file',
  };
  return iconMap[type];
}

/** Helper: Get color for file type */
export function getFileTypeColor(type: AttachmentType): string {
  const colorMap: Record<AttachmentType, string> = {
    [AttachmentType.image]: '#10B981', // green
    [AttachmentType.pdf]: '#EF4444', // red
    [AttachmentType.document]: '#3B82F6', // blue
    [AttachmentType.spreadsheet]: '#10B981', // green
    [AttachmentType.cad]: '#8B5CF6', // purple
    [AttachmentType.other]: '#6B7280', // gray
  };
  return colorMap[type];
}

const AttachmentResponseSchema = z.object({
  id: opaque,
  fileName: nullableString,
  file: nullableString,
  fileUrl: nullableString,
  url: nullableString,
  downloadUrl: nullableString,
  fileSize: nullableNumber,
  fileType: nullableString,
  contentType: nullableString,
  mimeType: nullableString,
  entityType: nullableString,
  createdAt: backendDate,
  uploadedAt: backendDate,
  updatedAt: backendDate,
  uploadedBy: nullableString,
  description: nullableString,
  documentType: nullableString,
  sharedWithClient: z.boolean().nullish(),
});

/** JSON → Attachment */
export function parseAttachment(json: unknown): Attachment {
  const raw = AttachmentResponseSchema.parse(json);

  const id = parsePositiveInt(raw.id, 'parseAttachment.id');

  // Derive fileType from contentType if not provided
  const contentType = raw.contentType ?? raw.mimeType ?? '';
  const fileType =
    (raw.fileType as AttachmentType | undefined) ??
    getFileTypeFromMimeType(contentType);

  return {
    id,
    fileName: raw.fileName ?? '',
    // Support multiple possible field names for the file URL
    file: raw.file ?? raw.fileUrl ?? raw.url ?? raw.downloadUrl ?? '',
    fileSize: raw.fileSize ?? 0,
    fileType,
    contentType,
    entityType: raw.entityType ?? undefined,
    createdAt:
      parseUTCDate(raw.createdAt) ?? parseUTCDate(raw.uploadedAt) ?? new Date(),
    updatedAt:
      parseUTCDate(raw.updatedAt) ?? parseUTCDate(raw.createdAt) ?? new Date(),
    uploadedBy: raw.uploadedBy ?? undefined,
    description: raw.description ?? undefined,
    documentType: raw.documentType ?? undefined,
    sharedWithClient: raw.sharedWithClient ?? false,
  };
}

/** Attachment → JSON */
export function attachmentToJson(
  attachment: Attachment
): Record<string, unknown> {
  return {
    id: attachment.id,
    fileName: attachment.fileName,
    file: attachment.file,
    fileSize: attachment.fileSize,
    fileType: attachment.fileType,
    uploadedBy: attachment.uploadedBy,
    description: attachment.description,
  };
}
