/**
 * `projectService.getByOrganization` called `/project/web/organization/{id}`,
 * which no controller publishes. The backend scopes projects by the tenant of
 * the session, so the deprecated method reads the tenant's list.
 */
import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { api } from '../lib/api/api-client';
import { projectService } from './project-service';

afterEach(() => {
  (api.get as unknown as { mockRestore?: () => void }).mockRestore?.();
});

describe('listing the projects of an organization', () => {
  test('reads every page of the tenant listing and sends no organization id', async () => {
    const get = spyOn(api, 'get').mockImplementation(
      async (_path, params) =>
        ({
          content: [{ id: Number(params?.pageNo) + 1, name: 'Tower' }],
          totalPages: 2,
          totalElements: 2,
          number: Number(params?.pageNo),
        }) as never
    );

    const projects = await projectService.getByOrganization(7);

    expect(projects.map((p) => p.id)).toEqual([1, 2]);
    expect(get.mock.calls.map((call) => call[0])).toEqual([
      '/project/web/paginated',
      '/project/web/paginated',
    ]);
  });
});
