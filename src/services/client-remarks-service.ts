/**
 * @module client-remarks-service
 *
 * API client for client remarks, against `/client-remarks/web`, and for the
 * organization setting that decides whether an open remark holds its item
 * (`/organization/web/{id}/client-remarks-setting`).
 *
 * Who may do what, as the server enforces it:
 *
 * - leaving a remark: `client-remarks:create` on the item's project (the
 *   client or owner role by default) and a read of the item;
 * - reading: `client-remarks:read` on the project, or being the author;
 * - resolving: `client-remarks:resolve` on the project, and being either the
 *   person the remark went to or someone who may change the item. A note is
 *   required.
 *
 * While a remark is open and the organization's setting is on, the server
 * refuses staff changes to the item with a 409 whose body carries
 * `code: "CLIENT_REMARK_OPEN"`; read it with `readClientRemarkHold`.
 */
import { api, ApiError } from '../lib/api/api-client';
import { logger } from '../lib/logger';
import { readPageMeta, type PageOf } from '../lib/utils/page';
import {
  type ClientRemark,
  type ClientRemarkItemType,
  type ClientRemarkListParams,
  type ClientRemarksSetting,
  type ClientRemarksSettingUpdateRequest,
  type CreateClientRemarkRequest,
  type ProjectClientRemarkListParams,
  type ResolveClientRemarkRequest,
  clientRemarksSettingUpdateToJson,
  createClientRemarkToJson,
  parseClientRemark,
  parseClientRemarksSetting,
  resolveClientRemarkToJson,
} from '../types/client-remarks';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

const BASE = '/client-remarks/web';

/** The page size both remark lists default to. */
export const CLIENT_REMARK_PAGE_SIZE = 20;

/** A parsed page of client remarks, from the shared page envelope. */
export type PagedClientRemarks = PageOf<ClientRemark>;

function safeParseClientRemark(data: Raw): ClientRemark {
  try {
    return parseClientRemark(data);
  } catch (error) {
    logger.error('Failed to parse client remark:', error);
    throw new ApiError('Failed to process client remark data.', 422);
  }
}

function safeParsePage(data: Raw, pageNo: number, pageSize: number): PagedClientRemarks {
  const items: Raw[] = Array.isArray(data)
    ? data
    : Array.isArray(data?.content)
      ? data.content
      : [];
  let content: ClientRemark[];
  try {
    content = items.map((item) => parseClientRemark(item));
  } catch (error) {
    logger.error('Failed to parse client remarks:', error);
    throw new ApiError('Failed to process client remarks data.', 422);
  }
  return {
    content,
    ...readPageMeta(Array.isArray(data) ? undefined : data, content.length, {
      page: pageNo,
      size: pageSize,
    }),
  };
}

function listQuery(params: ClientRemarkListParams): {
  pageNo: number;
  pageSize: number;
  query: Record<string, string | number | boolean>;
} {
  const pageNo = params.pageNo ?? 0;
  const pageSize = params.pageSize ?? CLIENT_REMARK_PAGE_SIZE;
  const query: Record<string, string | number | boolean> = { pageNo, pageSize };
  if (params.status) query.status = params.status;
  return { pageNo, pageSize, query };
}

export const clientRemarksService = {
  /**
   * Leaves a remark on an item and tells the person responsible for it.
   * An item the caller cannot see is reported missing (404).
   *
   * `POST /client-remarks/web` → 201 `ClientRemarkDto`.
   */
  async create(dto: CreateClientRemarkRequest): Promise<ClientRemark> {
    const data = await api.post<Raw>(BASE, createClientRemarkToJson(dto));
    return safeParseClientRemark(data);
  },

  /**
   * Resolves an open remark with a note on how it was addressed, which lifts
   * the hold on its item and tells the author.
   *
   * `POST /client-remarks/web/{id}/resolve`.
   */
  async resolve(id: string, dto: ResolveClientRemarkRequest): Promise<ClientRemark> {
    const data = await api.post<Raw>(`${BASE}/${id}/resolve`, resolveClientRemarkToJson(dto));
    return safeParseClientRemark(data);
  },

  /** A single remark by id. `GET /client-remarks/web/{id}`. */
  async getById(id: string): Promise<ClientRemark> {
    const data = await api.get<Raw>(`${BASE}/${id}`);
    return safeParseClientRemark(data);
  },

  /**
   * One page of an item's remarks the caller may read, newest first.
   *
   * `GET /client-remarks/web/items/{itemType}/{itemId}` → `PageResponse<ClientRemarkDto>`.
   */
  async listForItem(
    itemType: ClientRemarkItemType,
    itemId: string | number,
    params: ClientRemarkListParams = {}
  ): Promise<PagedClientRemarks> {
    const { pageNo, pageSize, query } = listQuery(params);
    const data = await api.get<Raw>(
      `${BASE}/items/${itemType}/${encodeURIComponent(String(itemId))}`,
      query
    );
    return safeParsePage(data, pageNo, pageSize);
  },

  /**
   * One page of a project's remarks the caller may read, newest first,
   * optionally only those that went to the caller.
   *
   * `GET /client-remarks/web/projects/{projectId}` → `PageResponse<ClientRemarkDto>`.
   */
  async listForProject(
    projectId: number,
    params: ProjectClientRemarkListParams = {}
  ): Promise<PagedClientRemarks> {
    const { pageNo, pageSize, query } = listQuery(params);
    if (params.routedToMe) query.routedToMe = true;
    const data = await api.get<Raw>(`${BASE}/projects/${projectId}`, query);
    return safeParsePage(data, pageNo, pageSize);
  },

  /**
   * The organization's rule for open remarks (org admin read).
   *
   * `GET /organization/web/{id}/client-remarks-setting`.
   */
  async getSetting(organizationId: number): Promise<ClientRemarksSetting> {
    const data = await api.get<Raw>(`/organization/web/${organizationId}/client-remarks-setting`);
    try {
      return parseClientRemarksSetting(data);
    } catch (error) {
      logger.error('Failed to parse client remarks setting:', error);
      throw new ApiError('Failed to process client remarks setting.', 422);
    }
  },

  /**
   * Turns the hold an open remark puts on its item on or off (org admin edit).
   *
   * `PUT /organization/web/{id}/client-remarks-setting`.
   */
  async setSetting(
    organizationId: number,
    dto: ClientRemarksSettingUpdateRequest
  ): Promise<ClientRemarksSetting> {
    const data = await api.put<Raw>(
      `/organization/web/${organizationId}/client-remarks-setting`,
      clientRemarksSettingUpdateToJson(dto)
    );
    try {
      return parseClientRemarksSetting(data);
    } catch (error) {
      logger.error('Failed to parse client remarks setting:', error);
      throw new ApiError('Failed to process client remarks setting.', 422);
    }
  },
};
