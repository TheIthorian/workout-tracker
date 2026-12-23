import axios, { AxiosError, type AxiosInstance, type AxiosRequestConfig, type AxiosResponse } from 'axios';
import { toast } from '@/hooks/use-toast';
import type { ProblemDetails } from '@/models/error';
import { getApiBaseUrl } from './api-base-url';
import { retryDelayFor } from './request-retry';
import { buildAuthPath } from './return-url';
import { WakingNotice, type Notice } from './waking-notice';

declare module 'axios' {
    interface AxiosRequestConfig {
        /** The 1-based attempt this request is, so a retry knows how many came before it. */
        attempt?: number;
    }
}

const API_BASE = getApiBaseUrl();

/** Room for a cold start on top of a slow handler, without leaving a dead connection spinning forever. */
const REQUEST_TIMEOUT_MS = 120_000;

/** Photos go up over gym wifi, so an upload gets longer than a plain request. */
const UPLOAD_TIMEOUT_MS = 300_000;

/** Axios codes for a request that was given up on rather than refused, so repeating it only doubles the wait. */
const ABANDONED_CODES = new Set<string | undefined>([AxiosError.ECONNABORTED, AxiosError.ETIMEDOUT]);

/** Routes a signed-out visitor may legitimately be on, so a 401 there must not bounce them again. */
const PUBLIC_PATHS = ['/login', '/register'];

/** A transport- or platform-level failure, which carries a bare `error` string rather than a problem body. */
type PlatformError = {
    error: string;
};

/**
 * The cookie-session HTTP client for this SPA.
 *
 * Distinct from `@app/api-client`, which is the bearer-token client `apps/mcp` uses: this one
 * sends the session cookie with every request and redirects to sign-in on a 401, neither of which
 * makes sense for a server-to-server caller.
 */
class AppHttpClient {
    private axiosInstance: AxiosInstance;
    private readonly wakingNotice = new WakingNotice(showWakingNotice);

    constructor() {
        this.axiosInstance = axios.create({
            // In dev, default to same-origin + Vite proxy (see vite.config.ts). Override with VITE_API_BASE_URL.
            baseURL: API_BASE,
            withCredentials: true,
            timeout: REQUEST_TIMEOUT_MS,
            headers: { 'Content-Type': 'application/json' },
        });

        this.setupInterceptors();
    }

