/**
 * @module use-document-numbering
 *
 * Query and mutation hooks for the organization's document numbering (org
 * admin only on the backend; other callers receive a 403).
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { organizationService } from '../../services/organization-service';
import { DocumentNumberingUpdateRequest } from '../../types/organization/organization-document-numbering';
import { shouldRetry } from '../../lib/query/retry';
import { standardQueryOptions } from '../../lib/query/options';
import { organizationKeys } from './keys';

/**
 * Reads the organization's document numbering.
 *
 * Uses the **standard** query profile. Disabled until `id` is truthy and
 * while `enabled` is false, so a screen can skip the request for callers the
 * backend would refuse.
 *
 * @param id - Surrogate ID of the organization.
 * @param enabled - Extra gate, defaults to true.
 * @returns A TanStack `UseQueryResult` wrapping the document numbering settings.
 */
export function useDocumentNumbering(id: number, enabled = true) {
  return useQuery({
    queryKey: organizationKeys.documentNumbering(id),
    queryFn: () => organizationService.getDocumentNumbering(id),
    enabled: !!id && enabled,
    ...standardQueryOptions,
    retry: shouldRetry,
  });
}

/**
 * Sets the organization's prefix and month flag.
 *
 * On success any read in flight is cancelled and the stored settings, with
 * the backend's own examples, are written straight into the query cache, so
 * the form shows what was saved without a refetch.
 *
 * @returns A TanStack `UseMutationResult` where the mutate function accepts
 *   `{ id: number; data: DocumentNumberingUpdateRequest }`.
 */
export function useSetDocumentNumbering() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: DocumentNumberingUpdateRequest }) =>
      organizationService.setDocumentNumbering(id, data),
    onSuccess: async (stored) => {
      const queryKey = organizationKeys.documentNumbering(stored.organizationId);
      // A read already in flight carries the settings from before the save;
      // stopped first, so it cannot land on top of what was stored.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, stored);
    },
  });
}
