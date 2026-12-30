/**
 * @module organization-service
 *
 * Typed client for organization backend endpoints.
 *
 * Wraps `api.*` calls and parses raw JSON into strongly-typed
 * {@link Organization} domain objects. All functions throw
 * {@link ApiError} on non-2xx responses or parse failures.
 */

import { api, ApiError } from '../lib/api/api-client';
import { logger } from '../lib/logger';
import {
  Organization,
  parseOrganization,
} from '../types/organization/organization';
import {
  OrganizationSummary,
  parseOrganizationSummary,
} from '../types/organization/organization-summary';
import {
  CreateOrganizationRequest,
  createOrganizationToJson,
} from '../types/organization/organization-create';
import {
  UpdateOrganizationRequest,
  updateOrganizationToJson,
} from '../types/organization/organization-update';
import { OrganizationFiles } from '../types/organization/organization-files';
import {
  DatasetConsent,
  DatasetConsentUpdateRequest,
  datasetConsentUpdateToJson,
  parseDatasetConsent,
} from '../types/organization/organization-dataset-consent';
import {
  DocumentNumbering,
  DocumentNumberingUpdateRequest,
  documentNumberingUpdateToJson,
  parseDocumentNumbering,
} from '../types/organization/organization-document-numbering';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ApiResponse = any;

function safeParseOrganization(data: ApiResponse): Organization {
  try {
    return parseOrganization(data);
  } catch (error) {
    logger.error('Failed to parse organization data:', error);
    throw new ApiError(
      'Failed to process organization data. Please try again.',
      422
    );
  }
}

function safeParseDatasetConsent(data: ApiResponse): DatasetConsent {
  try {
    return parseDatasetConsent(data);
  } catch (error) {
    logger.error('Failed to parse dataset consent data:', error);
    throw new ApiError(
      'Failed to process dataset consent data. Please try again.',
      422
    );
  }
}

function safeParseDocumentNumbering(data: ApiResponse): DocumentNumbering {
  try {
    return parseDocumentNumbering(data);
  } catch (error) {
    logger.error('Failed to parse document numbering data:', error);
    throw new ApiError(
      'Failed to process document numbering data. Please try again.',
      422
    );
  }
}

function safeParseOrganizations(data: ApiResponse[]): Organization[] {
  if (!Array.isArray(data)) {
    return [];
  }
  try {
    return data.map((item) => parseOrganization(item));
  } catch (error) {
    logger.error('Failed to parse organizations data:', error);
    throw new ApiError(
      'Failed to process organizations data. Please try again.',
      422
    );
  }
}

function safeParseOrganizationSummaries(
  data: ApiResponse[]
): OrganizationSummary[] {
  if (!Array.isArray(data)) {
    return [];
  }
  try {
    return data.map((item) => parseOrganizationSummary(item));
  } catch (error) {
    logger.error('Failed to parse organization summaries:', error);
    throw new ApiError(
      'Failed to process organization data. Please try again.',
      422
    );
  }
}

