/**
 * TanStack Query key factory for the Organization domain.
 *
 * Key shapes:
 * - `['organizations']` — namespace root; used both as an invalidation prefix
 *   and as the list query key for `useOrganizations` (preserves data prefetched
 *   at auth bootstrap — see `useOrganizations` for details).
 * - `['organizations', 'list']` — explicit list key; reserved for future
 *   paginated or filtered list queries.
 * - `['organizations', 'summary']` — the organizations without their
 *   contents (`useOrganizationSummaries`). Sits under the root so every
 *   `organizationKeys.all` invalidation reaches it.
 * - `['organizations', 'detail', id]` — single organization detail.
 * - `['organizations', 'detail', id, 'dataset-consent']` — the organization's
 *   dataset-consent flag.
 * - `['organizations', 'detail', id, 'document-numbering']` — the
 *   organization's document numbering prefix and month flag.
 *
 * @see {@link useOrganizations}
 * @see {@link useOrganizationSummaries}
 * @see {@link useOrganization}
 */
export const organizationKeys = {
  all: ['organizations'] as const,
  lists: () => [...organizationKeys.all, 'list'] as const,
  summaries: () => [...organizationKeys.all, 'summary'] as const,
  detail: (id: number) => [...organizationKeys.all, 'detail', id] as const,
  datasetConsent: (id: number) =>
    [...organizationKeys.detail(id), 'dataset-consent'] as const,
  documentNumbering: (id: number) =>
    [...organizationKeys.detail(id), 'document-numbering'] as const,
};
