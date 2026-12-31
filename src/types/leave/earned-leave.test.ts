import { describe, expect, test } from 'bun:test';
import {
  EncashmentStatus,
  TransactionType,
  createLeaveEncashmentToJson,
  getEncashmentEligibility,
  getEncashmentStatusLabel,
  leaveEncashmentDecisionToJson,
  parseEarnedLeaveAccrual,
  parseEarnedLeaveAccrualRun,
  parseEarnedLeaveSettings,
  parseLeaveEncashment,
  parseLeaveTransaction,
  updateEarnedLeaveSettingsToJson,
  type EarnedLeaveSettings,
} from './index';

const id = '0b6f1c9e-4d0a-4c1e-9f3a-2f6d8a1b7c55';

const settingsDto = {
  leavePolicyId: 3,
  leavePolicyName: 'Earned Leave',
  accrualEnabled: true,
  accrualDays: 0.5,
  accrualPerDaysWorked: 20,
  accrualFrom: '2027-01-01',
  encashmentEnabled: true,
  encashmentThreshold: 36,
  encashmentMaxDaysPerRequest: 10,
};

const encashmentDto = {
  id,
  employeeId: 18,
  employeeName: 'Asha Menon',
  leavePolicyId: 3,
  leavePolicyName: 'Earned Leave',
  days: 10,
  balanceAtRequest: 38.5,
  status: 'PENDING',
  note: 'Festival',
  requestedById: 18,
  requestedAt: '2027-02-03T10:00:00',
  decidedById: null,
  decidedAt: null,
  decisionNote: null,
  leaveTransactionId: null,
};

describe('parseEarnedLeaveSettings', () => {
  test('reads every field the server sends', () => {
    expect(parseEarnedLeaveSettings(settingsDto)).toEqual({ ...settingsDto });
  });

  test('reads the defaults of an organization that never saved its own', () => {
    expect(
      parseEarnedLeaveSettings({
        leavePolicyId: null,
        leavePolicyName: null,
        accrualEnabled: false,
        accrualDays: 0.5,
        accrualPerDaysWorked: 20,
        accrualFrom: null,
        encashmentEnabled: false,
        encashmentThreshold: 36,
        encashmentMaxDaysPerRequest: null,
      })
    ).toEqual({
      leavePolicyId: undefined,
      leavePolicyName: undefined,
      accrualEnabled: false,
      accrualDays: 0.5,
      accrualPerDaysWorked: 20,
      accrualFrom: undefined,
      encashmentEnabled: false,
      encashmentThreshold: 36,
      encashmentMaxDaysPerRequest: undefined,
    });
  });

  test('never reads a zero block, so a rate cannot divide by zero', () => {
    expect(parseEarnedLeaveSettings({}).accrualPerDaysWorked).toBe(1);
  });
});

describe('updateEarnedLeaveSettingsToJson', () => {
  test('sends the rules whole, with an unset policy and cap as null', () => {
    expect(
      updateEarnedLeaveSettingsToJson({
        accrualEnabled: false,
        accrualDays: 0.5,
        accrualPerDaysWorked: 20,
        encashmentEnabled: false,
        encashmentThreshold: 36,
      })
    ).toEqual({
      leavePolicyId: null,
      accrualEnabled: false,
      accrualDays: 0.5,
      accrualPerDaysWorked: 20,
      encashmentEnabled: false,
      encashmentThreshold: 36,
      encashmentMaxDaysPerRequest: null,
    });
  });

  test('never sends the server-owned accrual start month', () => {
    const body = updateEarnedLeaveSettingsToJson({ ...settingsDto });
    expect(body).not.toHaveProperty('accrualFrom');
    expect(body).not.toHaveProperty('leavePolicyName');
    expect(body.encashmentMaxDaysPerRequest).toBe(10);
  });
});

describe('parseEarnedLeaveAccrual', () => {
  test('reads one month', () => {
    const month = parseEarnedLeaveAccrual({
      id,
      employeeId: 18,
      leavePolicyId: 3,
      periodYear: 2027,
      periodMonth: 1,
      daysWorked: 21.5,
      accrualDays: 0.5,
      accrualPerDaysWorked: 20,
      daysCredited: 0.5,
      createdAt: '2027-02-01T00:30:00',
    });
    expect(month).toMatchObject({ id, employeeId: 18, periodMonth: 1, daysWorked: 21.5, daysCredited: 0.5 });
    expect(month.createdAt).toBeInstanceOf(Date);
  });

  test('refuses a month without an employee', () => {
    expect(() =>
      parseEarnedLeaveAccrual({ id, leavePolicyId: 3, periodYear: 2027, periodMonth: 1 })
    ).toThrow();
  });
});

describe('parseEarnedLeaveAccrualRun', () => {
  test('reads the months posted, zero when absent', () => {
    expect(parseEarnedLeaveAccrualRun({ monthsPosted: 12 })).toEqual({ monthsPosted: 12 });
    expect(parseEarnedLeaveAccrualRun({})).toEqual({ monthsPosted: 0 });
  });
});

