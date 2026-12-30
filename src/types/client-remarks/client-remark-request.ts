/**
 * @module client-remark-request
 *
 * Payloads for leaving and resolving a client remark, their serializers, the
 * list filters, and the organization setting that decides whether an open
 * remark holds its item.
 */
import { z } from 'zod';
import { ApiError } from '../../lib/api/api-client';
import { ClientRemarkItemType, ClientRemarkStatus } from './enums';

/** The longest remark body and resolution note the server accepts. */
export const CLIENT_REMARK_TEXT_MAX = 2000;

/** Body of `POST /client-remarks/web`. */
export interface CreateClientRemarkRequest {
  /** The kind of item the remark is about. */
  itemType: ClientRemarkItemType;
  /** Id of the item: a task's number, or an inspection's or bill's UUID. */
  itemId: string | number;
  /** What the client wants to say. Up to {@link CLIENT_REMARK_TEXT_MAX} characters. */
  body: string;
}

/** Serializes a {@link CreateClientRemarkRequest} to the backend field names. */
export function createClientRemarkToJson(dto: CreateClientRemarkRequest): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  payload.itemType = dto.itemType;
  payload.itemId = String(dto.itemId).trim();
  payload.body = dto.body.trim();
  return payload;
}

/** Body of `POST /client-remarks/web/{id}/resolve`. */
export interface ResolveClientRemarkRequest {
  /** How the remark was addressed. Required. */
  note: string;
}

/** Serializes a {@link ResolveClientRemarkRequest} to the backend field names. */
export function resolveClientRemarkToJson(dto: ResolveClientRemarkRequest): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  payload.note = dto.note.trim();
  return payload;
}

/** Paging and the status filter shared by both remark lists. */
export interface ClientRemarkListParams {
  /** Zero-based page. Defaults to 0. */
  pageNo?: number;
  /** Rows per page. Defaults to 20. */
  pageSize?: number;
  /** Only remarks in this state. */
  status?: ClientRemarkStatus;
}

/** Filters for a project's remarks. */
export interface ProjectClientRemarkListParams extends ClientRemarkListParams {
  /** Only the remarks that went to the caller. */
  routedToMe?: boolean;
}

const settingSchema = z.object({
  organizationId: z.coerce.number().int(),
  blockChanges: z.boolean().default(true),
});

/** The organization's rule for open client remarks. */
export interface ClientRemarksSetting {
  /** The organization the setting belongs to. */
  organizationId: number;
  /**
   * True when an open remark holds its item: staff cannot change or add to
   * the item until the remark is resolved. On by default.
   */
  blockChanges: boolean;
}

/** Body of `PUT /organization/web/{id}/client-remarks-setting`. */
export interface ClientRemarksSettingUpdateRequest {
  /** True to hold an item while a remark on it is open. */
  blockChanges: boolean;
}

/**
 * Parses a raw `ClientRemarksSettingDto`. An absent `blockChanges` reads as
 * true, matching the backend default.
 *
 * @throws {ZodError} When `organizationId` is missing or not an integer.
 */
export function parseClientRemarksSetting(data: unknown): ClientRemarksSetting {
  return settingSchema.parse(data);
}

/** Serializes a {@link ClientRemarksSettingUpdateRequest} to the backend field name. */
export function clientRemarksSettingUpdateToJson(
  dto: ClientRemarksSettingUpdateRequest
): Record<string, unknown> {
  return { blockChanges: dto.blockChanges };
}

/** What the server said when it refused a change because a client remark is open. */
export interface ClientRemarkHold {
  /** The refusal as the server wrote it, naming the remark and how to lift the hold. */
  message: string;
  /** UUID of the oldest open remark on the item. */
  remarkId?: string;
  /** The kind of item held. */
  itemType?: ClientRemarkItemType;
  /** Id of the item held. */
  itemId?: string;
}

/** The `code` the server puts on a refusal caused by an open client remark. */
export const CLIENT_REMARK_OPEN_CODE = 'CLIENT_REMARK_OPEN';

/** The problem title the server puts on the same refusal. */
export const CLIENT_REMARK_OPEN_TITLE = 'Client Remark Open';

/**
 * Reads a refusal caused by an open client remark out of an error, so a
 * screen can name the remark and offer to open it.
 *
 * The server answers such a write with 409, the title `Client Remark Open` and
 * `code: "CLIENT_REMARK_OPEN"`.
 *
 * @param error - Anything thrown by a service call.
 * @returns The hold, or `null` when the error is something else.
 */
export function readClientRemarkHold(error: unknown): ClientRemarkHold | null {
  if (!(error instanceof ApiError) || error.status !== 409) {
    return null;
  }
  const body = error.body ?? {};
  // The title is read as well, for a client that keeps the message and title but drops the body.
  if (body.code !== CLIENT_REMARK_OPEN_CODE && error.title !== CLIENT_REMARK_OPEN_TITLE) {
    return null;
  }
  const itemType = Object.values(ClientRemarkItemType).includes(body.itemType as ClientRemarkItemType)
    ? (body.itemType as ClientRemarkItemType)
    : undefined;
  return {
    message: typeof body.message === 'string' && body.message ? body.message : error.message,
    remarkId: typeof body.remarkId === 'string' ? body.remarkId : undefined,
    itemType,
    itemId: body.itemId == null ? undefined : String(body.itemId),
  };
}
