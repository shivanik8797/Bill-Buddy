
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

// ==========================================
// ENVIRONMENT CONFIGURATION
// ==========================================

const root = dirname(fileURLToPath(import.meta.url));

dotenv.config({
    path: resolve(root, '.env')
});

const isProduction = process.env.NODE_ENV === 'production';

// ==========================================
// SAFE ERROR LOGGING
// ==========================================

function sanitizeMessage(value) {
    let message = String(value || 'Unknown error');

    for (const secret of [
        process.env.DATABASE_URL,
        process.env.TEST_DATABASE_URL,
        process.env.JWT_SECRET
    ]) {
        if (secret) {
            message = message.split(secret).join('[REDACTED]');
        }
    }

    return message.replace(
        /postgres(?:ql)?:\/\/[^\s]+/gi,
        '[REDACTED_DATABASE_URL]'
    );
}

function logError(label, error) {
    console.error(label, {
        name: error?.name || 'Error',
        code: error?.code || 'UNKNOWN',
        message: sanitizeMessage(error?.message)
    });
}

// ==========================================
// ENVIRONMENT VALIDATION
// ==========================================

function validateEnvironment() {
    const databaseUrl = (
        process.env.DATABASE_URL || ''
    ).trim();

    const secret = (
        process.env.JWT_SECRET || ''
    ).trim();

    const port = Number(process.env.PORT || 5001);

    if (!databaseUrl) {
        throw new Error(
            'DATABASE_URL is missing. Configure it in Render Environment Variables.'
        );
    }

    let parsedUrl;

    try {
        parsedUrl = new URL(databaseUrl);
    } catch {
        throw new Error(
            'DATABASE_URL is not a valid PostgreSQL connection URL.'
        );
    }

    if (
        !['postgresql:', 'postgres:'].includes(
            parsedUrl.protocol
        ) ||
        !parsedUrl.hostname ||
        !parsedUrl.username ||
        !parsedUrl.password ||
        parsedUrl.pathname.length <= 1
    ) {
        throw new Error(
            'DATABASE_URL must contain a valid PostgreSQL connection string.'
        );
    }

    if (secret.length < 32) {
        throw new Error(
            'JWT_SECRET is missing or shorter than 32 characters.'
        );
    }

    if (
        !Number.isInteger(port) ||
        port < 1 ||
        port > 65535
    ) {
        throw new Error('Invalid PORT configuration.');
    }

    return {
        databaseUrl,
        secret,
        port
    };
}

// ==========================================
// EXPRESS APPLICATION
// ==========================================

