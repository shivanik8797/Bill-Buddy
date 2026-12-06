
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import pg from 'pg';

import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { openDatabase } from '../database/db.js';
import { auth } from './auth.js';
import { controllers } from './controllers.js';
import { routes } from './routes.js';

const root = dirname(fileURLToPath(import.meta.url));

dotenv.config({
    path: resolve(root, '.env')
});

// =========================================
// EXPRESS APPLICATION
// =========================================

export function createApp(db, secret) {

    if (!secret || secret.length < 32) {
        throw new Error(
            'JWT_SECRET must contain at least 32 characters'
        );
    }

    const app = express();

    const isProduction =
        process.env.NODE_ENV === 'production';

    app.disable('x-powered-by');

    // Render reverse proxy configuration
    if (isProduction) {
        app.set('trust proxy', 1);
    }

    // Security headers
    app.use(helmet());

    // =========================================
    // CORS CONFIGURATION
    // =========================================

    const frontendUrls = (
        process.env.FRONTEND_URL ||
        'http://localhost:5173'
    )
        .split(',')
        .map(url => url.trim().replace(/\/+$/, ''))
        .filter(Boolean);

    app.use(cors({
        origin(origin, callback) {

            // Allow requests without a browser Origin
            if (!origin) {
                return callback(null, true);
            }

            if (frontendUrls.includes(origin)) {
                return callback(null, true);
            }

            const error = new Error(
                'Origin not allowed by CORS'
            );

            error.status = 403;

            return callback(error);
        },

        methods: [
            'GET',
            'POST',
            'PUT',
            'PATCH',
            'DELETE',
            'OPTIONS'
        ],

        allowedHeaders: [
            'Content-Type',
            'Authorization',
            'Idempotency-Key'
        ],

        exposedHeaders: [
            'Content-Disposition'
        ],

        optionsSuccessStatus: 204
    }));

    app.use(express.json({
        limit: '2mb'
    }));

    // =========================================
    // DATABASE HEALTH CHECK
    // =========================================

    app.get('/api/health', async (req, res) => {
        try {
            const connected = await db.health();

            if (!connected) {
                throw new Error('Database unavailable');
            }

            return res.status(200).json({
                success: true,
                data: {
                    status: 'ok',
                    database: 'connected'
                }
            });

        } catch {
            return res.status(503).json({
                success: false,
                message: 'Database temporarily unavailable'
            });
        }
    });

    // =========================================
    // APPLICATION ROUTES
    // =========================================

    const authentication = auth(
        db,
        secret,
        process.env.JWT_EXPIRES_IN || '7d'
    );

    const applicationControllers = controllers(db);

    app.use(
        '/api',
        routes(
            authentication,
            applicationControllers
        )
    );

    // =========================================
    // NOT FOUND HANDLER
    // =========================================

    app.use((req, res) => {
        res.status(404).json({
            success: false,
            message: 'Endpoint not found'
        });
    });

    // =========================================
    // GLOBAL ERROR HANDLER
    // =========================================

    app.use((error, req, res, next) => {

        if (res.headersSent) {
            return next(error);
        }

        if (error.name === 'ZodError') {
            return res.status(422).json({
                success: false,
                message:
                    error.issues[0]?.message ||
                    'Validation failed',
                errors: error.flatten().fieldErrors
            });
        }

        // PostgreSQL unique constraint
        if (error.code === '23505') {
            return res.status(409).json({
                success: false,
                message: 'Record already exists'
            });
        }

        // PostgreSQL foreign key constraint
        if (error.code === '23503') {
            return res.status(409).json({
                success: false,
                message:
                    'Operation conflicts with a linked record'
            });
        }

        const status =
            Number.isInteger(error.status) &&
            error.status >= 400 &&
            error.status <= 599
                ? error.status
                : 500;

        if (status >= 500) {
            console.error(
                'Server error:',
                error.code || error.name
            );
        }

        return res.status(status).json({
            success: false,
            message:
                status >= 500
                    ? 'Internal server error'
                    : error.message
        });
    });

    return app;
}

// =========================================
// SERVER INITIALIZATION
// =========================================

async function startServer() {

    let db;

    try {

        const connectionString =
            process.env.DATABASE_URL;

        const secret =
            process.env.JWT_SECRET;

        const port =
            Number(process.env.PORT || 5001);

        if (!connectionString) {
            throw new Error(
                'DATABASE_URL is missing'
            );
        }

        if (!secret || secret.length < 32) {
            throw new Error(
                'JWT_SECRET is missing or too short'
            );
        }

        if (
            !Number.isInteger(port) ||
            port < 1 ||
            port > 65535
        ) {
            throw new Error('Invalid PORT');
        }

        console.log('Starting BillBuddy API...');
        console.log('Connecting to PostgreSQL...');

        db = await openDatabase(
            pg,
            connectionString
        );

        const app = createApp(db, secret);

        const server = await new Promise(
            (resolve, reject) => {

                const instance = app.listen(
                    port,
                    '0.0.0.0',
                    () => resolve(instance)
                );

                instance.once('error', reject);
            }
        );

        console.log('BillBuddy API is running');
        console.log(`Port: ${port}`);
        console.log('Database: PostgreSQL');
        console.log(
            `Environment: ${
                process.env.NODE_ENV || 'development'
            }`
        );

        // =====================================
        // GRACEFUL SHUTDOWN
        // =====================================

        let shuttingDown = false;

        async function shutdown(signal) {

            if (shuttingDown) return;

            shuttingDown = true;

            console.log(
                `${signal} received. Shutting down...`
            );

            const timeout = setTimeout(() => {
                console.error('Shutdown timed out');
                process.exit(1);
            }, 10000);

            timeout.unref();

            try {

                await new Promise(
                    (resolve, reject) => {
                        server.close(error => {
                            if (error) reject(error);
                            else resolve();
                        });
                    }
                );

                await db.close();

                clearTimeout(timeout);

                console.log(
                    'Database connections closed'
                );

                process.exit(0);

            } catch {
                clearTimeout(timeout);
                process.exit(1);
            }
        }

        process.once(
            'SIGTERM',
            () => shutdown('SIGTERM')
        );

        process.once(
            'SIGINT',
            () => shutdown('SIGINT')
        );

    } catch (error) {

        console.error(
            'BillBuddy startup failed:',
            error.code || error.name
        );

        if (db) {
            await db.close().catch(() => {});
        }

        process.exitCode = 1;
    }
}

// Start only when executed directly.
// Allows automated tests to import createApp.

if (
    process.argv[1] &&
    resolve(process.argv[1]) ===
        fileURLToPath(import.meta.url)
) {
    await startServer();
}
