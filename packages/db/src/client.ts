import { ConfigurationError } from '@app/errors';
import type { Logger } from '@app/logger';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { ColdStartTolerantPool } from './cold-start-pool.js';
import * as schema from './schema/index.js';

/**
 * Everything the database client needs. Always supplied by the caller: this package never reads
 * `process.env`, so the app that owns the environment owns validating it.
 */
export type DbConfig = {
    connectionString: string;
    maxConnections?: number;
    ssl?: boolean;
    /** How long a checkout keeps retrying while the server refuses connections (it may be waking). */
    connectRetryTimeoutMs?: number;
    connectRetryIntervalMs?: number;
};

/** The Drizzle handle, exported so consumers type against it without importing drizzle directly. */
export type Db = NodePgDatabase<typeof schema>;

/**
 * Long enough for a sleeping Postgres to start, short enough that a real outage still reaches the
 * caller as an error: clients retry on top of this.
 */
const DEFAULT_CONNECT_RETRY_TIMEOUT_MS = 15_000;

const DEFAULT_CONNECT_RETRY_INTERVAL_MS = 500;

/**
 * Builds a pooled Drizzle client.
 *
 * Checkouts wait for a database that is still waking rather than failing the first query after it
 * idled.
 *
 * @throws ConfigurationError when the connection string is missing, so a misconfigured app fails
 * at startup rather than on its first query.
 */
export function createDb({ config, logger }: { config: DbConfig; logger?: Logger }): {
    db: Db;
    close(): Promise<void>;
} {
    if (!config.connectionString) {
        throw new ConfigurationError('Database connection string is missing');
    }

    const pool = new ColdStartTolerantPool({
        config: {
            connectionString: config.connectionString,
            max: config.maxConnections ?? 10,
            ...(config.ssl === undefined ? {} : { ssl: config.ssl }),
        },
        retryTimeoutMs: config.connectRetryTimeoutMs ?? DEFAULT_CONNECT_RETRY_TIMEOUT_MS,
        retryIntervalMs: config.connectRetryIntervalMs ?? DEFAULT_CONNECT_RETRY_INTERVAL_MS,
        ...(logger ? { logger } : {}),
    });

    pool.on('error', (error) => logger?.error({ err: error }, 'Idle database client errored'));

    return {
        db: drizzle(pool, { schema }),
        close: () => pool.end(),
    };
}

/**
 * Runs `select 1` on a connection made with one attempt, so a readiness probe reports a database
 * that is down at once instead of waiting out the cold-start retry.
 *
 * @throws ConfigurationError when the handle was not built by `createDb`.
 */
export async function pingDatabase({ db }: { db: Db }): Promise<void> {
    if (!('$client' in db) || !(db.$client instanceof ColdStartTolerantPool)) {
        throw new ConfigurationError('pingDatabase needs a client built by createDb');
    }

    const client = await db.$client.connectWithoutRetry();

    try {
        await client.query('select 1');
        client.release();
    } catch (error) {
        client.release(error instanceof Error ? error : true);

        throw error;
    }
}