export function createApp(db, secret) {
    if (!secret || secret.length < 32) {
        throw new Error(
            'JWT_SECRET must contain at least 32 characters.'
        );
    }

    const app = express();

    app.disable('x-powered-by');

    if (isProduction) {
        app.set('trust proxy', 1);
    }

    // Security middleware
    app.use(helmet());

    // ======================================
    // CORS CONFIGURATION
    // ======================================

    const allowedOrigins = (
        process.env.FRONTEND_URL ||
        'http://localhost:5173'
    )
        .split(',')
        .map(origin =>
            origin.trim().replace(/\/+$/, '')
        )
        .filter(Boolean);

    app.use(cors({
        origin(origin, callback) {
            // Allow health checks and server-to-server requests
            if (!origin) {
                return callback(null, true);
            }

            const normalizedOrigin = origin.replace(
                /\/+$/,
                ''
            );

            if (allowedOrigins.includes(normalizedOrigin)) {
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

    // Request body parser
    app.use(express.json({
        limit: '2mb'
    }));

    // ======================================
    // ROOT ENDPOINT
    // ======================================

    app.get('/', (req, res) => {
        res.status(200).json({
            success: true,
            message: 'BillBuddy API is running',
            health: '/api/health'
        });
    });

    // ======================================
    // DATABASE HEALTH CHECK
    // ======================================

    app.get('/api/health', async (req, res) => {
        try {
            const connected = await db.health();

            if (!connected) {
                return res.status(503).json({
                    success: false,
                    message: 'Database unavailable'
                });
            }

            return res.status(200).json({
                success: true,
                data: {
                    status: 'ok',
                    database: 'connected'
                }
            });

        } catch (error) {
            logError('Database health check failed:', error);

            return res.status(503).json({
                success: false,
                message: 'Database unavailable'
            });
        }
    });

    // ======================================
    // EXISTING BILLBUDDY API ROUTES
    // ======================================

    const authentication = auth(
        db,
        secret,
        process.env.JWT_EXPIRES_IN || '7d'
    );

    const apiControllers = controllers(db);

    app.use(
        '/api',
        routes(authentication, apiControllers)
    );

    // ======================================
    // 404 HANDLER
    // ======================================

    app.use((req, res) => {
        res.status(404).json({
            success: false,
            message: 'Endpoint not found'
        });
    });

    // ======================================
    // GLOBAL ERROR HANDLER
    // ======================================

    app.use((error, req, res, next) => {
        if (res.headersSent) {
            return next(error);
        }

        if (error.name === 'ZodError') {
            return res.status(422).json({
                success: false,
                message:
                    error.issues?.[0]?.message ||
                    'Validation failed',
                errors: error.flatten().fieldErrors
            });
        }

        // PostgreSQL unique constraint violation
        if (error.code === '23505') {
            return res.status(409).json({
                success: false,
                message: 'Record already exists'
            });
        }

        // PostgreSQL foreign key constraint violation
        if (error.code === '23503') {
            return res.status(409).json({
                success: false,
                message: 'Record is referenced by another record'
            });
        }

        const status =
            Number.isInteger(error.status) &&
            error.status >= 400 &&
            error.status <= 599
                ? error.status
                : 500;

        if (status >= 500) {
            logError('BillBuddy API error:', error);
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

// ==========================================
// DATABASE CONNECTION
// ==========================================

async function connectDatabase(databaseUrl) {
    const transientCodes = new Set([
        'ECONNRESET',
        'ECONNREFUSED',
        'ETIMEDOUT',
        'EAI_AGAIN',
        '57P01',
        '57P03',
        '08001',
        '08006'
    ]);

    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            console.log(
                `Connecting to PostgreSQL (${attempt}/${maxAttempts})...`
            );

            return await openDatabase(
                pg,
                databaseUrl
            );

        } catch (error) {
            logError(
                `Database connection attempt ${attempt} failed:`,
                error
            );

            const retryable =
                transientCodes.has(error.code) ||
                /timeout|connection terminated unexpectedly/i.test(
                    error.message || ''
                );

            if (!retryable || attempt === maxAttempts) {
                throw error;
            }

            await new Promise(resolve =>
                setTimeout(resolve, attempt * 2000)
            );
        }
    }
}

// ==========================================
// SERVER STARTUP
// ==========================================

async function startServer() {
    let db;
    let server;
    let stage = 'Environment validation';

    try {
        console.log('Starting BillBuddy backend...');

        const {
            databaseUrl,
            secret,
            port
        } = validateEnvironment();

        console.log('Environment validation passed');

        stage = 'PostgreSQL connection';

        db = await connectDatabase(databaseUrl);

        stage = 'Express application initialization';

        const app = createApp(db, secret);

        stage = 'HTTP server startup';

        // Bind to all interfaces for Render compatibility
        await new Promise((resolve, reject) => {
            server = app.listen(port, '0.0.0.0');

            server.once('error', reject);

            server.once('listening', () => {
                server.removeListener('error', reject);
                resolve();
            });
        });

        console.log('====================================');
        console.log('BillBuddy API is running');
        console.log(`Port: ${port}`);
        console.log('Database: PostgreSQL');
        console.log(
            `Environment: ${process.env.NODE_ENV || 'development'}`
        );
        console.log('====================================');

        // ==================================
        // GRACEFUL SHUTDOWN
        // ==================================

        let shuttingDown = false;

        async function shutdown(signal) {
            if (shuttingDown) return;

            shuttingDown = true;

            console.log(`${signal} received. Shutting down...`);

            const timer = setTimeout(() => {
                console.error('Shutdown timed out');
                process.exit(1);
            }, 10000);

            timer.unref();

            try {
                await new Promise((resolve, reject) => {
                    server.close(error => {
                        if (error) reject(error);
                        else resolve();
                    });
                });

                await db.close();

                clearTimeout(timer);

                console.log('BillBuddy stopped successfully');

                process.exit(0);

            } catch (error) {
                logError('Shutdown failed:', error);
                process.exit(1);
            }
        }

        process.once('SIGTERM', () => shutdown('SIGTERM'));
        process.once('SIGINT', () => shutdown('SIGINT'));

        server.on('error', error => {
            logError('HTTP server error:', error);
            shutdown('SERVER_ERROR');
        });

    } catch (error) {
        console.error(`Startup failed during: ${stage}`);

        logError('BillBuddy startup failed:', error);

        if (server?.listening) {
            await new Promise(resolve => server.close(resolve));
        }

        if (db) {
            try {
                await db.close();
            } catch (closeError) {
                logError('Database cleanup failed:', closeError);
            }
        }

        process.exitCode = 1;
    }
}

// ==========================================
// DIRECT EXECUTION
// ==========================================

// Prevent automatic startup when imported by API tests.

if (
    process.argv[1] &&
    resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
    await startServer();
}
