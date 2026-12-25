/**
 * @module use-email-change-requests-mutations
 *
 * Mutation hooks for sign-in email change requests. Each invalidates the
 * domain prefix on success, so the caller's own list and every admin page
 * refetch together.
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { emailChangeRequestsService } from '../../services/email-change-requests-service';
import { emailChangeRequestsKeys } from './keys';

function useInvalidateEmailChangeRequests() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: emailChangeRequestsKeys.all });
}

/** Asks to sign in with a different address. Mutate with the new address. */
export function useRequestEmailChange() {
  const invalidate = useInvalidateEmailChangeRequests();
  return useMutation({
    mutationFn: (newEmail: string) => emailChangeRequestsService.request(newEmail),
    onSuccess: invalidate,
  });
}

/** Withdraws the caller's own pending request. Mutate with the request id. */
export function useCancelEmailChange() {
  const invalidate = useInvalidateEmailChangeRequests();
  return useMutation({
    mutationFn: (id: string) => emailChangeRequestsService.cancel(id),
    onSuccess: invalidate,
  });
}

/** Approves a request (System Admin). Mutate with the request id. */
export function useApproveEmailChange() {
  const invalidate = useInvalidateEmailChangeRequests();
  return useMutation({
    mutationFn: (id: string) => emailChangeRequestsService.approve(id),
    onSuccess: invalidate,
  });
}

/** Rejects a request (System Admin). Mutate with the id and an optional reason. */
export function useRejectEmailChange() {
  const invalidate = useInvalidateEmailChangeRequests();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => emailChangeRequestsService.reject(id, reason),
    onSuccess: invalidate,
  });
}
