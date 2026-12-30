/**
 * @module client-remark-keys
 *
 * TanStack Query key factory for the client-remarks domain.
 *
 * Key shapes:
 * - `['client-remarks']`: namespace root, invalidation prefix only.
 * - `['client-remarks', 'item', itemType, itemId, filters]`: one page of an
 *   item's remarks, consumed by {@link useItemClientRemarks}.
 * - `['client-remarks', 'project', projectId, filters]`: one page of a
 *   project's remarks, consumed by {@link useProjectClientRemarks}.
 * - `['client-remarks', 'detail', id]`: one remark.
 * - `['client-remarks', 'setting', organizationId]`: the organization's rule.
 *
 * Leaving or resolving a remark changes the item's banner, the project list
 * and the hold on the item, so the mutations invalidate the whole namespace
 * apart from the setting.
 */
import type {
  ClientRemarkItemType,
  ClientRemarkListParams,
  ProjectClientRemarkListParams,
} from '../../types/client-remarks';

function filters(params: ClientRemarkListParams) {
  return {
    pageNo: params.pageNo ?? 0,
    pageSize: params.pageSize ?? 20,
    status: params.status ?? null,
  };
}

export const clientRemarkKeys = {
  /** Invalidation prefix only. */
  all: ['client-remarks'] as const,

  /** Prefix of every list of one item's remarks. */
  items: () => [...clientRemarkKeys.all, 'item'] as const,

  /** One filtered page of an item's remarks. */
  item: (itemType: ClientRemarkItemType, itemId: string | number, params: ClientRemarkListParams = {}) =>
    [...clientRemarkKeys.items(), itemType, String(itemId), filters(params)] as const,

  /** Prefix of every list of a project's remarks. */
  projects: () => [...clientRemarkKeys.all, 'project'] as const,

  /** One filtered page of a project's remarks. */
  project: (projectId: number, params: ProjectClientRemarkListParams = {}) =>
    [
      ...clientRemarkKeys.projects(),
      projectId,
      { ...filters(params), routedToMe: params.routedToMe ?? false },
    ] as const,

  /** One remark by id. */
  detail: (id: string) => [...clientRemarkKeys.all, 'detail', id] as const,

  /** The organization's rule for open remarks. */
  setting: (organizationId: number) => ['client-remarks-setting', organizationId] as const,
};
