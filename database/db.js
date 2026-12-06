
import { migrate } from './models.js';

// Convert PostgreSQL BIGINT values safely.
function parseBigInt(value) {
    const number = Number(value);

    if (!Number.isSafeInteger(number)) {
        throw new RangeError(
            'Database integer exceeds JavaScript safe integer range'
        );
    }

    return number;
}

// Initialize PostgreSQL connection.
export async function openDatabase(pg, connectionString) {
    if (!connectionString) {
        throw new Error('DATABASE_URL is not configured');
    }

    const { Pool, types } = pg;

    types.setTypeParser(20, parseBigInt);

    const pool = new Pool({
        connectionString,
        max: 5,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 15000,
        keepAlive: true,
        allowExitOnIdle: true
    });

    pool.on('error', (error) => {
        console.error(
            'Unexpected PostgreSQL connection error:',
            error.code || 'UNKNOWN'
        );
    });

    const db = {
        async query(sql, params = []) {
            return pool.query(sql, params);
        },

        async get(sql, params = []) {
            const result = await pool.query(sql, params);
            return result.rows[0] ?? undefined;
        },

        async all(sql, params = []) {
            const result = await pool.query(sql, params);
            return result.rows;
        },

        async run(sql, params = []) {
            const result = await pool.query(sql, params);

            return {
                changes: result.rowCount,
                lastInsertRowid: result.rows[0]?.id,
                rows: result.rows
            };
        },

        async transaction(callback) {
            const client = await pool.connect();

            try {
                await client.query('BEGIN');

                const tx = {
                    async query(sql, params = []) {
                        return client.query(sql, params);
                    },

                    async get(sql, params = []) {
                        const result = await client.query(sql, params);
                        return result.rows[0] ?? undefined;
                    },

                    async all(sql, params = []) {
                        const result = await client.query(sql, params);
                        return result.rows;
                    },

                    async run(sql, params = []) {
                        const result = await client.query(sql, params);

                        return {
                            changes: result.rowCount,
                            lastInsertRowid: result.rows[0]?.id,
                            rows: result.rows
                        };
                    }
                };

                const result = await callback(tx);

                await client.query('COMMIT');

                return result;
            } catch (error) {
                try {
                    await client.query('ROLLBACK');
                } catch {
                    console.error('Transaction rollback failed');
                }

                throw error;
            } finally {
                client.release();
            }
        },

        async health() {
            const result = await pool.query('SELECT 1 AS ok');
            return result.rows[0]?.ok === 1;
        },

        async close() {
            await pool.end();
        }
    };

    try {
        await db.health();

        await db.transaction(async (tx) => {
            await tx.query(
                'SELECT pg_advisory_xact_lock($1)',
                [742001]
            );

            await migrate(tx);
        });

        console.log('PostgreSQL database connected successfully');
        console.log('BillBuddy database schema initialized');

        return db;
    } catch (error) {
        await pool.end();
        throw error;
    }
}
