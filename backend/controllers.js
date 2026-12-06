import {z} from 'zod';import {calculate,date,today,fail} from './calculations.js';
const str=(max=500)=>z.string().trim().max(max).default('');const id=z.number().int().positive().safe();const rate=z.number().int().min(0).max(10000);const template=z.enum(['classic','executive','modern','creative']);const email=str(254).refine(s=>!s||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s),'Invalid email');const gst=str(15).refine(s=>!s||/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(s),'Invalid GSTIN');
const contact={email,phone:str(40),gstin:gst,address:str(),city:str(100),state:str(100),postalCode:str(20),country:str(100).default('India')};
const customer=z.object({...contact,name:z.string().trim().min(1).max(120),businessName:str(150),notes:str(1000)});
const product=z.object({name:z.string().trim().min(1).max(150),type:z.enum(['product','service']),description:str(1000),category:str(100),unit:z.string().trim().min(1).max(40),unitPrice:z.number().int().min(0).max(10000000000),hsnSac:str(8).refine(s=>!s||/^(\d{4}|\d{6}|\d{8})$/.test(s)),taxRateBps:rate.default(0)});
const business=z.object({...contact,businessName:str(150),tagline:str(150),logoUrl:z.string().max(1500000).default('').refine(s=>{if(!s)return true;const m=s.match(/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/);if(!m)return false;const b=Buffer.from(m[2],'base64');return b.length<=1048576&&(m[1]==='png'?b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')):b[0]===255&&b[1]===216&&b[2]===255);},'Invalid logo'),website:str(300),pan:str(20),accountHolder:str(150),bankName:str(150),accountNumber:str(40),ifscCode:str(20),upiId:str(100),invoicePrefix:z.string().trim().regex(/^[A-Za-z0-9-]{1,20}$/).default('INV'),defaultTemplate:template.default('classic'),defaultPaymentTerms:z.number().int().min(0).max(365).default(30),defaultTaxRate:rate.default(0),defaultNotes:str(2000),defaultTerms:str(2000)});
const line=z.object({productId:id.nullable().optional().default(null),name:z.string().trim().min(1).max(200),description:str(1000),hsnSac:str(8),quantity:z.number(),unit:z.string().min(1).max(40),unitPrice:z.number(),discountRateBps:rate.default(0),taxRateBps:rate.default(0),position:z.number().int().min(0).optional()});
const invoice=z.object({customerId:id,issueDate:z.string(),dueDate:z.string(),currency:z.literal('INR').default('INR'),template:template.default('classic'),taxMode:z.enum(['none','standard','intra_state','inter_state']).default('none'),placeOfSupply:str(100),purchaseOrderNumber:str(150),notes:str(2000),terms:str(2000),items:z.array(line).min(1).max(100)});
const payment=z.object({amount:z.number().int().positive().safe(),paymentDate:z.string(),method:z.enum(['cash','upi','bank_transfer','card','cheque','other']),reference:str(150),notes:str(1000)});

export function controllers(db) {
    const NOW = `to_char(
        CURRENT_TIMESTAMP AT TIME ZONE 'UTC',
        'YYYY-MM-DD HH24:MI:SS'
    )`;

    const parse = r => ({
        ...JSON.parse(r.data),
        id: r.id,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt
    });

    // Verify ownership of database records.
    async function owned(table, u, i, conn = db, lock = false) {
        if (!['customers', 'products', 'invoices'].includes(table)) {
            throw new Error('Invalid table');
        }

        const r = await conn.get(
            `SELECT * FROM ${table}
             WHERE id = $1 AND "userId" = $2
             ${lock ? 'FOR UPDATE' : ''}`,
            [i, u]
        );

        if (!r) fail('Record not found', 404);

        return r;
    }

    // Business profile
    async function getBusiness(u, conn = db, lock = false) {
        const r = await conn.get(
            `SELECT * FROM businesses
             WHERE "userId" = $1
             ${lock ? 'FOR UPDATE' : ''}`,
            [u]
        );

        if (!r) fail('Business profile not found', 404);

        return {
            ...business.parse(JSON.parse(r.profile)),
            id: r.id,
            userId: u,
            updatedAt: r.updatedAt
        };
    }

    async function updateBusiness(u, b) {
        return db.transaction(async tx => {
            const current = await getBusiness(u, tx, true);

            const v = business.parse({
                ...current,
                ...b
            });

            await tx.run(
                `UPDATE businesses
                 SET profile = $1,
                     "updatedAt" = ${NOW}
                 WHERE "userId" = $2`,
                [JSON.stringify(v), u]
            );

            return getBusiness(u, tx);
        });
    }

    // Customer and product management
    function crud(table, schema) {
        return {
            async list(u) {
                const rows = await db.all(
                    `SELECT * FROM ${table}
                     WHERE "userId" = $1
                     ORDER BY id DESC`,
                    [u]
                );

                return rows.map(parse);
            },

            async get(u, i, conn = db) {
                return parse(
                    await owned(table, u, i, conn)
                );
            },

            async create(u, b) {
                const v = schema.parse(b);

                const r = await db.get(
                    `INSERT INTO ${table}
                        ("userId", data)
                     VALUES ($1, $2)
                     RETURNING *`,
                    [u, JSON.stringify(v)]
                );

                return parse(r);
            },

            async update(u, i, b) {
                return db.transaction(async tx => {
                    const r = await owned(
                        table, u, i, tx, true
                    );

                    const v = schema.parse({
                        ...JSON.parse(r.data),
                        ...b
                    });

                    const updated = await tx.get(
                        `UPDATE ${table}
                         SET data = $1,
                             "updatedAt" = ${NOW}
                         WHERE id = $2
                           AND "userId" = $3
                         RETURNING *`,
                        [JSON.stringify(v), i, u]
                    );

                    return parse(updated);
                });
            },

            async remove(u, i) {
                try {
                    const r = await db.run(
                        `DELETE FROM ${table}
                         WHERE id = $1
                           AND "userId" = $2`,
                        [i, u]
                    );

                    if (!r.changes) {
                        fail('Record not found', 404);
                    }

                    return { id: i };

                } catch (error) {
                    if (error.code === '23503') {
                        fail(
                            'Record is linked to an invoice',
                            409
                        );
                    }

                    throw error;
                }
            }
        };
    }

    const customers = crud('customers', customer);
    const products = crud('products', product);

    // Retrieve complete invoice
    async function getInvoice(u, i, conn = db) {
        const r = await owned(
            'invoices', u, i, conn
        );

        const v = JSON.parse(r.data);

        const rows = await conn.all(
            `SELECT * FROM invoice_items
             WHERE "invoiceId" = $1
             ORDER BY position, id`,
            [i]
        );

        const items = rows.map(x => ({
            ...JSON.parse(x.data),
            id: x.id
        }));

        const paid = await conn.get(
            `SELECT COALESCE(SUM(amount), 0)::bigint AS n
             FROM payments
             WHERE "invoiceId" = $1`,
            [i]
        );

        const amountPaid = paid.n;
        const balanceDue = v.total - amountPaid;

        const c = r.status === 'issued'
            ? v.customerSnapshot
            : await customers.get(u, r.customerId, conn);

        return {
            ...v,
            id: r.id,
            customerId: r.customerId,
            invoiceNumber: r.invoiceNumber,
            status: r.status,
            createdAt: r.createdAt,
            updatedAt: r.updatedAt,
            issuedAt: r.issuedAt,
            items,
            customerName: c?.name || '',
            customerEmail: c?.email || '',
            amountPaid,
            balanceDue,

            paymentStatus:
                balanceDue === 0 && r.status === 'issued'
                    ? 'paid'
                    : amountPaid > 0
                        ? 'partial'
                        : 'unpaid',

            isOverdue:
                r.status === 'issued' &&
                balanceDue > 0 &&
                v.dueDate < today()
        };
    }

    // Invoice history
    async function listInvoices(u) {
        const rows = await db.all(
            `SELECT id FROM invoices
             WHERE "userId" = $1
             ORDER BY id DESC`,
            [u]
        );

        const invoices = [];

        for (const r of rows) {
            invoices.push(
                await getInvoice(u, r.id)
            );
        }

        return invoices;
    }

    // Create or update invoice draft
    async function save(u, i, b) {
        return db.transaction(async tx => {

            if (i) {
                const existing = await owned(
                    'invoices', u, i, tx, true
                );

                if (existing.status !== 'draft') {
                    fail(
                        'Issued invoices cannot be edited',
                        409
                    );
                }
            }

            const v = invoice.parse(b);

            date(v.issueDate);
            date(v.dueDate);

            if (v.dueDate < v.issueDate) {
                fail('Due date precedes issue date');
            }

            await customers.get(
                u, v.customerId, tx
            );

            for (const x of v.items) {
                if (x.productId) {
                    await products.get(
                        u, x.productId, tx
                    );
                }
            }

            const { items, ...totals } = calculate(
                v.items,
                v.taxMode
            );

            const {
                items: ignored,
                ...meta
            } = v;

            const data = JSON.stringify({
                ...meta,
                ...totals
            });

            if (i) {
                await tx.run(
                    `UPDATE invoices
                     SET "customerId" = $1,
                         data = $2,
                         "updatedAt" = ${NOW}
                     WHERE id = $3
                       AND "userId" = $4`,
                    [v.customerId, data, i, u]
                );

                await tx.run(
                    `DELETE FROM invoice_items
                     WHERE "invoiceId" = $1`,
                    [i]
                );

            } else {
                const created = await tx.get(
                    `INSERT INTO invoices
                        ("userId", "customerId", data)
                     VALUES ($1, $2, $3)
                     RETURNING id`,
                    [u, v.customerId, data]
                );

                i = created.id;
            }

            for (let j = 0; j < items.length; j++) {
                const x = items[j];

                await tx.run(
                    `INSERT INTO invoice_items
                        ("invoiceId", "productId",
                         position, data)
                     VALUES ($1, $2, $3, $4)`,
                    [
                        i,
                        x.productId ?? null,
                        j,
                        JSON.stringify({
                            ...x,
                            position: j
                        })
                    ]
                );
            }

            return getInvoice(u, i, tx);
        });
    }

    // Issue invoice and assign unique invoice number
    async function issue(u, i) {
        return db.transaction(async tx => {

            const r = await owned(
                'invoices', u, i, tx, true
            );

            const v = await getInvoice(u, i, tx);

            if (v.status === 'issued') {
                return v;
            }

            const b = await getBusiness(u, tx, true);

            const c = await customers.get(
                u, v.customerId, tx
            );

            if (!b.businessName || v.total <= 0) {
                fail(
                    'Business name and positive invoice total required'
                );
            }

            if (
                ['intra_state', 'inter_state']
                    .includes(v.taxMode) &&
                (
                    !b.gstin ||
                    !v.placeOfSupply ||
                    v.items.some(
                        x => !/^\d{4}(\d{2}){0,2}$/
                            .test(x.hsnSac)
                    )
                )
            ) {
                fail(
                    'GSTIN, place of supply and valid HSN/SAC required'
                );
            }

            const sequence = await tx.get(
                `UPDATE businesses
                 SET sequence = sequence + 1
                 WHERE "userId" = $1
                 RETURNING sequence`,
                [u]
            );

            const number =
                `${b.invoicePrefix}-` +
                `${v.issueDate.slice(0, 4)}-` +
                String(sequence.sequence).padStart(4, '0');

            const data = JSON.stringify({
                ...JSON.parse(r.data),
                businessSnapshot: b,
                customerSnapshot: c
            });

            await tx.run(
                `UPDATE invoices
                 SET status = 'issued',
                     "invoiceNumber" = $1,
                     data = $2,
                     "issuedAt" = ${NOW},
                     "updatedAt" = ${NOW}
                 WHERE id = $3
                   AND "userId" = $4`,
                [number, data, i, u]
            );

            return getInvoice(u, i, tx);
        });
    }

    // Duplicate existing invoice as draft
    async function duplicate(u, i) {
        const v = await getInvoice(u, i);

        return save(u, null, v);
    }

    // Delete draft invoice
    async function deleteInvoice(u, i) {
        return db.transaction(async tx => {
            const r = await owned(
                'invoices', u, i, tx, true
            );

            if (r.status !== 'draft') {
                fail(
                    'Issued invoices cannot be deleted',
                    409
                );
            }

            await tx.run(
                `DELETE FROM invoices
                 WHERE id = $1
                   AND "userId" = $2`,
                [i, u]
            );

            return { id: i };
        });
    }

    // Payment history
    async function listPayments(u, i) {
        if (i) {
            await owned('invoices', u, i);
        }

        const rows = await db.all(
            `SELECT
                 p.*,
                 i."invoiceNumber",
                 i."customerId",
                 i.data AS "invoiceData"
             FROM payments p
             JOIN invoices i
               ON i.id = p."invoiceId"
             WHERE i."userId" = $1
             ${i ? 'AND i.id = $2' : ''}
             ORDER BY p."paymentDate" DESC, p.id DESC`,
            i ? [u, i] : [u]
        );

        return rows.map(
            ({ invoiceData, requestKey, ...p }) => ({
                ...p,
                customerName:
                    JSON.parse(invoiceData)
                        .customerSnapshot?.name || ''
            })
        );
    }

    // Record full or partial payment
    async function addPayment(u, i, b, key) {
        const p = payment.parse(b);

        return db.transaction(async tx => {

            // Serialize payments for the same invoice.
            await owned(
                'invoices', u, i, tx, true
            );

            const v = await getInvoice(u, i, tx);

            if (key) {
                if (
                    typeof key !== 'string' ||
                    key.length > 150
                ) {
                    fail('Invalid idempotency key');
                }

                const existing = await tx.get(
                    `SELECT * FROM payments
                     WHERE "invoiceId" = $1
                       AND "requestKey" = $2`,
                    [i, key]
                );

                if (existing) {
                    if (
                        Object.keys(p).some(
                            k => existing[k] !== p[k]
                        )
                    ) {
                        fail(
                            'Idempotency key already used',
                            409
                        );
                    }

                    return existing;
                }
            }

            date(p.paymentDate);

            if (
                v.status !== 'issued' ||
                p.amount > v.balanceDue ||
                p.paymentDate > today() ||
                p.paymentDate < v.issueDate
            ) {
                fail(
                    'Invalid payment for this invoice',
                    409
                );
            }

            return tx.get(
                `INSERT INTO payments (
                    "invoiceId",
                    amount,
                    "paymentDate",
                    method,
                    reference,
                    notes,
                    "requestKey"
                 )
                 VALUES (
                    $1, $2, $3, $4, $5, $6, $7
                 )
                 RETURNING *`,
                [
                    i,
                    p.amount,
                    p.paymentDate,
                    p.method,
                    p.reference,
                    p.notes,
                    key || null
                ]
            );
        });
    }

    // Dashboard date filters
    function start(period) {
        if (period === 'all') {
            return '0000-01-01';
        }

        const days = {
            '7d': 7,
            '30d': 30,
            '90d': 90,
            '1y': 365
        }[period || '30d'];

        if (!days) fail('Invalid period');

        const d = new Date(
            today() + 'T00:00:00Z'
        );

        d.setUTCDate(
            d.getUTCDate() - days + 1
        );

        return d.toISOString().slice(0, 10);
    }

    function safeAdd(a, b) {
        const result = a + b;

        if (!Number.isSafeInteger(result)) {
            fail('Amount exceeds safe limit');
        }

        return result;
    }

    const sum = (a, k) => a.reduce(
        (s, x) => safeAdd(s, x[k]),
        0
    );

    // Dashboard statistics
    async function summary(u, p) {
        const from = start(p);

        const [a, allPayments, allCustomers] =
            await Promise.all([
                listInvoices(u),
                listPayments(u),
                customers.list(u)
            ]);

        const issued = a.filter(
            x => x.status === 'issued'
        );

        const over = issued.filter(
            x => x.isOverdue
        );

        const payments = allPayments.filter(
            x => x.paymentDate >= from
        );

        return {
            totalRevenue: sum(payments, 'amount'),

            outstandingAmount:
                sum(issued, 'balanceDue'),

            totalInvoices: a.filter(
                x => x.createdAt.slice(0, 10) >= from
            ).length,

            overdueInvoices: over.length,

            overdueAmount:
                sum(over, 'balanceDue'),

            totalCustomers: allCustomers.length,

            draftInvoices: a.filter(
                x => x.status === 'draft'
            ).length,

            paidInvoices: issued.filter(
                x => x.paymentStatus === 'paid'
            ).length
        };
    }

    // Revenue chart
    async function revenue(u, p) {
        const from = start(p);
        const groups = {};

        const payments = await listPayments(u);

        for (const x of payments) {
            if (x.paymentDate >= from) {
                groups[x.paymentDate] = safeAdd(
                    groups[x.paymentDate] || 0,
                    x.amount
                );
            }
        }

        return Object.entries(groups)
            .sort()
            .map(([label, revenue]) => ({
                label,
                revenue
            }));
    }

    // Payment distribution chart
    async function overview(u) {
        const out = {
            paid: 0,
            partial: 0,
            unpaid: 0,
            overdue: 0
        };

        const invoices = await listInvoices(u);

        for (const x of invoices) {
            if (x.status === 'issued') {
                const status =
                    x.paymentStatus === 'paid'
                        ? 'paid'
                        : x.isOverdue
                            ? 'overdue'
                            : x.paymentStatus;

                out[status]++;
            }
        }

        return out;
    }

    return {
        getBusiness,
        updateBusiness,
        customers,
        products,
        getInvoice,
        listInvoices,
        save,
        issue,
        duplicate,
        deleteInvoice,
        listPayments,
        addPayment,
        summary,
        revenue,
        overview
    };
}
