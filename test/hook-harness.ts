/**
 * Harness for rendering React Query hooks under `bun test`.
 *
 * The DOM is registered per test file and removed again afterwards: happy-dom
 * replaces `URL`, `fetch` and friends, and the API client tests need the
 * runtime's own.
 */
import { afterAll, afterEach, beforeAll, expect, mock, spyOn, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { ApiError } from '../src/lib/api/api-client';

const clients: QueryClient[] = [];

export function useHookHarness(): void {
  beforeAll(() => {
    GlobalRegistrator.register();
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  });
  afterEach(() => {
    cleanup();
    for (const client of clients.splice(0)) client.clear();
    mock.restore();
  });
  afterAll(async () => {
    // Let React's scheduler finish before `window` goes away.
    await new Promise((resolve) => setTimeout(resolve, 10));
    await GlobalRegistrator.unregister();
  });
}

export function newClient(): QueryClient {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return client;
}

export function render<T>(hook: () => T, client: QueryClient = newClient()) {
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  return { client, ...renderHook(hook, { wrapper }) };
}

/** A refusal no retry policy repeats. */
export const refusal = () => new ApiError('Refused', 403);

/** Replaces one service method. `value` is what it resolves to. */
export function stub(service: object, method: string, value?: unknown) {
  return spyOn(service as Record<string, (...args: unknown[]) => Promise<unknown>>, method).mockImplementation(
    async () => value
  );
}

export function stubFailure(service: object, method: string, error: Error) {
  return spyOn(service as Record<string, (...args: unknown[]) => Promise<unknown>>, method).mockImplementation(
    async () => {
      throw error;
    }
  );
}

export type QueryCase = {
  name: string;
  use: () => { data: unknown; error: unknown };
  service: object;
  method: string;
  key: QueryKey;
  args?: unknown[];
  /** Calls whose arguments must hold the query back. */
  off?: Array<() => unknown>;
};

/** Key, service call, data, error passthrough and enabled conditions. */
export function describeQueries(cases: QueryCase[]): void {
  for (const c of cases) {
    test(`${c.name} reads under its key and passes the answer through`, async () => {
      const answer = { from: c.name };
      const call = stub(c.service, c.method, answer);
      const { result, client } = render(c.use);

      await waitFor(() => expect(result.current.data).toEqual(answer));
      expect(client.getQueryData<unknown>(c.key)).toEqual(answer);
      expect(call.mock.calls).toEqual([c.args ?? []]);
    });

    test(`${c.name} hands the service error to the caller`, async () => {
      const error = refusal();
      stubFailure(c.service, c.method, error);
      const { result } = render(c.use);

      await waitFor(() => expect(result.current.error).toBe(error));
    });

    if (c.off) {
      test(`${c.name} waits until its arguments are there`, async () => {
        const call = stub(c.service, c.method, {});
        for (const use of c.off!) {
          const { client } = render(use);
          expect(client.isFetching()).toBe(0);
        }
        expect(call).not.toHaveBeenCalled();
      });
    }
  }
}

export type Keys = Record<string, QueryKey>;

/** Puts an entry under every key, so that invalidation shows on each. */
export function seed(client: QueryClient, keys: Keys, value: unknown = 'seeded'): void {
  for (const key of Object.values(keys)) client.setQueryData(key, value);
}

/** Labels of the seeded entries that are now marked stale. */
export function invalidated(client: QueryClient, keys: Keys): string[] {
  return Object.entries(keys)
    .filter(([, key]) => client.getQueryState(key)?.isInvalidated)
    .map(([label]) => label)
    .sort();
}

export async function mutate(
  use: () => { mutateAsync: (variables: any) => Promise<unknown> },
  variables: unknown,
  client: QueryClient = newClient()
): Promise<unknown> {
  const { result } = render(use, client);
  let answer: unknown;
  await act(async () => {
    answer = await result.current.mutateAsync(variables);
  });
  return answer;
}

export type MutationCase = {
  name: string;
  use: () => { mutateAsync: (variables: any) => Promise<unknown> };
  service: object;
  method: string;
  variables: unknown;
  args: unknown[];
  answer?: unknown;
  stale: string[];
};

/** Service call, the exact set of entries invalidated, and error passthrough. */
export function describeMutations(keys: Keys, cases: MutationCase[]): void {
  for (const c of cases) {
    test(`${c.name} calls the service and invalidates what it changed`, async () => {
      const call = stub(c.service, c.method, c.answer ?? { id: 1 });
      const client = newClient();
      seed(client, keys);

      await mutate(c.use, c.variables, client);

      expect(call.mock.calls).toEqual([c.args]);
      expect(invalidated(client, keys)).toEqual([...c.stale].sort());
    });

    test(`${c.name} rejects with the service error and leaves the cache alone`, async () => {
      const error = refusal();
      stubFailure(c.service, c.method, error);
      const client = newClient();
      seed(client, keys);

      await expect(mutate(c.use, c.variables, client)).rejects.toBe(error);
      expect(invalidated(client, keys)).toEqual([]);
      for (const key of Object.values(keys)) expect(client.getQueryData<unknown>(key)).toBe('seeded');
    });
  }
}
