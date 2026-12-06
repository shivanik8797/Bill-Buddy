
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { fail } from './calculations.js';

const password = z.string()
    .min(8)
    .regex(/[A-Z]/)
    .regex(/[a-z]/)
    .regex(/[0-9]/)
    .refine(
        s => Buffer.byteLength(s) <= 72,
        'Password exceeds 72 bytes'
    );

const email = z.string()
    .trim()
    .email()
    .max(254)
    .transform(s => s.toLowerCase());

export function auth(db, secret, expiresIn = '7d') {

    const publicUser = u => ({
        id: u.id,
        name: u.name,
        email: u.email
    });

    const session = u => ({
        user: publicUser(u),
        token: jwt.sign(
            {
                sub: String(u.id),
                v: u.tokenVersion
            },
            secret,
            {
                algorithm: 'HS256',
                expiresIn
            }
        )
    });

    return {

        // Authentication middleware
        async guard(req, res, next) {
            let payload;

            try {
                const token = req.headers.authorization
                    ?.match(/^Bearer (\S+)$/)?.[1];

                payload = jwt.verify(token || '', secret, {
                    algorithms: ['HS256']
                });

                if (
                    !payload ||
                    typeof payload !== 'object' ||
                    !Number.isSafeInteger(Number(payload.sub)) ||
                    Number(payload.sub) < 1
                ) {
                    fail('Invalid session', 401);
                }

            } catch {
                return next(
                    Object.assign(
                        new Error('Authentication required'),
                        { status: 401 }
                    )
                );
            }

            try {
                const user = await db.get(
                    'SELECT * FROM users WHERE id = $1',
                    [Number(payload.sub)]
                );

                if (!user || user.tokenVersion !== payload.v) {
                    fail('Invalid session', 401);
                }

                req.user = user;

                return next();

            } catch (error) {
                return next(error);
            }
        },

        // Register new user
        async register(body) {
            const v = z.object({
                name: z.string().trim().min(2).max(80),
                email,
                password
            }).parse(body);

            const passwordHash = await bcrypt.hash(
                v.password,
                12
            );

            return db.transaction(async tx => {

                const user = await tx.get(
                    `INSERT INTO users
                        (name, email, "passwordHash")
                     VALUES ($1, $2, $3)
                     ON CONFLICT (email) DO NOTHING
                     RETURNING *`,
                    [
                        v.name,
                        v.email,
                        passwordHash
                    ]
                );

                if (!user) {
                    fail('Email already registered', 409);
                }

                await tx.run(
                    `INSERT INTO businesses ("userId")
                     VALUES ($1)`,
                    [user.id]
                );

                return session(user);
            });
        },

        // Login existing user
        async login(body) {
            const v = z.object({
                email,
                password: z.string().min(1).max(200)
            }).parse(body);

            const user = await db.get(
                'SELECT * FROM users WHERE email = $1',
                [v.email]
            );

            if (
                !user ||
                !(await bcrypt.compare(
                    v.password,
                    user.passwordHash
                ))
            ) {
                fail('Invalid email or password', 401);
            }

            return session(user);
        },

        // Get authenticated user
        me: publicUser,

        // Change account password
        async change(u, body) {
            const v = z.object({
                currentPassword: z.string().min(1).max(200),
                newPassword: password
            }).parse(body);

            return db.transaction(async tx => {

                const currentUser = await tx.get(
                    `SELECT * FROM users
                     WHERE id = $1
                     FOR UPDATE`,
                    [u.id]
                );

                if (
                    !currentUser ||
                    currentUser.tokenVersion !== u.tokenVersion
                ) {
                    fail('Invalid session', 401);
                }

                const valid = await bcrypt.compare(
                    v.currentPassword,
                    currentUser.passwordHash
                );

                if (!valid) {
                    fail('Incorrect current password', 400);
                }

                const passwordHash = await bcrypt.hash(
                    v.newPassword,
                    12
                );

                const updatedUser = await tx.get(
                    `UPDATE users
                     SET "passwordHash" = $1,
                         "tokenVersion" = "tokenVersion" + 1
                     WHERE id = $2
                     RETURNING *`,
                    [passwordHash, u.id]
                );

                return session(updatedUser);
            });
        }
    };
}
