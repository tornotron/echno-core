/**
 * @module indents-keys
 *
 * TanStack Query key factory for the indents domain.
 *
 * Key shapes:
 * - `['indents']` — namespace root, invalidation prefix only; never used
 *   as a query key directly.
 * - `['indents', 'list']` — the unpaginated indent list, consumed by
 *   {@link useIndents}.
 * - `['indents', 'detail', id]` — a single indent by ID, consumed by
 *   {@link useIndent}. The detail cache is the source of truth for
 *   embedded `items`; line-item mutations patch this entry.
 * - `['indents', 'paginated', { pageNo, pageSize }]` — paginated list,
 *   consumed by {@link useIndentsPaginated}.
 * - `['indents', 'summary', { pageNo, pageSize }]` — one page of
 *   `IndentSummary` rows, consumed by {@link useIndentSummaries}.
 *   Page-shaped, not `Indent[]`, so the list predicate skips it and the
 *   mutations invalidate it instead.
 *
 * The mutation file's `isIndentListCache` predicate matches every
 * `Indent[]` list cache (`list`, `paginated`) but excludes `detail`,
 * `summary` and the `items` sub-namespace (which belongs to the
 * indent-items module — see {@link indentItemKeys}).
 */

export const indentsKeys = {
  /** Invalidation prefix only — pass to `invalidateQueries` to wipe every cache entry under the namespace. */
  all: ['indents'] as const,

  /** Invalidation prefix for every indent count read. */
  figures: () => [...indentsKeys.all, 'figures'] as const,

  /** Query key for the indent counts under one set of filters. */
  stats: (params: object) => [...indentsKeys.figures(), params] as const,

  /** Query key for the unpaginated indent list. */
  lists: () => [...indentsKeys.all, 'list'] as const,

  /** Query key for a single indent by ID (carries the embedded `items` array). */
  detail: (id: number) => [...indentsKeys.all, 'detail', id] as const,

  /** Query key for a paginated indent list. */
  paginated: (pageNo: number, pageSize: number) =>
    [...indentsKeys.all, 'paginated', { pageNo, pageSize }] as const,

  /** Invalidation prefix for every indent summary page. */
  summaries: () => [...indentsKeys.all, 'summary'] as const,

  /** Query key for one page of indent summaries. */
  summary: (pageNo: number, pageSize: number) =>
    [...indentsKeys.summaries(), { pageNo, pageSize }] as const,

  /** Query key for every indent summary row; under `summaries()`. */
  allSummaries: () => [...indentsKeys.summaries(), 'all'] as const,
};
