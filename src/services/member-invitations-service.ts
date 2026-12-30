/**
 * @module member-invitations-service
 *
 * Typed client for invitations by link to join the caller's organization
 * (echno-backend `InvitationControllerWeb`).
 *
 * | Method | Path | Response |
 * | --- | --- | --- |
 * | POST | `/invitations/web` | `InvitationDto` (201) |
 * | GET | `/invitations/web?pageNo&pageSize` | `InvitationDto[]`, newest first |
 * | GET | `/invitations/web/assignable-roles?page&size` | `PageResponse<InvitationAssignableRoleDto>`, by name |
 * | GET | `/invitations/web/{id}` | `InvitationDto` |
 * | POST | `/invitations/web/{id}/resend` | `InvitationDto` |
 * | POST | `/invitations/web/{id}/revoke` | `InvitationDto` |
 * | GET | `/invitations/web/bulk/template` | `.xlsx` bytes |
 * | POST | `/invitations/web/bulk/preview` (multipart `file`) | `BulkInvitationPreviewDto` |
 * | POST | `/invitations/web/bulk` | `BulkInvitationResultDto` |
 * | GET | `/invitations/web/bulk/imports?page&size` | `PageResponse<BulkInvitationImportDto>`, newest first |
 *
 * Every endpoint needs the team area's `invite` permission across the
 * organization (System Admin and HR Admin hold it). Listing the assignable
 * roles needs nothing more: in particular not `access:read`.
 * Creating answers 403 when the caller may not give one of the roles or
 * invites their own address, 404 when a role or project is not in this
 * organization, and 409 when the address is already an employee here or has
 * an open invitation. Resend and revoke answer 400 for an accepted or revoked
 * invitation.
 *
 * All functions throw {@link ApiError} on non-2xx responses or parse failures.
 */

import { api, ApiError } from '../lib/api/api-client';
import { logger } from '../lib/logger';
import { PageOf, parsePage, readAllPages } from '../lib/utils/page';
import {
  CreateMemberInvitationRequest,
  MemberInvitation,
  MemberInvitationAssignableRole,
  MemberInvitationListParams,
  createMemberInvitationToJson,
  parseMemberInvitation,
  parseMemberInvitationAssignableRole,
} from '../types/member-invitations/member-invitations';
import {
  BulkMemberInvitationImport,
  BulkMemberInvitationImportListParams,
  BulkMemberInvitationPreview,
  BulkMemberInvitationRequest,
  BulkMemberInvitationResult,
  bulkMemberInvitationRequestToJson,
  parseBulkMemberInvitationImport,
  parseBulkMemberInvitationPreview,
  parseBulkMemberInvitationResult,
} from '../types/member-invitations/bulk-member-invitations';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ApiResponse = any;

const BASE = '/invitations/web';

function safeParse(data: ApiResponse): MemberInvitation {
  try {
    return parseMemberInvitation(data);
  } catch (error) {
    logger.error('Failed to parse invitation:', error);
    throw new ApiError('Failed to process invitation data. Please try again.', 422);
  }
}

