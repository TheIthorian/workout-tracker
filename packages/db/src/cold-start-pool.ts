import { setTimeout as sleep } from 'node:timers/promises';
import type { Logger } from '@app/logger';
import { Pool, type PoolClient, type PoolConfig } from 'pg';

type ConnectCallback = Parameters<Pool['connect']>[0];

/**
 * Error codes meaning the server is not accepting connections yet, so no query was sent and the
 * connect is safe to retry. `57P03` is Postgres's "the database system is starting up".
 */
const RETRYABLE_CONNECT_CODES = new Set(['ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET', '57P03']);

/** Retries connection failures until a sleeping Postgres instance wakes or the deadline passes. */
export class ColdStartTolerantPool extends Pool {
    private readonly retryTimeoutMs: number;
    private readonly retryIntervalMs: number;
    private readonly logger: Logger | undefined;

    constructor({
        config,
        retryTimeoutMs,
        retryIntervalMs,
        logger,
    }: {
        config: PoolConfig;
        retryTimeoutMs: number;
        retryIntervalMs: number;
        logger?: Logger;
    }) {
        super(config);
        this.retryTimeoutMs = retryTimeoutMs;
        this.retryIntervalMs = retryIntervalMs;
        this.logger = logger;
    }

    /** Connects with retries and returns the pooled client. */
    override connect(): Promise<PoolClient>;
    /** Connects with retries and reports the result through the callback. */
    override connect(callback: ConnectCallback): void;
    override connect(callback?: ConnectCallback): Promise<PoolClient> | void {
        const connecting = this.connectWithRetry();

        if (!callback) {
            return connecting;
        }

        // `Pool.query` checks out through the callback form, so it has to retry too.
        connecting.then(
            (client) => callback(undefined, client, (release) => client.release(release)),
            (error: Error) => callback(error, undefined, () => {}),
        );
    }

    /** Checks out a client with a single attempt, for callers that must report an outage at once. */
    async connectWithoutRetry(): Promise<PoolClient> {
        return await super.connect();
    }

    private async connectWithRetry(): Promise<PoolClient> {
        const deadline = Date.now() + this.retryTimeoutMs;

        for (let attempt = 1; ; attempt++) {
            try {
                return await super.connect();
            } catch (error) {
                if (!isRetryableConnectError(error) || Date.now() + this.retryIntervalMs > deadline) {
                    throw error;
                }

                this.logger?.warn({ err: error, attempt }, 'Database not accepting connections yet, retrying');

                await sleep(this.retryIntervalMs);
            }
        }
    }
}

/** True for an error raised before a connection was established, which leaves nothing half-done. */
export function isRetryableConnectError(error: unknown): boolean {
    if (typeof error !== 'object' || error === null || !('code' in error)) {
        return false;
    }

    return typeof error.code === 'string' && RETRYABLE_CONNECT_CODES.has(error.code);
}
