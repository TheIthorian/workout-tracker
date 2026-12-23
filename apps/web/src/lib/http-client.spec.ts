// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useToast } from '@/hooks/use-toast';
import { httpClient } from './http-client';

type Reply = (config: InternalAxiosRequestConfig) => AxiosResponse;

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

// The API and its database both sleep when idle, so the first tap of a visit lands on a server
// that is still booting.
describe('httpClient while the API is waking', () => {
    it('says the server is starting, then returns the answer and clears the notice', async () => {
        const { adapter } = adapterReplying([status(502), status(503), ok('awake')]);

        const request = httpClient.get<string>('/api/v1/thing', { adapter });
        await vi.advanceTimersByTimeAsync(1_000);

        expect(openToasts()).toEqual(['Starting up…']);

        await vi.runAllTimersAsync();

        await expect(request).resolves.toBe('awake');
        expect(openToasts()).toEqual([]);
    });

    it('outlasts a boot of 20 seconds', async () => {
        const startedAt = Date.now();
        const adapter: AxiosAdapter = async (config) =>
            Date.now() - startedAt < 20_000 ? status(502)(config) : ok('awake')(config);

        const request = httpClient.get<string>('/api/v1/thing', { adapter });
        await vi.runAllTimersAsync();

        await expect(request).resolves.toBe('awake');
    });

    it('replaces the notice with one error when the API never answers', async () => {
        const { adapter } = adapterReplying([status(503)]);

        const request = httpClient.get('/api/v1/thing', { adapter }).catch((error: unknown) => error);
        await vi.runAllTimersAsync();

        expect(await request).toBeInstanceOf(AxiosError);
        expect(openToasts()).toEqual(['Can’t reach the server']);
    });

    it('reports a dropped write in plain words without repeating it', async () => {
        const { adapter, attempts } = adapterReplying([networkError]);

        await httpClient.post('/api/v1/thing', {}, { adapter }).catch(() => undefined);

        expect(attempts()).toBe(1);
        expect(openToasts()).toEqual(['Can’t reach the server']);
    });

    it('fails at once when the device is offline, because waiting wakes nothing', async () => {
        vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
        const { adapter, attempts } = adapterReplying([networkError]);

        await httpClient.get('/api/v1/thing', { adapter }).catch(() => undefined);

        expect(attempts()).toBe(1);
    });

    it('does not repeat a request that already waited out its timeout', async () => {
        const { adapter, attempts } = adapterReplying([
            (config) => {
                throw new AxiosError('timeout', AxiosError.ECONNABORTED, config);
            },
        ]);

        await httpClient.get('/api/v1/thing', { adapter }).catch(() => undefined);

        expect(attempts()).toBe(1);
    });
});

/** Answers each attempt with the next reply, repeating the last one once they run out. */
function adapterReplying(replies: Reply[]): { adapter: AxiosAdapter; attempts: () => number } {
    let count = 0;

    return {
        adapter: async (config) => replies[Math.min(count++, replies.length - 1)](config),
        attempts: () => count,
    };
}

function ok(data: string): Reply {
    return (config) => ({ data, status: 200, statusText: 'OK', headers: {}, config });
}

function status(code: number): Reply {
    return (config) => {
        const response = { data: '', status: code, statusText: '', headers: {}, config };
        throw new AxiosError(`Request failed with ${code}`, AxiosError.ERR_BAD_RESPONSE, config, null, response);
    };
}

function networkError(config: InternalAxiosRequestConfig): never {
    throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
}

function openToasts(): unknown[] {
    const { result, unmount } = renderHook(() => useToast());
    const titles = result.current.toasts.filter((toast) => toast.open).map((toast) => toast.title);
    unmount();

    return titles;
}
