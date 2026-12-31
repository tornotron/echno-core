/**
 * @module hooks/leave/use-earned-leave
 *
 * Query key factory ({@link earnedLeaveKeys}) and hooks for Earned Leave:
 * the settings, an employee's accrual months, encashment requests, and the
 * approvers' queue.
 *
 * Key shapes, all under `['leave', 'earned-leave']` so that anything that
 * clears the whole leave namespace clears these too:
 * - `[..., 'settings']`: the organization's rules.
 * - `[..., 'accruals', employeeId, { pageNo, pageSize }]`: accrual months.
 * - `[..., 'encashments', 'employee', employeeId, { pageNo, pageSize }]`:
 *   one employee's requests.
 * - `[..., 'encashments', 'queue', { status, pageNo, pageSize }]`: the queue.
 * - `[..., 'encashments', 'detail', id]`: one request.
 *
 * Cache strategy. A request, decision or cancellation changes the request,
 * every list it appears in, and (on approval) the employee's Earned Leave
 * balance and ledger, so each one invalidates the encashment namespace and
 * the leave balances. Saving the settings invalidates the settings; turning
 * accrual on or off also changes how balances accrue from this month, so it
 * invalidates the balances as well. A manual accrual run credits balances
 * and writes accrual months, so it invalidates both.
 */

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { earnedLeaveService } from '../../services/earned-leave-service';
import { logger } from '../../lib/logger';
import type {
  CreateLeaveEncashmentRequest,
  EncashmentStatus,
  LeaveEncashment,
  LeaveEncashmentDecision,
  UpdateEarnedLeaveSettingsRequest,
} from '../../types/leave';
import { leaveKeys } from './use-leave';

export const earnedLeaveKeys = {
  /** Invalidation prefix only. */
  all: [...leaveKeys.all, 'earned-leave'] as const,
  /** The organization's rules. */
  settings: () => [...earnedLeaveKeys.all, 'settings'] as const,
  /** Every accrual list. Invalidation prefix. */
  accruals: () => [...earnedLeaveKeys.all, 'accruals'] as const,
  /** One page of an employee's accrual months. */
  employeeAccruals: (employeeId: number, pageNo = 0, pageSize = 12) =>
    [...earnedLeaveKeys.accruals(), employeeId, { pageNo, pageSize }] as const,
  /** Every encashment entry. Invalidation prefix. */
  encashments: () => [...earnedLeaveKeys.all, 'encashments'] as const,
  /** One page of an employee's requests. */
  employeeEncashments: (employeeId: number, pageNo = 0, pageSize = 10) =>
    [...earnedLeaveKeys.encashments(), 'employee', employeeId, { pageNo, pageSize }] as const,
  /** One page of the queue, optionally of one status. */
  encashmentQueue: (status?: EncashmentStatus, pageNo = 0, pageSize = 10) =>
    [
      ...earnedLeaveKeys.encashments(),
      'queue',
      { status: status ?? null, pageNo, pageSize },
    ] as const,
  /** One request by id. */
  encashment: (id: string) => [...earnedLeaveKeys.encashments(), 'detail', id] as const,
};

// ==================== Queries ====================

/** The organization's Earned Leave rules. */
export const useEarnedLeaveSettings = (enabled = true) =>
  useQuery({
    queryKey: earnedLeaveKeys.settings(),
    queryFn: () => earnedLeaveService.getSettings(),
    enabled,
  });

/** One page of an employee's accrual months; waits for an employee id. */
export const useEarnedLeaveAccruals = (employeeId: number, pageNo = 0, pageSize = 12) =>
  useQuery({
    queryKey: earnedLeaveKeys.employeeAccruals(employeeId, pageNo, pageSize),
    queryFn: () => earnedLeaveService.getAccruals(employeeId, pageNo, pageSize),
    enabled: !!employeeId,
  });

/** One page of an employee's encashment requests; waits for an employee id. */
export const useEmployeeEncashments = (employeeId: number, pageNo = 0, pageSize = 10) =>
  useQuery({
    queryKey: earnedLeaveKeys.employeeEncashments(employeeId, pageNo, pageSize),
    queryFn: () => earnedLeaveService.getEmployeeEncashments(employeeId, pageNo, pageSize),
    enabled: !!employeeId,
  });

/** One page of the organization's encashment requests. */
export const useEncashmentQueue = (
  status?: EncashmentStatus,
  pageNo = 0,
  pageSize = 10,
  enabled = true
) =>
  useQuery({
    queryKey: earnedLeaveKeys.encashmentQueue(status, pageNo, pageSize),
    queryFn: () => earnedLeaveService.getEncashmentQueue(status, pageNo, pageSize),
    enabled,
  });

/** One encashment request; waits for an id. */
export const useEncashment = (id: string) =>
  useQuery({
    queryKey: earnedLeaveKeys.encashment(id),
    queryFn: () => earnedLeaveService.getEncashment(id),
    enabled: !!id,
  });

// ==================== Mutations ====================

function settleEncashment(queryClient: QueryClient, encashment: LeaveEncashment) {
  queryClient.setQueryData(earnedLeaveKeys.encashment(encashment.id), encashment);
  queryClient.invalidateQueries({
    queryKey: earnedLeaveKeys.encashments(),
    predicate: (query) => query.queryKey[3] !== 'detail',
  });
  queryClient.invalidateQueries({ queryKey: leaveKeys.balances() });
}

/** Saves the Earned Leave rules. */
export const useUpdateEarnedLeaveSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: UpdateEarnedLeaveSettingsRequest) => earnedLeaveService.updateSettings(dto),
    onSuccess: (settings) => {
      queryClient.setQueryData(earnedLeaveKeys.settings(), settings);
      queryClient.invalidateQueries({ queryKey: earnedLeaveKeys.settings() });
      queryClient.invalidateQueries({ queryKey: leaveKeys.balances() });
    },
    onError: (error) => logger.error('Failed to save Earned Leave settings:', error),
  });
};

/** Posts every closed month not yet accrued, for the whole organization. */
export const useRunEarnedLeaveAccrual = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => earnedLeaveService.runAccrual(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: earnedLeaveKeys.accruals() });
      queryClient.invalidateQueries({ queryKey: leaveKeys.balances() });
    },
    onError: (error) => logger.error('Failed to run the Earned Leave accrual:', error),
  });
};

/** Asks to encash Earned Leave days. */
export const useRequestEncashment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateLeaveEncashmentRequest) => earnedLeaveService.requestEncashment(dto),
    onSuccess: (encashment) => settleEncashment(queryClient, encashment),
    onError: (error) => logger.error('Failed to request encashment:', error),
  });
};

type Decision = { id: string } & LeaveEncashmentDecision;

/** Approves a pending request; the days come off the balance. */
export const useApproveEncashment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, note }: Decision) => earnedLeaveService.approveEncashment(id, { note }),
    onSuccess: (encashment) => settleEncashment(queryClient, encashment),
    onError: (error) => logger.error('Failed to approve encashment:', error),
  });
};

/** Rejects a pending request. */
export const useRejectEncashment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, note }: Decision) => earnedLeaveService.rejectEncashment(id, { note }),
    onSuccess: (encashment) => settleEncashment(queryClient, encashment),
    onError: (error) => logger.error('Failed to reject encashment:', error),
  });
};

/** Withdraws a pending request. */
export const useCancelEncashment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, note }: Decision) => earnedLeaveService.cancelEncashment(id, { note }),
    onSuccess: (encashment) => settleEncashment(queryClient, encashment),
    onError: (error) => logger.error('Failed to cancel encashment:', error),
  });
};