    async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
        const response = await this.axiosInstance.get<T>(url, config);
        return response.data;
    }

    async post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
        const response = await this.axiosInstance.post<T>(url, data, config);
        return response.data;
    }

    async postFormData<T>(url: string, data: FormData): Promise<T> {
        const response = await this.axiosInstance.post<T>(url, data, { timeout: UPLOAD_TIMEOUT_MS });
        return response.data;
    }

    async put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
        const response = await this.axiosInstance.put<T>(url, data, config);
        return response.data;
    }

    async patch<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
        const response = await this.axiosInstance.patch<T>(url, data, config);
        return response.data;
    }

    async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
        const response = await this.axiosInstance.delete<T>(url, config);
        return response.data;
    }

    private setupInterceptors(): void {
        this.axiosInstance.interceptors.request.use((config) => {
            // The browser must set the multipart boundary itself, so the JSON default has to go.
            if (config.data instanceof FormData && config.headers) {
                const headers = config.headers;
                if (typeof headers.delete === 'function') {
                    headers.delete('Content-Type');
                } else {
                    delete (headers as Record<string, unknown>)['Content-Type'];
                }
            }
            return config;
        });

        this.axiosInstance.interceptors.response.use(
            (response) => response,
            async (error: AxiosError<ProblemDetails> | AxiosError<PlatformError>) => {
                const retried = await this.retryIfWaking(error);
                if (retried) return retried;

                if (error.response?.status === 401) {
                    this.handleUnauthorizedError(error);
                    return Promise.reject(error);
                }

                handleAxiosError(error);
                return Promise.reject(error);
            },
        );
    }

    /**
     * Replays a request the API could not answer yet - it, or the database it wakes on first use,
     * was asleep - so the visitor sees that it is starting rather than an error toast.
     */
    private async retryIfWaking(error: AxiosError): Promise<AxiosResponse | undefined> {
        const config = error.config;
        if (!config || axios.isCancel(error) || ABANDONED_CODES.has(error.code)) return undefined;
        // Offline, there is no server to wait for.
        if (!error.response && !navigator.onLine) return undefined;

        const attempt = config.attempt ?? 1;
        const delay = retryDelayFor({ method: config.method, status: error.response?.status, attempt });
        if (delay === null) return undefined;

        // Later attempts run inside the first one's await, so it alone owns the notice.
        const isFirstRetry = attempt === 1;
        if (isFirstRetry) this.wakingNotice.begin();

        try {
            await new Promise((resolve) => setTimeout(resolve, delay));

            return await this.axiosInstance.request({ ...config, attempt: attempt + 1 });
        } finally {
            if (isFirstRetry) this.wakingNotice.end();
        }
    }

    private handleUnauthorizedError(error: AxiosError<ProblemDetails> | AxiosError<PlatformError>): void {
        // Session discovery is expected to return 401 for a signed-out visitor.
        if (error.config?.url === '/api/v1/me') return;
        const pathname = window.location.pathname;

        if (!PUBLIC_PATHS.some((path) => pathname.startsWith(path))) {
            // Keep the page the visitor asked for so they land back on it after signing in.
            window.location.href = buildAuthPath('/login', `${pathname}${window.location.search}`);
            return;
        }

        // Already on a sign-in page, so this 401 is a rejected credential rather than an expired
        // session. A lockout comes back as 429 instead and falls through to handleAxiosError.
        if (isAppException(error) && error.response.data.title === 'Unauthorized') {
            toast({
                title: 'Couldn’t sign in',
                description: 'Check your email and password, then try again.',
                variant: 'destructive',
            });
        }
    }
}

/** Turns any axios failure into a toast, picking the most specific shape the response matches. */
export function handleAxiosError(error: AxiosError<unknown>): void {
    if (isProblemError(error)) {
        const problemDetail = error.response.data;

        if (problemDetail.errors) {
            const errorMessages = Object.values(problemDetail.errors)
                .map((messages) => messages.join(', '))
                .join('\n');

            toast({
                title: problemDetail.title || 'Validation Error',
                description: errorMessages,
                variant: 'destructive',
            });
        } else {
            toast({
                title: problemDetail.title || 'Error',
                description: problemDetail.detail || 'Something went wrong. Try again shortly.',
                variant: 'destructive',
            });
        }
    } else if (!error.response || [502, 503, 504].includes(error.response.status)) {
        toast({
            title: 'Can’t reach the server',
            description: 'Check your connection and try again.',
            variant: 'destructive',
        });
    } else if (isAppException(error)) {
        const errorData = error.response.data;
        toast({
            title: errorData.title ?? 'Error',
            description: errorData.detail ?? undefined,
            variant: 'destructive',
        });
    } else if (isPlatformError(error)) {
        toast({
            title: error.response?.data?.error || error.message || 'Error',
            variant: 'destructive',
        });
    } else {
        toast({
            title: 'Error',
            description: 'Something went wrong. Try again shortly.',
            variant: 'destructive',
        });
    }
}

function showWakingNotice(): Notice {
    return toast({
        title: 'Starting up…',
        description: 'The server was asleep. This can take a few seconds.',
        duration: Infinity,
    });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isProblemError(error: AxiosError<unknown>): error is AxiosError<ProblemDetails> {
    const data = error.response?.data;
    return isPlainObject(data) && 'errors' in data;
}

function isAppException(error: unknown): error is AxiosError<ProblemDetails> & {
    response: { data: ProblemDetails };
} {
    if (!(error instanceof AxiosError) || !('response' in error)) return false;
    const data = error.response?.data;
    return isPlainObject(data) && 'title' in data && 'type' in data;
}

function isPlatformError(error: unknown): error is AxiosError<PlatformError> {
    if (!(error instanceof AxiosError) || error.response?.data === undefined) return false;
    const data = error.response.data;
    return isPlainObject(data) && 'error' in data;
}

export const httpClient = new AppHttpClient();