export const memberInvitationsService = {
  /**
   * Fetches one page of the organization's invitations, newest first.
   *
   * `GET /invitations/web` → `InvitationDto[]`
   *
   * @param params - Optional zero-based `pageNo` and `pageSize`; the backend
   *   defaults to the first page of ten.
   * @throws {ApiError} 422 if the response is not a list.
   */
  async list(params: MemberInvitationListParams = {}): Promise<MemberInvitation[]> {
    const query: Record<string, number> = {};
    if (params.pageNo !== undefined) query.pageNo = params.pageNo;
    if (params.pageSize !== undefined) query.pageSize = params.pageSize;
    const data = await api.get<ApiResponse>(BASE, query);
    if (!Array.isArray(data)) {
      logger.error('Expected a list of invitations, got:', data);
      throw new ApiError('Failed to process invitation data. Please try again.', 422);
    }
    return data.map(safeParse);
  },

  /**
   * Fetches every role the caller may give in an invitation, following the
   * pages. The backend decides by the rule it checks the invitation with, so
   * every role returned is accepted and no other is.
   *
   * `GET /invitations/web/assignable-roles` → `PageResponse<InvitationAssignableRoleDto>`
   *
   * @throws {ApiError} 403 if the caller may not invite; 422 if a page or a
   *   role cannot be read.
   */
  async assignableRoles(): Promise<MemberInvitationAssignableRole[]> {
    const data = await readAllPages((page, size) =>
      api.get<ApiResponse>(`${BASE}/assignable-roles`, { page, size })
    );
    if (!Array.isArray(data)) {
      logger.error('Expected a page of assignable roles, got:', data);
      throw new ApiError('Failed to process the roles. Please try again.', 422);
    }
    try {
      return data.map(parseMemberInvitationAssignableRole);
    } catch (error) {
      logger.error('Failed to parse an assignable role:', error);
      throw new ApiError('Failed to process the roles. Please try again.', 422);
    }
  },

  /**
   * Fetches one invitation.
   *
   * `GET /invitations/web/{id}` → `InvitationDto`
   *
   * @throws {ApiError} 404 if there is no such invitation in this organization.
   */
  async get(id: string): Promise<MemberInvitation> {
    return safeParse(await api.get<ApiResponse>(`${BASE}/${id}`));
  },

  /**
   * Records an invitation and has the identity provider send the link.
   *
   * `POST /invitations/web` → `InvitationDto`
   *
   * @throws {ApiError} 400, 403, 404 or 409 as described on the module.
   */
  async create(request: CreateMemberInvitationRequest): Promise<MemberInvitation> {
    return safeParse(await api.post<ApiResponse>(BASE, createMemberInvitationToJson(request)));
  },

  /**
   * Sends the same link again and keeps its expiry. An expired invitation is
   * renewed instead: a new expiry and a new link, and the old link stops
   * working.
   *
   * `POST /invitations/web/{id}/resend` → `InvitationDto`
   *
   * @throws {ApiError} 400 if the invitation was accepted or revoked.
   */
  async resend(id: string): Promise<MemberInvitation> {
    return safeParse(await api.post<ApiResponse>(`${BASE}/${id}/resend`));
  },

  /**
   * Stops the link working.
   *
   * `POST /invitations/web/{id}/revoke` → `InvitationDto`
   *
   * @throws {ApiError} 400 if the invitation was already accepted or revoked.
   */
  async revoke(id: string): Promise<MemberInvitation> {
    return safeParse(await api.post<ApiResponse>(`${BASE}/${id}/revoke`));
  },

  /**
   * Downloads the empty bulk invitation template: an .xlsx with the header
   * row Name, Email, Designation, Phone.
   *
   * `GET /invitations/web/bulk/template` → `.xlsx` bytes
   *
   * @throws {ApiError} 403 if the caller may not invite.
   */
  async downloadBulkTemplate(): Promise<Blob> {
    return api.getBlob(`${BASE}/bulk/template`);
  },

  /**
   * Reads an uploaded list of people (.xlsx or .csv, at most 2 MB and 500
   * people) and says row by row who can be invited. Writes nothing.
   *
   * `POST /invitations/web/bulk/preview` (multipart, field `file`) →
   * `BulkInvitationPreviewDto`
   *
   * @throws {ApiError} 400 for no file or one over 2 MB; 403 if the caller
   *   may not invite; 422 if the response cannot be read.
   */
  async previewBulk(file: File | Blob): Promise<BulkMemberInvitationPreview> {
    const formData = new FormData();
    formData.append('file', file);
    const data = await api.postFormData<ApiResponse>(`${BASE}/bulk/preview`, formData);
    try {
      return parseBulkMemberInvitationPreview(data);
    } catch (error) {
      logger.error('Failed to parse the bulk invitation preview:', error);
      throw new ApiError('Failed to process the list. Please try again.', 422);
    }
  },

  /**
   * Invites the given rows, each as a single invitation would be, with one
   * role and one reporting manager for all of them. Each row is recorded on
   * its own, so one that fails does not stop the rest; a repeated call sends
   * nothing twice.
   *
   * `POST /invitations/web/bulk` → `BulkInvitationResultDto`
   *
   * The request's `fileName`, when given, is kept in the import history.
   *
   * @throws {ApiError} 400 for no rows, more than 500, or no reporting
   *   manager where one is needed; 403 if the caller may not invite or may
   *   not give the role; 404 if the role is not in this organization.
   */
  async inviteBulk(request: BulkMemberInvitationRequest): Promise<BulkMemberInvitationResult> {
    const data = await api.post<ApiResponse>(`${BASE}/bulk`, bulkMemberInvitationRequestToJson(request));
    try {
      return parseBulkMemberInvitationResult(data);
    } catch (error) {
      logger.error('Failed to parse the bulk invitation result:', error);
      throw new ApiError('Failed to process the result. Please try again.', 422);
    }
  },

  /**
   * Fetches one page of the organization's bulk invitation imports, newest
   * first: when each list was sent, by whom, from which file, and how many
   * rows were sent, failed and skipped.
   *
   * `GET /invitations/web/bulk/imports?page&size` →
   * `PageResponse<BulkInvitationImportDto>`
   *
   * @param params - Optional zero-based `page` and `size`; the backend
   *   defaults to the first page of ten.
   * @throws {ApiError} 403 if the caller may not invite; 422 if an entry
   *   cannot be read.
   */
  async listBulkImports(
    params: BulkMemberInvitationImportListParams = {}
  ): Promise<PageOf<BulkMemberInvitationImport>> {
    const query: Record<string, number> = {};
    if (params.page !== undefined) query.page = params.page;
    if (params.size !== undefined) query.size = params.size;
    const data = await api.get<ApiResponse>(`${BASE}/bulk/imports`, query);
    try {
      return parsePage(data, (rows) => rows.map(parseBulkMemberInvitationImport), {
        page: params.page,
        size: params.size,
      });
    } catch (error) {
      logger.error('Failed to parse the bulk invitation imports:', error);
      throw new ApiError('Failed to process the import history. Please try again.', 422);
    }
  },
};