export const organizationService = {
  /**
   * Fetches all organizations visible to the current user.
   *
   * `GET /organization/web`
   *
   * @returns Resolved array of {@link Organization} objects.
   * @throws {ApiError} On non-2xx HTTP responses or parse failure.
   */
  async getAll(): Promise<Organization[]> {
    const data = await api.get<ApiResponse[]>('/organization/web');
    return safeParseOrganizations(data);
  },

  /**
   * Fetches the same organizations as {@link organizationService.getAll},
   * without their contents.
   *
   * `GET /organization/web/summary` → `OrganizationSimpleDto[]`
   *
   * `OrganizationDto` carries every project of the organization, each with
   * its team, tasks and attachments, so the full list pulls the whole tenant
   * per organization. The summary is the scalar half only. Use it for the
   * organization picker, membership checks and name lookups; a screen that
   * counts `employees` or `projects` or renders the logo attachment stays on
   * `getAll`.
   *
   * @returns The resolved {@link OrganizationSummary} list.
   * @throws {ApiError} On non-2xx HTTP responses or parse failure.
   */
  async getAllSummaries(): Promise<OrganizationSummary[]> {
    const data = await api.get<ApiResponse[]>('/organization/web/summary');
    return safeParseOrganizationSummaries(data);
  },

  /**
   * Fetches a single organization by ID.
   *
   * `GET /organization/web/{id}`
   *
   * @param id - Surrogate ID of the organization.
   * @returns The resolved {@link Organization}.
   * @throws {ApiError} On non-2xx HTTP responses or parse failure.
   */
  async getById(id: number): Promise<Organization> {
    const data = await api.get<ApiResponse>(`/organization/web/${id}`);
    return safeParseOrganization(data);
  },

  /**
   * Creates a new organization, optionally with a logo attachment.
   *
   * `POST /organization/web` → `OrganizationSimpleDto` (partial — nested
   * `employees`, `projects`, and `attachments` may be absent).
   *
   * @param dto - Required organization fields.
   * @param files - Optional file attachments (e.g. logo).
   * @returns The created {@link Organization}. Note: nested arrays may be absent;
   *   callers should invalidate the detail cache for a canonical refetch.
   * @throws {ApiError} On non-2xx HTTP responses or parse failure.
   */
  async create(
    dto: CreateOrganizationRequest,
    files?: OrganizationFiles
  ): Promise<Organization> {
    const payload = createOrganizationToJson(dto);
    const fileMap = files?.logo ? { attachments: [files.logo] } : undefined;
    const data = await api.postMultipart<ApiResponse>(
      '/organization/web',
      payload,
      fileMap
    );
    return safeParseOrganization(data);
  },

  /**
   * Partially updates an organization, optionally replacing the logo.
   *
   * `PATCH /organization/web/{id}` → `OrganizationSimpleDto` (partial — nested
   * `employees`, `projects`, and `attachments` may be absent).
   *
   * @param id - Surrogate ID of the organization.
   * @param dto - Fields to update; only set fields are sent.
   * @param files - Optional replacement logo file.
   * @returns The updated {@link Organization}. Note: nested arrays may be absent;
   *   callers should merge with existing cached state or refetch via the query hook.
   * @throws {ApiError} On non-2xx HTTP responses or parse failure.
   */
  async update(
    id: number,
    dto: UpdateOrganizationRequest,
    files?: OrganizationFiles
  ): Promise<Organization> {
    const payload = updateOrganizationToJson(dto);
    const fileMap = files?.logo ? { attachments: [files.logo] } : undefined;
    const data = await api.patchMultipart<ApiResponse>(
      `/organization/web/${id}`,
      payload,
      fileMap
    );
    return safeParseOrganization(data);
  },

  /**
   * Deletes an organization by ID.
   *
   * `DELETE /organization/web/{id}`
   *
   * @param id - Surrogate ID of the organization to delete.
   * @throws {ApiError} On non-2xx HTTP responses.
   */
  async delete(id: number): Promise<void> {
    await api.delete(`/organization/web/${id}`);
  },

  /**
   * Reads whether the organization has consented, in writing, to its
   * inspection evidence being exported into the construction image dataset.
   *
   * `GET /organization/web/{id}/dataset-consent` (system-admin only).
   *
   * @param id - Surrogate ID of the organization.
   * @returns The stored {@link DatasetConsent} flag.
   * @throws {ApiError} On non-2xx HTTP responses or parse failure.
   */
  async getDatasetConsent(id: number): Promise<DatasetConsent> {
    const data = await api.get<ApiResponse>(
      `/organization/web/${id}/dataset-consent`
    );
    return safeParseDatasetConsent(data);
  },

  /**
   * Records (true) or withdraws (false) the organization's written consent
   * to dataset export. The export job includes the organization only while
   * the flag is true.
   *
   * `PUT /organization/web/{id}/dataset-consent` (system-admin only).
   *
   * @param id - Surrogate ID of the organization.
   * @param dto - The flag to store.
   * @returns The {@link DatasetConsent} flag as stored.
   * @throws {ApiError} On non-2xx HTTP responses or parse failure.
   */
  async setDatasetConsent(
    id: number,
    dto: DatasetConsentUpdateRequest
  ): Promise<DatasetConsent> {
    const data = await api.put<ApiResponse>(
      `/organization/web/${id}/dataset-consent`,
      datasetConsentUpdateToJson(dto)
    );
    return safeParseDatasetConsent(data);
  },

  /**
   * Reads the organization's document numbering: its prefix, whether numbers
   * carry the month, and an example purchase order and GST invoice number
   * dated today.
   *
   * `GET /organization/web/{id}/document-numbering` (`org-admin:read`).
   *
   * @param id - Surrogate ID of the organization.
   * @returns The {@link DocumentNumbering} settings.
   * @throws {ApiError} On non-2xx HTTP responses or parse failure.
   */
  async getDocumentNumbering(id: number): Promise<DocumentNumbering> {
    const data = await api.get<ApiResponse>(
      `/organization/web/${id}/document-numbering`
    );
    return safeParseDocumentNumbering(data);
  },

  /**
   * Sets the organization's prefix and month flag. Only documents numbered
   * after the change use them; numbers already issued keep their shape.
   *
   * `PUT /organization/web/{id}/document-numbering` (`org-admin:edit`).
   *
   * @param id - Surrogate ID of the organization.
   * @param dto - The prefix and month flag to store.
   * @returns The {@link DocumentNumbering} settings as stored.
   * @throws {ApiError} On non-2xx HTTP responses (400 for a prefix the backend
   *   refuses) or parse failure.
   */
  async setDocumentNumbering(
    id: number,
    dto: DocumentNumberingUpdateRequest
  ): Promise<DocumentNumbering> {
    const data = await api.put<ApiResponse>(
      `/organization/web/${id}/document-numbering`,
      documentNumberingUpdateToJson(dto)
    );
    return safeParseDocumentNumbering(data);
  },
};
