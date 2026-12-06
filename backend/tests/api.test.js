
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import pg from 'pg';

import { openDatabase } from '../../database/db.js';
import { createApp } from '../server.js';
import { today } from '../calculations.js';

test(
    'PostgreSQL API lifecycle and ownership',
    { timeout: 180000 },
    async () => {

        const testUrl = process.env.TEST_DATABASE_URL;

        assert.ok(
            testUrl,
            'TEST_DATABASE_URL must be configured'
        );

        assert.notEqual(
            testUrl,
            process.env.DATABASE_URL,
            'Test database must not be the production database'
        );

        const db = await openDatabase(pg, testUrl);

        let server;

        try {

            server = createApp(
                db,
                'test-secret-'.repeat(5)
            ).listen(0, '127.0.0.1');

            if (!server.listening) {
                await once(server, 'listening');
            }

            const base =
                `http://127.0.0.1:${server.address().port}/api`;

            const unique = randomUUID();

            const emailA = `test-a-${unique}@example.com`;
            const emailB = `test-b-${unique}@example.com`;

            const password = 'Example123';

            let token;

            // API request helper
            async function request(
                path,
                method = 'GET',
                body,
                extraHeaders = {}
            ) {
                return fetch(base + path, {
                    method,
                    headers: {
                        'Content-Type': 'application/json',
                        ...(token
                            ? {
                                Authorization:
                                    'Bearer ' + token
                            }
                            : {}),
                        ...extraHeaders
                    },
                    body: body === undefined
                        ? undefined
                        : JSON.stringify(body)
                });
            }

            async function call(
                path,
                method = 'GET',
                body,
                status = 200,
                extraHeaders = {}
            ) {
                const response = await request(
                    path,
                    method,
                    body,
                    extraHeaders
                );

                assert.equal(
                    response.status,
                    status,
                    await response.clone().text()
                );

                const contentType =
                    response.headers.get('content-type') || '';

                if (contentType.includes('application/pdf')) {
                    return Buffer.from(
                        await response.arrayBuffer()
                    );
                }

                const result = await response.json();

                assert.equal(
                    result.success,
                    status < 400
                );

                return result.data;
            }

            const register = email => call(
                '/auth/register',
                'POST',
                {
                    name: 'Test User',
                    email,
                    password
                },
                201
            );

            // =====================================
            // 1. DATABASE HEALTH
            // =====================================

            const health = await call('/health');

            assert.equal(health.status, 'ok');
            assert.equal(health.database, 'connected');

            console.log('PASS: Database health');

            // =====================================
            // 2. AUTHENTICATION
            // =====================================

            await call(
                '/auth/me',
                'GET',
                undefined,
                401
            );

            const account = await register(emailA);

            token = account.token;

            assert.ok(token);
            assert.equal(account.user.email, emailA);

            await call(
                '/auth/register',
                'POST',
                {
                    name: 'Test User',
                    email: emailA,
                    password
                },
                409
            );

            const login = await call(
                '/auth/login',
                'POST',
                {
                    email: emailA,
                    password
                }
            );

            token = login.token;

            const me = await call('/auth/me');

            assert.equal(me.email, emailA);

            console.log('PASS: Authentication');

            // =====================================
            // 3. BUSINESS PROFILE
            // =====================================

            await call('/business', 'PUT', {
                businessName: 'Test Studio',
                invoicePrefix: 'TEST'
            });

            const business = await call('/business');

            assert.equal(
                business.businessName,
                'Test Studio'
            );

            assert.equal(
                business.invoicePrefix,
                'TEST'
            );

            console.log('PASS: Business profile');

            // =====================================
            // 4. CUSTOMER MANAGEMENT
            // =====================================

            const customer = await call(
                '/customers',
                'POST',
                {
                    name: 'Test Client',
                    email: 'client@example.com'
                },
                201
            );

            assert.ok(customer.id);

            const updatedCustomer = await call(
                `/customers/${customer.id}`,
                'PUT',
                {
                    name: 'Updated Client'
                }
            );

            assert.equal(
                updatedCustomer.name,
                'Updated Client'
            );

            const customers = await call('/customers');

            assert.equal(customers.length, 1);

            console.log('PASS: Customer management');

            // =====================================
            // 5. PRODUCT MANAGEMENT
            // =====================================

            const product = await call(
                '/products',
                'POST',
                {
                    name: 'Consulting Service',
                    type: 'service',
                    unit: 'service',
                    unitPrice: 10000,
                    taxRateBps: 0
                },
                201
            );

            assert.ok(product.id);

            assert.equal(
                product.unitPrice,
                10000
            );

            const products = await call('/products');

            assert.equal(products.length, 1);

            console.log('PASS: Product management');

            // =====================================
            // 6. INVOICE DRAFT
            // =====================================

            const invoicePayload = {
                customerId: customer.id,
                issueDate: today(),
                dueDate: today(),
                currency: 'INR',
                template: 'classic',
                taxMode: 'none',
                items: [
                    {
                        productId: product.id,
                        name: 'Consulting Service',
                        quantity: 1,
                        unit: 'service',
                        unitPrice: 10000,
                        discountRateBps: 0,
                        taxRateBps: 0
                    }
                ]
            };

            const draft = await call(
                '/invoices',
                'POST',
                invoicePayload,
                201
            );

            assert.equal(draft.status, 'draft');
            assert.equal(draft.total, 10000);

            // Draft invoices cannot generate PDFs.
            await call(
                `/invoices/${draft.id}/pdf`,
                'GET',
                undefined,
                409
            );

            // Draft invoices cannot accept payments.
            await call(
                `/invoices/${draft.id}/payments`,
                'POST',
                {
                    amount: 1000,
                    paymentDate: today(),
                    method: 'upi'
                },
                409
            );

            console.log('PASS: Invoice draft');

            // =====================================
            // 7. INVOICE ISSUING
            // =====================================

            const issued = await call(
                `/invoices/${draft.id}/issue`,
                'POST'
            );

            assert.equal(issued.status, 'issued');
            assert.equal(issued.total, 10000);
            assert.ok(issued.invoiceNumber);

            assert.ok(
                issued.invoiceNumber.startsWith('TEST-')
            );

            // Reissuing must not change invoice number.
            const issuedAgain = await call(
                `/invoices/${draft.id}/issue`,
                'POST'
            );

            assert.equal(
                issuedAgain.invoiceNumber,
                issued.invoiceNumber
            );

            // Issued invoices cannot be edited.
            await call(
                `/invoices/${draft.id}`,
                'PUT',
                invoicePayload,
                409
            );

            // Issued invoices cannot be deleted.
            await call(
                `/invoices/${draft.id}`,
                'DELETE',
                undefined,
                409
            );

            console.log('PASS: Invoice issuing');

            // =====================================
            // 8. PARTIAL PAYMENT
            // =====================================

            const paymentPayload = {
                amount: 4000,
                paymentDate: today(),
                method: 'upi',
                reference: 'TEST-PAYMENT',
                notes: ''
            };

            const payment = await call(
                `/invoices/${draft.id}/payments`,
                'POST',
                paymentPayload,
                201,
                {
                    'Idempotency-Key': 'payment-1'
                }
            );

            assert.equal(payment.amount, 4000);

            const partial = await call(
                `/invoices/${draft.id}`
            );

            assert.equal(partial.amountPaid, 4000);
            assert.equal(partial.balanceDue, 6000);
            assert.equal(partial.paymentStatus, 'partial');

            console.log('PASS: Partial payment');

            // =====================================
            // 9. PAYMENT IDEMPOTENCY
            // =====================================

            const repeated = await call(
                `/invoices/${draft.id}/payments`,
                'POST',
                paymentPayload,
                201,
                {
                    'Idempotency-Key': 'payment-1'
                }
            );

            assert.equal(repeated.id, payment.id);

            const afterRetry = await call(
                `/invoices/${draft.id}`
            );

            assert.equal(afterRetry.amountPaid, 4000);

            console.log('PASS: Payment idempotency');

            // =====================================
            // 10. OVERPAYMENT PREVENTION
            // =====================================

            await call(
                `/invoices/${draft.id}/payments`,
                'POST',
                {
                    amount: 7000,
                    paymentDate: today(),
                    method: 'upi'
                },
                409
            );

            console.log('PASS: Overpayment prevention');

            // =====================================
            // 11. CONCURRENT PAYMENT PROTECTION
            // =====================================

            const concurrentPayload = {
                amount: 6000,
                paymentDate: today(),
                method: 'upi'
            };

            const responses = await Promise.all([
                request(
                    `/invoices/${draft.id}/payments`,
                    'POST',
                    concurrentPayload
                ),
                request(
                    `/invoices/${draft.id}/payments`,
                    'POST',
                    concurrentPayload
                )
            ]);

            assert.deepEqual(
                responses.map(r => r.status).sort(),
                [201, 409]
            );

            await Promise.all(
                responses.map(r => r.text())
            );

            const paid = await call(
                `/invoices/${draft.id}`
            );

            assert.equal(paid.amountPaid, 10000);
            assert.equal(paid.balanceDue, 0);
            assert.equal(paid.paymentStatus, 'paid');

            console.log('PASS: Concurrent payment protection');

            // =====================================
            // 12. PDF GENERATION
            // =====================================

            const pdf = await call(
                `/invoices/${draft.id}/pdf`
            );

            assert.equal(
                pdf.subarray(0, 4).toString(),
                '%PDF'
            );

            assert.ok(pdf.length > 100);

            console.log('PASS: PDF generation');

            // =====================================
            // 13. INVOICE DUPLICATION
            // =====================================

            const duplicate = await call(
                `/invoices/${draft.id}/duplicate`,
                'POST',
                undefined,
                201
            );

            assert.notEqual(duplicate.id, draft.id);
            assert.equal(duplicate.status, 'draft');
            assert.equal(duplicate.total, 10000);
            assert.equal(duplicate.amountPaid, 0);

            console.log('PASS: Invoice duplication');

            // =====================================
            // 14. DASHBOARD ANALYTICS
            // =====================================

            const summary = await call(
                '/dashboard/summary?period=all'
            );

            assert.equal(summary.totalRevenue, 10000);
            assert.equal(summary.outstandingAmount, 0);
            assert.equal(summary.totalInvoices, 2);
            assert.equal(summary.totalCustomers, 1);
            assert.equal(summary.paidInvoices, 1);
            assert.equal(summary.draftInvoices, 1);

            const revenue = await call(
                '/dashboard/revenue?period=all'
            );

            assert.equal(
                revenue.reduce(
                    (sum, x) => sum + x.revenue,
                    0
                ),
                10000
            );

            const overview = await call(
                '/dashboard/payment-overview'
            );

            assert.equal(overview.paid, 1);

            const recent = await call(
                '/dashboard/recent-invoices?limit=1'
            );

            assert.equal(recent.length, 1);

            console.log('PASS: Dashboard analytics');

            // =====================================
            // 15. USER DATA ISOLATION
            // =====================================

            const secondAccount = await register(emailB);

            token = secondAccount.token;

            await call(
                `/invoices/${draft.id}`,
                'GET',
                undefined,
                404
            );

            await call(
                `/customers/${customer.id}`,
                'GET',
                undefined,
                404
            );

            await call(
                `/products/${product.id}`,
                'GET',
                undefined,
                404
            );

            await call(
                `/invoices/${draft.id}/pdf`,
                'GET',
                undefined,
                404
            );

            await call(
                `/invoices/${draft.id}/payments`,
                'GET',
                undefined,
                404
            );

            const isolatedInvoices = await call('/invoices');

            assert.equal(isolatedInvoices.length, 0);

            const isolatedCustomers = await call('/customers');

            assert.equal(isolatedCustomers.length, 0);

            console.log('PASS: User data isolation');

            console.log(
                'All PostgreSQL API lifecycle checks passed'
            );

        } finally {

            try {
                if (server?.listening) {
                    await new Promise((resolve, reject) => {
                        server.close(error => {
                            if (error) reject(error);
                            else resolve();
                        });
                    });
                }
            } finally {
                await db.close();
            }
        }
    }
);