describe('parseLeaveEncashment', () => {
  test('reads a pending request with its UUID id', () => {
    const request = parseLeaveEncashment(encashmentDto);
    expect(request).toMatchObject({
      id,
      employeeId: 18,
      employeeName: 'Asha Menon',
      days: 10,
      balanceAtRequest: 38.5,
      status: EncashmentStatus.PENDING,
      note: 'Festival',
      decidedById: undefined,
      leaveTransactionId: undefined,
    });
    expect(request.requestedAt).toBeInstanceOf(Date);
    expect(request.decidedAt).toBeUndefined();
  });

  test('reads an approval with its ledger row', () => {
    const request = parseLeaveEncashment({
      ...encashmentDto,
      status: 'APPROVED',
      decidedById: 2,
      decidedAt: '2027-02-04T09:00:00',
      decisionNote: 'Paid with February salary',
      leaveTransactionId: 512,
    });
    expect(request.status).toBe(EncashmentStatus.APPROVED);
    expect(request.leaveTransactionId).toBe(512);
    expect(request.decisionNote).toBe('Paid with February salary');
  });

  test('reads a status it does not know as pending', () => {
    expect(parseLeaveEncashment({ ...encashmentDto, status: 'ARCHIVED' }).status).toBe(
      EncashmentStatus.PENDING
    );
  });
});

describe('encashment payloads', () => {
  test('a request leaves a blank note out', () => {
    expect(createLeaveEncashmentToJson({ employeeId: 18, days: 2.5, note: '  ' })).toEqual({
      employeeId: 18,
      days: 2.5,
    });
    expect(createLeaveEncashmentToJson({ employeeId: 18, days: 2.5, note: ' ok ' })).toEqual({
      employeeId: 18,
      days: 2.5,
      note: 'ok',
    });
  });

  test('a decision sends its note, or an empty body', () => {
    expect(leaveEncashmentDecisionToJson({ note: 'Fine' })).toEqual({ note: 'Fine' });
    expect(leaveEncashmentDecisionToJson({ note: '' })).toEqual({});
    expect(leaveEncashmentDecisionToJson()).toEqual({});
  });

  test('every status has a label', () => {
    expect(Object.values(EncashmentStatus).map(getEncashmentStatusLabel)).toEqual([
      'Pending',
      'Approved',
      'Rejected',
      'Cancelled',
    ]);
  });
});

describe('getEncashmentEligibility', () => {
  const settings = parseEarnedLeaveSettings(settingsDto) as EarnedLeaveSettings;

  test('allows a request once the balance reaches the threshold, up to the cap', () => {
    expect(getEncashmentEligibility(settings, 38.5)).toEqual({ eligible: true, shortBy: 0, maxDays: 10 });
  });

  test('without a cap allows up to the balance, in half days', () => {
    const uncapped = { ...settings, encashmentMaxDaysPerRequest: undefined };
    expect(getEncashmentEligibility(uncapped, 37.7).maxDays).toBe(37.5);
  });

  test('caps the days at the balance pending leave does not hold', () => {
    const uncapped = { ...settings, encashmentMaxDaysPerRequest: undefined };
    expect(getEncashmentEligibility(uncapped, 40, false, 37).maxDays).toBe(37);
  });

  test('refuses when encashment is off', () => {
    const off = getEncashmentEligibility({ ...settings, encashmentEnabled: false }, 40);
    expect(off.eligible).toBe(false);
    expect(off.reason).toContain('does not allow');
  });

  test('refuses when no policy is set up as Earned Leave', () => {
    const none = getEncashmentEligibility({ ...settings, leavePolicyId: undefined }, 40);
    expect(none.reason).toContain('No leave policy');
  });

  test('refuses under the threshold and says by how much', () => {
    const short = getEncashmentEligibility(settings, 30);
    expect(short).toMatchObject({ eligible: false, shortBy: 6 });
    expect(short.reason).toContain('36 days');
  });

  test('refuses while another request is pending', () => {
    expect(getEncashmentEligibility(settings, 40, true).reason).toContain('already have a request');
  });

  test('refuses when nothing is left to encash', () => {
    const zero = { ...settings, encashmentThreshold: 0 };
    expect(getEncashmentEligibility(zero, 0.25).reason).toContain('no days left');
  });
});

describe('a ledger with an encashment row', () => {
  test('reads the ENCASHMENT type', () => {
    const row = parseLeaveTransaction({
      id: 512,
      leaveBalanceId: 40,
      transactionType: 'ENCASHMENT',
      days: -10,
      balanceBefore: 38.5,
      balanceAfter: 28.5,
      transactionDate: '2027-02-04T09:00:00',
    });
    expect(row.transactionType).toBe(TransactionType.ENCASHMENT);
    expect(row.days).toBe(-10);
  });
});
