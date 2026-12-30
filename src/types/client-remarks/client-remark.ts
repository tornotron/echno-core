/**
 * @module client-remark
 *
 * Domain type and parser for a client remark: a comment a client or owner
 * leaves on a task, inspection or bill they can see. The remark goes to the
 * person responsible for the item, and while it is open the organization may
 * refuse staff changes to the item until someone resolves it with a note.
 * Clients never approve anything; leaving a remark is the one thing they write.
 */
import { z } from 'zod';
import { parseUuid } from '../../lib/utils/parse-id';
import {
  nullableBoolean,
  nullableString,
  nullableStringOrNumber,
  opaque,
  optionalNumericId,
} from '../../lib/validation/backend-schema';
import { ClientRemarkItemType, ClientRemarkStatus } from './enums';

/**
 * Shape of the backend `ClientRemarkDto` at the parse boundary.
 * Non-strict: a field the server adds later parses through untouched.
 */
const ClientRemarkResponseSchema = z.object({
  id: opaque,
  itemType: opaque,
  itemId: nullableStringOrNumber,
  itemLabel: nullableString,
  projectId: optionalNumericId,
  body: nullableString,
  status: opaque,
  authorId: optionalNumericId,
  authorName: nullableString,
  routedToId: optionalNumericId,
  routedToName: nullableString,
  routedToMe: nullableBoolean,
  resolutionNote: nullableString,
  resolvedById: optionalNumericId,
  resolvedByName: nullableString,
  resolvedAt: nullableString,
  createdAt: nullableString,
});

/** A remark a client or owner left on an item, and how it was resolved. */
export interface ClientRemark {
  /** UUID of the remark. */
  id: string;

  /** The kind of item the remark is about. */
  itemType: ClientRemarkItemType;

  /** Id of the item, as a string: a number for a task, a UUID for an inspection or bill. */
  itemId: string;

  /** The item's name as it was when the remark was left. */
  itemLabel: string;

  /** Project the item sits on. */
  projectId?: number;

  /** What the client said. */
  body: string;

  /** Where the remark stands. */
  status: ClientRemarkStatus;

  /** Employee id of the client or owner who left it. */
  authorId?: number;

  /** Display name of the author. */
  authorName?: string;

  /** Employee id of the person it went to. Absent when nobody was responsible for the item. */
  routedToId?: number;

  /** Display name of that person. */
  routedToName?: string;

  /** Whether the remark went to the caller. */
  routedToMe: boolean;

  /** How the remark was addressed. Absent while it is open. */
  resolutionNote?: string;

  /** Employee id of whoever resolved it. Absent while it is open. */
  resolvedById?: number;

  /** Display name of whoever resolved it. */
  resolvedByName?: string;

  /** ISO 8601 timestamp it was resolved. Absent while it is open. */
  resolvedAt?: string;

  /** ISO 8601 timestamp it was left. */
  createdAt?: string;
}

function asItemType(raw: unknown): ClientRemarkItemType {
  return Object.values(ClientRemarkItemType).includes(raw as ClientRemarkItemType)
    ? (raw as ClientRemarkItemType)
    : ClientRemarkItemType.task;
}

function asStatus(raw: unknown): ClientRemarkStatus {
  return Object.values(ClientRemarkStatus).includes(raw as ClientRemarkStatus)
    ? (raw as ClientRemarkStatus)
    : ClientRemarkStatus.open;
}

/**
 * Parses a raw `ClientRemarkDto` into a typed {@link ClientRemark}.
 *
 * An unknown `status` falls back to {@link ClientRemarkStatus.open}, the
 * reading that keeps a hold visible rather than hiding it. Optional fields
 * resolve to `undefined`.
 *
 * @param json - The raw JSON object from the backend.
 * @returns The parsed {@link ClientRemark}.
 * @throws {TypeError} When `id` is missing or not a UUID.
 */
export function parseClientRemark(json: unknown): ClientRemark {
  const raw = ClientRemarkResponseSchema.parse(json);
  return {
    id: parseUuid(raw.id, 'parseClientRemark.id'),
    itemType: asItemType(raw.itemType),
    itemId: raw.itemId == null ? '' : String(raw.itemId),
    itemLabel: raw.itemLabel ?? '',
    projectId: raw.projectId ?? undefined,
    body: raw.body ?? '',
    status: asStatus(raw.status),
    authorId: raw.authorId ?? undefined,
    authorName: raw.authorName ?? undefined,
    routedToId: raw.routedToId ?? undefined,
    routedToName: raw.routedToName ?? undefined,
    routedToMe: raw.routedToMe ?? false,
    resolutionNote: raw.resolutionNote ?? undefined,
    resolvedById: raw.resolvedById ?? undefined,
    resolvedByName: raw.resolvedByName ?? undefined,
    resolvedAt: raw.resolvedAt ?? undefined,
    createdAt: raw.createdAt ?? undefined,
  };
}

/** Whether the remark is still waiting to be addressed. */
export function isClientRemarkOpen(remark: Pick<ClientRemark, 'status'>): boolean {
  return remark.status === ClientRemarkStatus.open;
}
