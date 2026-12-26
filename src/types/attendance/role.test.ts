import { describe, expect, test } from 'bun:test';

import { AttendanceRole, resolveAttendanceRole } from './role';

describe('what an attendance role may do', () => {
  test.each([
    // isAdmin, isManagerOrAbove, role, canApprove, canManageSettings, canViewAllProjects, canViewTeam, canMark
    [false, false, AttendanceRole.EMPLOYEE, false, false, false, false, false],
    [false, true, AttendanceRole.MANAGER, true, false, false, true, true],
    [true, false, AttendanceRole.ADMIN, true, true, true, true, true],
    [true, true, AttendanceRole.ADMIN, true, true, true, true, true],
  ])(
    'admin=%p manager=%p',
    (isAdmin, isManagerOrAbove, role, canApprove, canManageSettings, canViewAll, canViewTeam, canMark) => {
      expect(
        resolveAttendanceRole({ isAdmin, isManagerOrAbove, isLoading: false })
      ).toMatchObject({
        role,
        canApprove,
        canManageSettings,
        canViewAllProjects: canViewAll,
        canViewTeamAttendance: canViewTeam,
        canMarkAttendance: canMark,
        canViewOwnAttendance: true,
      });
    }
  );

  test('lists every role the member can switch to', () => {
    const { availableRoles } = resolveAttendanceRole({
      isAdmin: true,
      isManagerOrAbove: true,
      isLoading: true,
    });
    expect(availableRoles).toEqual([
      AttendanceRole.EMPLOYEE,
      AttendanceRole.MANAGER,
      AttendanceRole.ADMIN,
    ]);
  });
});
