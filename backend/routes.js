
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { generatePDF } from './pdfGenerator.js';
import { fail } from './calculations.js';

export function routes(a, c) {

    const r = Router();

    // Asynchronous response and error handling
    const wrap = (fn, status = 200) =>
        async (req, res, next) => {
            try {
                const data = await fn(req, res);

                if (!res.headersSent) {
                    res.status(status).json({
                        success: true,
                        data
                    });
                }
            } catch (error) {
                next(error);
            }
        };

    // Authenticated user ID
    const uid = req => req.user.id;

    // Validate route parameter
    const id = req => {
        const n = Number(req.params.id);

        if (
            !Number.isSafeInteger(n) ||
            n < 1 ||
            n > 2147483647
        ) {
            fail('Invalid ID');
        }

        return n;
    };

    // Authentication rate limiter
    const limit = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 40,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
            success: false,
            message: 'Too many attempts'
        }
    });

    // =========================================
    // PUBLIC ROUTES
    // =========================================

    r.get(
        '/health',
        wrap(() => ({
            status: 'ok'
        }))
    );

    r.post(
        '/auth/register',
        limit,
        wrap(req => a.register(req.body), 201)
    );

    r.post(
        '/auth/login',
        limit,
        wrap(req => a.login(req.body))
    );

    // =========================================
    // AUTHENTICATION MIDDLEWARE
    // =========================================

    r.use(a.guard);

    // =========================================
    // ACCOUNT MANAGEMENT
    // =========================================

    r.get(
        '/auth/me',
        wrap(req => a.me(req.user))
    );

    r.patch(
        '/auth/password',
        limit,
        wrap(req => a.change(req.user, req.body))
    );

    // =========================================
    // BUSINESS SETTINGS
    // =========================================

    r.get(
        '/business',
        wrap(req => c.getBusiness(uid(req)))
    );

    r.put(
        '/business',
        wrap(req =>
            c.updateBusiness(uid(req), req.body)
        )
    );

    // =========================================
    // CUSTOMER AND PRODUCT MANAGEMENT
    // =========================================

    for (const name of ['customers', 'products']) {

        const x = c[name];

        r.get(
            '/' + name,
            wrap(req => x.list(uid(req)))
        );

        r.get(
            '/' + name + '/:id',
            wrap(req =>
                x.get(uid(req), id(req))
            )
        );

        r.post(
            '/' + name,
            wrap(req =>
                x.create(uid(req), req.body),
                201
            )
        );

        r.put(
            '/' + name + '/:id',
            wrap(req =>
                x.update(
                    uid(req),
                    id(req),
                    req.body
                )
            )
        );

        r.delete(
            '/' + name + '/:id',
            wrap(req =>
                x.remove(uid(req), id(req))
            )
        );
    }

    // =========================================
    // INVOICE MANAGEMENT
    // =========================================

    r.get(
        '/invoices',
        wrap(req =>
            c.listInvoices(uid(req))
        )
    );

    r.post(
        '/invoices',
        wrap(req =>
            c.save(
                uid(req),
                null,
                req.body
            ),
            201
        )
    );

    r.get(
        '/invoices/:id',
        wrap(req =>
            c.getInvoice(uid(req), id(req))
        )
    );

    r.put(
        '/invoices/:id',
        wrap(req =>
            c.save(
                uid(req),
                id(req),
                req.body
            )
        )
    );

    r.delete(
        '/invoices/:id',
        wrap(req =>
            c.deleteInvoice(uid(req), id(req))
        )
    );

    r.post(
        '/invoices/:id/issue',
        wrap(req =>
            c.issue(uid(req), id(req))
        )
    );

    r.post(
        '/invoices/:id/duplicate',
        wrap(req =>
            c.duplicate(uid(req), id(req)),
            201
        )
    );

    // =========================================
    // PDF GENERATION
    // =========================================

    r.get(
        '/invoices/:id/pdf',
        wrap(async (req, res) => {

            const invoice = await c.getInvoice(
                uid(req),
                id(req)
            );

            if (invoice.status !== 'issued') {
                fail(
                    'Issue invoice before downloading',
                    409
                );
            }

            const pdf = await generatePDF(invoice);

            res.type('application/pdf')
                .attachment(
                    `${invoice.invoiceNumber}.pdf`
                )
                .send(pdf);
        })
    );

    // =========================================
    // PAYMENT MANAGEMENT
    // =========================================

    r.get(
        '/payments',
        wrap(req =>
            c.listPayments(uid(req))
        )
    );

    r.get(
        '/invoices/:id/payments',
        wrap(req =>
            c.listPayments(
                uid(req),
                id(req)
            )
        )
    );

    r.post(
        '/invoices/:id/payments',
        wrap(req =>
            c.addPayment(
                uid(req),
                id(req),
                req.body,
                req.get('Idempotency-Key')
            ),
            201
        )
    );

    // =========================================
    // DASHBOARD ANALYTICS
    // =========================================

    r.get(
        '/dashboard/summary',
        wrap(req =>
            c.summary(
                uid(req),
                req.query.period
            )
        )
    );

    r.get(
        '/dashboard/revenue',
        wrap(req =>
            c.revenue(
                uid(req),
                req.query.period
            )
        )
    );

    r.get(
        '/dashboard/recent-invoices',
        wrap(async req => {

            const limit = Math.max(
                1,
                Math.min(
                    100,
                    Math.trunc(
                        Number(req.query.limit) || 5
                    )
                )
            );

            const invoices = await c.listInvoices(
                uid(req)
            );

            return invoices.slice(0, limit);
        })
    );

    r.get(
        '/dashboard/payment-overview',
        wrap(req =>
            c.overview(uid(req))
        )
    );

    return r;
}
