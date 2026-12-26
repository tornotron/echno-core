/**
 * @module page
 *
 * Reads the page envelope the backend answers a paged list with.
 *
 * Every paged list endpoint returns the same shape (echno-backend #918):
 * `content`, the zero-based `page`, `size`, `totalElements` and `totalPages`.
 * Older backends wrote Spring Data's `Page` as-is, with the index under
 * `number` and no `page`; the current one still writes `number`, `first` and
 * `last` as deprecated aliases. {@link readPageMeta} reads either, so a
 * service does not have to know which backend it is talking to, and every
 * service reads the envelope the same way.
 */

/** The paging fields of one page, read from the envelope. */
export interface PageMeta {
  /** Zero-based index of this page: `page`, or `number` from an older backend. */
  number: number;
  /** Page size that was applied. */
  size: number;
  /** Rows across every page. */
  totalElements: number;
  /** Pages at this page size. */
  totalPages: number;
  /** Whether a page follows this one. */
  hasMore: boolean;
}

/** One page of parsed rows with its paging fields. */
export interface PageOf<T> extends PageMeta {
  /** The rows on this page. */
  content: T[];
}

/** What to assume for a field the envelope leaves out. */
export interface PageFallback {
  /** The page index that was asked for. Defaults to 0. */
  page?: number;
  /** The page size that was asked for. Defaults to the number of rows. */
  size?: number;
}

function finite(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/**
 * Reads the paging fields of a page envelope.
 *
 * The index is `page`, then `number`, then the index that was asked for.
 * A missing total falls back to the rows in hand, so a page that arrives
 * without totals reads as one complete page. `hasMore` comes from
 * `totalPages`; only when that is missing does it fall back to the
 * deprecated `last` flag.
 *
 * @param raw - The response body. Anything that is not an object reads as
 *   an envelope with no fields.
 * @param count - The number of rows parsed from `content`.
 * @param fallback - The page and size that were asked for.
 * @returns The paging fields.
 */
export function readPageMeta(
  raw: unknown,
  count: number,
  fallback: PageFallback = {}
): PageMeta {
  const body =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const number = finite(body.page) ?? finite(body.number) ?? fallback.page ?? 0;
  const sentTotalPages = finite(body.totalPages);
  const totalPages = sentTotalPages ?? (count > 0 ? 1 : 0);
  return {
    number,
    size: finite(body.size) ?? fallback.size ?? count,
    totalElements: finite(body.totalElements) ?? count,
    totalPages,
    hasMore:
      sentTotalPages !== undefined ? number + 1 < sentTotalPages : body.last === false,
  };
}

/**
 * Parses a page envelope, or a bare array, into rows and paging fields.
 *
 * A bare array is read as the one and only page. Anything else without a
 * `content` array reads as an empty page.
 *
 * @param raw - The response body.
 * @param parseRows - Parses the raw rows; may throw to reject the page.
 * @param fallback - The page and size that were asked for.
 * @returns The parsed rows and the paging fields.
 */
export function parsePage<T>(
  raw: unknown,
  parseRows: (rows: unknown[]) => T[],
  fallback: PageFallback = {}
): PageOf<T> {
  if (Array.isArray(raw)) {
    const content = parseRows(raw);
    return { content, ...readPageMeta(undefined, content.length, fallback) };
  }
  const body = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const content = parseRows(Array.isArray(body.content) ? body.content : []);
  return { content, ...readPageMeta(body, content.length, fallback) };
}
