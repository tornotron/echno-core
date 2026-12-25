import { describe, expect, test } from 'bun:test';
import { parseEmployee } from './employee';

// Boundary validation for the employee parser: structural checks + money coercion
// on salary, instead of passing an any-typed payload straight through.
describe('parseEmployee boundary validation', () => {
  test('parses a valid response and coerces a string salary', () => {
    const employee = parseEmployee({
      id: 1,
      employeeName: 'Ravi',
      organizationId: 5,
      salary: '50000',
    });

    expect(employee.id).toBe(1);
    expect(employee.name).toBe('Ravi');
    expect(employee.organizationId).toBe(5);
    expect(employee.salary).toBe(50000);
  });

  test('rejects a missing id', () => {
    expect(() => parseEmployee({ organizationId: 5 })).toThrow();
  });

  test('rejects a missing organizationId', () => {
    expect(() => parseEmployee({ id: 1 })).toThrow();
  });
});

describe('parseEmployee accessRoles', () => {
  test('reads every role held, across the organization and on a project', () => {
    const employee = parseEmployee({
      id: 1,
      organizationId: 5,
      orgRoles: ['project-manager'],
      accessRoles: [
        { roleId: 'r-1', name: 'Project Manager', projectId: null, projectName: null },
        { roleId: 'r-2', name: 'Site Lead', projectId: 12, projectName: 'Harbour View' },
      ],
    });

    expect(employee.accessRoles).toEqual([
      { roleId: 'r-1', name: 'Project Manager', projectId: undefined, projectName: undefined },
      { roleId: 'r-2', name: 'Site Lead', projectId: 12, projectName: 'Harbour View' },
    ]);
  });

  test('is absent when the backend does not send it', () => {
    expect(parseEmployee({ id: 1, organizationId: 5 }).accessRoles).toBeUndefined();
  });

  test('rejects a role with no id', () => {
    expect(() =>
      parseEmployee({ id: 1, organizationId: 5, accessRoles: [{ name: 'Site Lead' }] })
    ).toThrow();
  });
});
