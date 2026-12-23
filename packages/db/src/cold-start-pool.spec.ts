import { createServer, connect, type AddressInfo, type Server } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { sql } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createDb, pingDatabase } from './client.js';
import { isRetryableConnectError } from './cold-start-pool.js';
import { startTestDatabase, type TestDatabase } from './testing/index.js';

let database: TestDatabase;
let proxy: Server | undefined;

beforeAll(async () => {
    database = await startTestDatabase();
});

afterEach(async () => {
    await new Promise<void>((resolve) => (proxy ? proxy.close(() => resolve()) : resolve()));
    proxy = undefined;
});

afterAll(async () => {
    await database?.stop();
});

describe('createDb against a database that is still waking', () => {
    it('waits for the server to start accepting connections instead of failing the query', async () => {
        const port = await freePort();
        const { db, close } = createDb({
            config: { connectionString: connectionStringOn(port), connectRetryIntervalMs: 100 },
        });

        // A drizzle query is lazy; `.then` sends it now, while nothing is listening yet.
        const query = db.execute(sql`select 1 as one`).then((result) => result);
        await sleep(500);
        proxy = await forwardToDatabase(port);

        const result = await query;

        expect(result.rows[0]).toEqual({ one: 1 });

        await close();
    });

    it('retries the checkout a transaction makes', async () => {
        const port = await freePort();
        const { db, close } = createDb({
            config: { connectionString: connectionStringOn(port), connectRetryIntervalMs: 100 },
        });

        const transaction = db.transaction(async (tx) => tx.execute(sql`select 2 as two`));
        await sleep(500);
        proxy = await forwardToDatabase(port);

        const result = await transaction;

        expect(result.rows[0]).toEqual({ two: 2 });

        await close();
    });

    it('gives up with the connection error once the retry deadline passes', async () => {
        const { db, close } = createDb({
            config: {
                connectionString: connectionStringOn(await freePort()),
                connectRetryTimeoutMs: 300,
                connectRetryIntervalMs: 100,
            },
        });

        await expect(db.execute(sql`select 1`)).rejects.toMatchObject({ cause: { code: 'ECONNREFUSED' } });

        await close();
    });

    it('does not retry an error that is not about reaching the server', async () => {
        const missingDatabase = new URL(database.connectionString);
        missingDatabase.pathname = '/no_such_database';
        const { db, close } = createDb({
            config: { connectionString: missingDatabase.toString(), connectRetryTimeoutMs: 30_000 },
        });
        const startedAt = Date.now();

        await expect(db.execute(sql`select 1`)).rejects.toMatchObject({ cause: { code: '3D000' } });

        expect(Date.now() - startedAt).toBeLessThan(5_000);

        await close();
    });
});

describe('pingDatabase', () => {
    it('fails at once when the database is down, without waiting out the retry', async () => {
        const { db, close } = createDb({
            config: { connectionString: connectionStringOn(await freePort()), connectRetryTimeoutMs: 30_000 },
        });
        const startedAt = Date.now();

        await expect(pingDatabase({ db })).rejects.toMatchObject({ code: 'ECONNREFUSED' });

        expect(Date.now() - startedAt).toBeLessThan(2_000);

        await close();
    });

    it('resolves when the database answers', async () => {
        await expect(pingDatabase({ db: database.db })).resolves.toBeUndefined();
    });
});

describe('isRetryableConnectError', () => {
    it.each(['ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET', '57P03'])('retries %s', (code) => {
        expect(isRetryableConnectError(Object.assign(new AggregateError([]), { code }))).toBe(true);
    });

    it.each([{ code: '28P01' }, new Error('boom'), null, 'ECONNREFUSED'])('does not retry %o', (error) => {
        expect(isRetryableConnectError(error)).toBe(false);
    });
});

function connectionStringOn(port: number): string {
    const url = new URL(database.connectionString);
    url.hostname = '127.0.0.1';
    url.port = String(port);

    return url.toString();
}

async function freePort(): Promise<number> {
    const server = createServer();
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    await new Promise<void>((resolve) => server.close(() => resolve()));

    return port;
}

async function forwardToDatabase(port: number): Promise<Server> {
    const { hostname, port: databasePort } = new URL(database.connectionString);
    const server = createServer((socket) => {
        const upstream = connect(Number(databasePort || 5432), hostname);
        socket.pipe(upstream).pipe(socket);
        socket.on('error', () => upstream.destroy());
        upstream.on('error', () => socket.destroy());
    });
    await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));

    return server;
}
