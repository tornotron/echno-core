/**
 * @module safe-parse
 *
 * One place for the "parse a response body or fail with a 422" step the
 * service clients repeat.
 */
import { ApiError } from '../api/api-client';
import { logger } from '../logger';

/**
 * Runs a parser over a response body, turning a parse failure into a 422
 * {@link ApiError} so callers see one error type for every failed read.
 *
 * @param data - The response body.
 * @param parse - The domain parser.
 * @param what - What the body is, for the log line and the error message.
 * @returns The parsed value.
 * @throws {ApiError} With status 422 when the parser throws.
 */
export function safeParse<T>(
  data: unknown,
  parse: (json: unknown) => T,
  what: string
): T {
  try {
    return parse(data);
  } catch (error) {
    logger.error(`Failed to parse ${what}:`, error);
    throw new ApiError(`Failed to process ${what}. Please try again.`, 422);
  }
}
