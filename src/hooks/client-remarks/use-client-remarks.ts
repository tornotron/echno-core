/**
 * @module use-client-remarks
 *
 * Query hooks for the client-remarks domain.
 */
import { useQuery } from '@tanstack/react-query';
import { clientRemarksService } from '../../services/client-remarks-service';
import { shouldRetry } from '../../lib/query/retry';
import { standardQueryOptions } from '../../lib/query/options';
import {
  ClientRemarkStatus,
  type ClientRemarkItemType,
  type ClientRemarkListParams,
  type ProjectClientRemarkListParams,
} from '../../types/client-remarks';
import { clientRemarkKeys } from './keys';

/**
 * One page of an item's remarks the caller may read, newest first.
 *
 * @param itemType - The kind of item.
 * @param itemId - The item's id; the query waits while it is empty.
 * @param params - Paging and the status filter.
 * @param options - `enabled: false` holds the query.
 */
export const useItemClientRemarks = (
  itemType: ClientRemarkItemType,
  itemId: string | number | undefined | null,
  params: ClientRemarkListParams = {},
  options: { enabled?: boolean } = {}
) =>
  useQuery({
    queryKey: clientRemarkKeys.item(itemType, itemId ?? '', params),
    queryFn: () => clientRemarksService.listForItem(itemType, itemId as string | number, params),
    enabled: itemId != null && itemId !== '' && (options.enabled ?? true),
  });

/**
 * The open remarks on one item, for the banner that names them and the hold
 * on the item's edit and add actions.
 */
export const useOpenItemClientRemarks = (
  itemType: ClientRemarkItemType,
  itemId: string | number | undefined | null,
  options: { enabled?: boolean } = {}
) => useItemClientRemarks(itemType, itemId, { status: ClientRemarkStatus.open, pageSize: 50 }, options);

/**
 * One page of a project's remarks the caller may read, newest first,
 * optionally only those that went to the caller.
 */
export const useProjectClientRemarks = (
  projectId: number | undefined | null,
  params: ProjectClientRemarkListParams = {},
  options: { enabled?: boolean } = {}
) =>
  useQuery({
    queryKey: clientRemarkKeys.project(projectId ?? 0, params),
    queryFn: () => clientRemarksService.listForProject(projectId as number, params),
    enabled: !!projectId && (options.enabled ?? true),
  });

/** One client remark by id. */
export const useClientRemark = (id: string) =>
  useQuery({
    queryKey: clientRemarkKeys.detail(id),
    queryFn: () => clientRemarksService.getById(id),
    enabled: !!id,
  });

/**
 * The organization's rule for open remarks. Disabled until `organizationId`
 * is set and while `enabled` is false, so a screen can skip the request for
 * callers the server would refuse.
 */
export const useClientRemarksSetting = (organizationId: number, enabled = true) =>
  useQuery({
    queryKey: clientRemarkKeys.setting(organizationId),
    queryFn: () => clientRemarksService.getSetting(organizationId),
    enabled: !!organizationId && enabled,
    ...standardQueryOptions,
    retry: shouldRetry,
  });
