/**
 * @module earned-leave-service
 *
 * Typed client for `/earned-leave/web`: the organization's Earned Leave
 * rules, the monthly accrual by days worked, and encashment requests.
 *
 * Settings are read by anyone who reads leave and saved by whoever maintains
 * leave policies. An employee asks to encash their own Earned Leave; whoever
 * may adjust leave balances approves or rejects, and approval takes the days
 * off the balance. The payment itself happens outside Echno.
 *
 * Parse failures are logged and rethrown as {@link ApiError} with status
 * `422`; every method also throws {@link ApiError} on a non-2xx response.
 */

import { api, ApiError } from '../lib/api/api-client';
import { logger } from '../lib/logger';
import { parsePage, type PageOf } from '../lib/utils/page';
import {
  CreateLeaveEncashmentRequest,
  EarnedLeaveAccrual,
  EarnedLeaveAccrualRun,
  EarnedLeaveSettings,
  EncashmentStatus,
  LeaveEncashment,
  LeaveEncashmentDecision,
  UpdateEarnedLeaveSettingsRequest,
  createLeaveEncashmentToJson,
  leaveEncashmentDecisionToJson,
  parseEarnedLeaveAccrual,
  parseEarnedLeaveAccrualRun,
  parseEarnedLeaveSettings,
  parseLeaveEncashment,
  updateEarnedLeaveSettingsToJson,
} from '../types/leave';

const BASE = '/earned-leave/web';

function parsed<T>(what: string, parse: () => T): T {
  try {
    return parse();
  } catch (error) {
    logger.error(`Failed to parse ${what}:`, error);
    throw new ApiError(`Failed to process ${what}. Please try again.`, 422);
  }
}

function page<T>(
  what: string,
  data: unknown,
  parseRow: (row: unknown) => T,
  pageNo: number,
  pageSize: number
): PageOf<T> {
  return parsed(what, () =>
    parsePage(data, (rows) => rows.map(parseRow), { page: pageNo, size: pageSize })
  );
}

export const earnedLeaveService = {
  /** The organization's Earned Leave rules, or the defaults if it never saved its own. */
  async getSettings(): Promise<EarnedLeaveSettings> {
    const data = await api.get<unknown>(`${BASE}/settings`);
    return parsed('Earned Leave settings', () => parseEarnedLeaveSettings(data));
  },

  /**
   * Saves the rules whole. The server answers 400 when they fail validation
   * (for instance accrual or encashment on with no policy chosen) and 404
   * for an unknown policy.
   */
  async updateSettings(dto: UpdateEarnedLeaveSettingsRequest): Promise<EarnedLeaveSettings> {
    const data = await api.put<unknown>(
      `${BASE}/settings`,
      updateEarnedLeaveSettingsToJson(dto)
    );
    return parsed('Earned Leave settings', () => parseEarnedLeaveSettings(data));
  },

  /** One page of an employee's accrual months, newest first. */
  async getAccruals(
    employeeId: number,
    pageNo = 0,
    pageSize = 12
  ): Promise<PageOf<EarnedLeaveAccrual>> {
    const data = await api.get<unknown>(`${BASE}/accruals`, {
      employeeId,
      pageNo,
      pageSize,
    });
    return page('Earned Leave accruals', data, parseEarnedLeaveAccrual, pageNo, pageSize);
  },

  /** Posts every closed month not yet accrued, as the daily job does. Running it again credits nothing. */
  async runAccrual(): Promise<EarnedLeaveAccrualRun> {
    const data = await api.post<unknown>(`${BASE}/accruals/run`);
    return parsed('Earned Leave accrual run', () => parseEarnedLeaveAccrualRun(data));
  },

  /**
   * Asks to encash Earned Leave days. The server answers 400 when encashment
   * is off, the balance is under the threshold, the days are not allowed, or
   * another request is pending.
   */
  async requestEncashment(dto: CreateLeaveEncashmentRequest): Promise<LeaveEncashment> {
    const data = await api.post<unknown>(
      `${BASE}/encashments`,
      createLeaveEncashmentToJson(dto)
    );
    return parsed('encashment request', () => parseLeaveEncashment(data));
  },

  /** One page of an employee's encashment requests, newest first. */
  async getEmployeeEncashments(
    employeeId: number,
    pageNo = 0,
    pageSize = 10
  ): Promise<PageOf<LeaveEncashment>> {
    const data = await api.get<unknown>(`${BASE}/encashments`, {
      employeeId,
      pageNo,
      pageSize,
    });
    return page('encashment requests', data, parseLeaveEncashment, pageNo, pageSize);
  },

  /** One page of the organization's encashment requests, optionally of one status. The approvers' queue. */
  async getEncashmentQueue(
    status?: EncashmentStatus,
    pageNo = 0,
    pageSize = 10
  ): Promise<PageOf<LeaveEncashment>> {
    const params: Record<string, string | number> = { pageNo, pageSize };
    if (status) params.status = status;
    const data = await api.get<unknown>(`${BASE}/encashments/queue`, params);
    return page('encashment requests', data, parseLeaveEncashment, pageNo, pageSize);
  },

  /** One encashment request by id. */
  async getEncashment(id: string): Promise<LeaveEncashment> {
    const data = await api.get<unknown>(`${BASE}/encashments/${encodeURIComponent(id)}`);
    return parsed('encashment request', () => parseLeaveEncashment(data));
  },

  /**
   * Approves a pending request: the days come off the Earned Leave balance.
   * Nothing is posted to payroll. Nobody approves their own request.
   */
  async approveEncashment(id: string, dto?: LeaveEncashmentDecision): Promise<LeaveEncashment> {
    const data = await api.post<unknown>(
      `${BASE}/encashments/${encodeURIComponent(id)}/approve`,
      leaveEncashmentDecisionToJson(dto)
    );
    return parsed('encashment request', () => parseLeaveEncashment(data));
  },

  /** Rejects a pending request. The balance is not touched. */
  async rejectEncashment(id: string, dto?: LeaveEncashmentDecision): Promise<LeaveEncashment> {
    const data = await api.post<unknown>(
      `${BASE}/encashments/${encodeURIComponent(id)}/reject`,
      leaveEncashmentDecisionToJson(dto)
    );
    return parsed('encashment request', () => parseLeaveEncashment(data));
  },

  /** Withdraws a pending request. */
  async cancelEncashment(id: string, dto?: LeaveEncashmentDecision): Promise<LeaveEncashment> {
    const data = await api.post<unknown>(
      `${BASE}/encashments/${encodeURIComponent(id)}/cancel`,
      leaveEncashmentDecisionToJson(dto)
    );
    return parsed('encashment request', () => parseLeaveEncashment(data));
  },
};
