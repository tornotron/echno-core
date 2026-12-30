/**
 * @module use-client-remarks-mutations
 *
 * Mutation hooks for the client-remarks domain.
 *
 * Cache strategy. Leaving or resolving a remark changes the item's banner,
 * the project list and whether the item is held, so every remark mutation
 * invalidates the whole namespace and writes the response into the detail
 * cache. Screens that cache the item itself refetch it in their own
 * `onSuccess` if they need to.
 */
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { clientRemarksService } from '../../services/client-remarks-service';
import type {
  ClientRemark,
  ClientRemarksSettingUpdateRequest,
  CreateClientRemarkRequest,
  ResolveClientRemarkRequest,
} from '../../types/client-remarks';
import { logger } from '../../lib/logger';
import { clientRemarkKeys } from './keys';

function settle(queryClient: QueryClient, remark: ClientRemark) {
  queryClient.setQueryData<ClientRemark>(clientRemarkKeys.detail(remark.id), remark);
  queryClient.invalidateQueries({ queryKey: clientRemarkKeys.all });
}

/** Leaves a remark on an item the caller can see. */
export const useCreateClientRemark = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateClientRemarkRequest) => clientRemarksService.create(dto),
    onSuccess: (remark) => settle(queryClient, remark),
    onError: (error) => logger.error('Failed to leave client remark:', error),
  });
};

/** Resolves an open remark with a note, which lifts the hold on its item. */
export const useResolveClientRemark = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: ResolveClientRemarkRequest }) =>
      clientRemarksService.resolve(id, dto),
    onSuccess: (remark) => settle(queryClient, remark),
    onError: (error) => logger.error('Failed to resolve client remark:', error),
  });
};

/**
 * Turns the hold an open remark puts on its item on or off. The stored value
 * is written straight into the cache, so the toggle reflects it without a
 * refetch.
 */
export const useSetClientRemarksSetting = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: ClientRemarksSettingUpdateRequest }) =>
      clientRemarksService.setSetting(id, data),
    onSuccess: (stored) => {
      queryClient.setQueryData(clientRemarkKeys.setting(stored.organizationId), stored);
      queryClient.invalidateQueries({ queryKey: clientRemarkKeys.all });
    },
  });
};
