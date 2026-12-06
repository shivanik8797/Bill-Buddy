
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  Link,
  useNavigate,
  useParams,
  useLocation,
} from "react-router-dom";

import {
  ArrowLeft,
  Download,
  Copy,
  Pencil,
  Trash2,
  Plus,
  Send,
  ReceiptText,
  Wallet,
  IndianRupee,
  CalendarDays,
  UserRound,
  CreditCard,
  Clock3,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  FileText,
  Landmark,
  Banknote,
  Smartphone,
  Eye,
  Info,
} from "lucide-react";

import {
  Button,
  Input,
  Select,
  Textarea,
  Panel,
  Alert,
  EmptyState,
  LoadingState,
  ConfirmDialog,
  Modal,
  StatusBadge,
  StatCard,
  DataTable,
  formatCurrency,
  formatDate,
} from "../components/UI.jsx";

import InvoicePreview from "../components/InvoicePreview.jsx";

import {
  invoiceAPI,
  paymentAPI,
  businessAPI,
  customerAPI,
  downloadInvoicePDF,
  getErrorMessage,
} from "../api.js";

/* =========================================
   BILLBUDDY — INVOICE DETAILS

   Design: Dark Editorial
   Currency: INR
   Monetary values: Integer paise
========================================= */

const PAYMENT_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  {
    value: "bank_transfer",
    label: "Bank transfer",
  },
  {
    value: "card",
    label: "Debit / Credit card",
  },
  { value: "cheque", label: "Cheque" },
  { value: "other", label: "Other" },
];

const TEMPLATE_NAMES = {
  classic: "Classic",
  executive: "Executive",
  modern: "Modern",
  creative: "Creative",
};

/* =========================================
   GENERAL HELPERS
========================================= */

function getLocalDate(date = new Date()) {
  const year = date.getFullYear();

  const month = String(
    date.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    date.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function unwrapResponse(response) {
  const body = response?.data;

  if (body?.success === false) {
    throw new Error(
      body.message ||
        "The request could not be completed."
    );
  }

  return body?.data ?? body;
}

function extractInvoice(payload) {
  const invoice =
    payload?.invoice ?? payload;

  if (!invoice || invoice.id == null) {
    throw new Error(
      "The server returned an invalid invoice."
    );
  }

  return invoice;
}

function extractPayments(payload) {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (Array.isArray(payload?.payments)) {
    return payload.payments;
  }

  if (Array.isArray(payload?.items)) {
    return payload.items;
  }

  throw new Error(
    "The server returned invalid payment data."
  );
}

function getError(error) {
  if (
    !error?.response &&
    !error?.request &&
    error?.message
  ) {
    return error.message;
  }

  return getErrorMessage(error);
}

function normalizeStatus(status) {
  return String(status || "")
    .trim()
    .toLowerCase();
}

function getMoney(value, fallback = 0) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return fallback;
  }

  const number = Number(value);

  return (
    Number.isSafeInteger(number) &&
    number >= 0
  )
    ? number
    : fallback;
}

function rupeesToPaise(value) {
  const text = String(value ?? "").trim();

  if (!/^\d+(?:\.\d{0,2})?$/.test(text)) {
    return null;
  }

  const [whole, fraction = ""] =
    text.split(".");

  const amount =
    Number(whole) * 100 +
    Number(fraction.padEnd(2, "0"));

  return Number.isSafeInteger(amount)
    ? amount
    : null;
}

function paiseToRupees(value) {
  return (
    getMoney(value) / 100
  ).toFixed(2);
}

function isValidDate(value) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(
    `${value}T00:00:00Z`
  );

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) ===
      value
  );
}

function getCustomerName(customer) {
  return (
    customer?.name ||
    customer?.businessName ||
    "Customer"
  );
}

function getBusinessName(business) {
  return (
    business?.businessName ||
    business?.name ||
    "Your business"
  );
}

function getInvoiceNumber(invoice) {
  return (
    invoice?.invoiceNumber ||
    `Draft #${invoice?.id ?? ""}`
  );
}

/* =========================================
   INVOICE FINANCIAL SUMMARY
========================================= */

function getFinancialSummary(invoice) {
  const subtotal = getMoney(
    invoice.subtotal ??
      invoice.totals?.subtotal
  );

  const discountTotal = getMoney(
    invoice.discountTotal ??
      invoice.discountAmount ??
      invoice.totals?.discountTotal
  );

  const taxableAmount = getMoney(
    invoice.taxableAmount ??
      invoice.totals?.taxableAmount,
    Math.max(0, subtotal - discountTotal)
  );

  const taxTotal = getMoney(
    invoice.taxTotal ??
      invoice.taxAmount ??
      invoice.totals?.taxTotal
  );

  const total = getMoney(
    invoice.total ??
      invoice.totals?.total,
    taxableAmount + taxTotal
  );

  const amountPaid = getMoney(
    invoice.amountPaid
  );

  const balanceDue = getMoney(
    invoice.balanceDue,
    Math.max(0, total - amountPaid)
  );

  const cgstTotal = getMoney(
    invoice.cgstTotal ??
      invoice.totals?.cgstTotal
  );

  const sgstTotal = getMoney(
    invoice.sgstTotal ??
      invoice.totals?.sgstTotal
  );

  const igstTotal = getMoney(
    invoice.igstTotal ??
      invoice.totals?.igstTotal
  );

  return {
    subtotal,
    discountTotal,
    taxableAmount,
    taxTotal,
    total,
    amountPaid,
    balanceDue,
    cgstTotal,
    sgstTotal,
    igstTotal,
  };
}

/* =========================================
   PAYMENT STATUS
========================================= */

function getDisplayStatus(invoice, summary) {
  const status = normalizeStatus(
    invoice.status
  );

  if (status === "draft") {
    return "draft";
  }

  if (status !== "issued") {
    return status || "unpaid";
  }

  if (summary.balanceDue === 0) {
    return "paid";
  }

  const dueDate = String(
    invoice.dueDate || ""
  ).slice(0, 10);

  if (
    isValidDate(dueDate) &&
    dueDate < getLocalDate()
  ) {
    return "overdue";
  }

  if (summary.amountPaid > 0) {
    return "partial";
  }

  return "unpaid";
}

function getPaymentMethodLabel(method) {
  return (
    PAYMENT_METHODS.find(
      (item) => item.value === method
    )?.label ||
    method ||
    "Other"
  );
}

function getPaymentIcon(method) {
  switch (method) {
    case "cash":
      return Banknote;

    case "upi":
      return Smartphone;

    case "bank_transfer":
    case "cheque":
      return Landmark;

    case "card":
      return CreditCard;

    default:
      return Wallet;
  }
}

/* =========================================
   SNAPSHOT PARSING
========================================= */

function parseSnapshot(value) {
  if (!value) {
    return {};
  }

  if (
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    return value;
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);

      return (
        parsed &&
        typeof parsed === "object" &&
        !Array.isArray(parsed)
      )
        ? parsed
        : {};
    } catch {
      return {};
    }
  }

  return {};
}

/* =========================================
   PAGE DATA LOADING
========================================= */

function useInvoiceDetails(invoiceId) {
  const [data, setData] = useState(null);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const requestRef = useRef(0);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      const requestId =
        ++requestRef.current;

      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
        setData(null);
      }

      setError("");

      try {
        const invoiceResponse =
          await invoiceAPI.getById(
            invoiceId
          );

        const invoice = extractInvoice(
          unwrapResponse(invoiceResponse)
        );

        const isDraft =
          normalizeStatus(invoice.status) ===
          "draft";

        let business = parseSnapshot(
          invoice.businessSnapshot
        );

        let customer = parseSnapshot(
          invoice.customerSnapshot
        );

        let payments = [];

        let paymentError = "";

        if (isDraft) {
          const [
            businessResponse,
            customerResponse,
          ] = await Promise.all([
            businessAPI.get(),

            invoice.customerId
              ? customerAPI.getById(
                  invoice.customerId
                )
              : Promise.resolve(null),
          ]);

          const businessPayload =
            unwrapResponse(businessResponse);

          business =
            businessPayload?.business ??
            businessPayload ??
            {};

          if (customerResponse) {
            const customerPayload =
              unwrapResponse(
                customerResponse
              );

            customer =
              customerPayload?.customer ??
              customerPayload ??
              {};
          }
        } else {
          try {
            const paymentResponse =
              await paymentAPI.getByInvoice(
                invoiceId
              );

            payments = extractPayments(
              unwrapResponse(paymentResponse)
            );
          } catch (paymentRequestError) {
            paymentError = getError(
              paymentRequestError
            );
          }
        }

        if (
          requestId !== requestRef.current
        ) {
          return null;
        }

        const result = {
          invoice: {
            ...invoice,
            businessSnapshot: business,
            customerSnapshot: customer,
          },

          business,
          customer,
          payments,
          paymentError,
        };

        setData(result);

        return result;

      } catch (requestError) {
        if (
          requestId === requestRef.current
        ) {
          setError(
            getError(requestError)
          );
        }

        return null;

      } finally {
        if (
          requestId === requestRef.current
        ) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [invoiceId]
  );

  useEffect(() => {
    load();

    return () => {
      requestRef.current += 1;
    };
  }, [load]);

  return {
    data,
    loading,
    refreshing,
    error,
    reload: load,
  };
}

/* =========================================
   SECTION HEADING
========================================= */

function SectionHeading({
  icon: Icon,
  title,
  description,
  action,
}) {
  return (
    <div className="
      flex flex-wrap items-start
      justify-between gap-3 mb-5
    ">
      <div className="flex items-start gap-3">
        {Icon && (
          <div className="
            w-10 h-10 rounded-lg
            flex items-center justify-center
            bg-[var(--accent-soft)]
            text-[var(--accent-text)]
            shrink-0
          ">
            <Icon
              size={19}
              strokeWidth={1.7}
            />
          </div>
        )}

        <div>
          <h2 className="
            font-editorial text-2xl
          ">
            {title}
          </h2>

          {description && (
            <p className="
              text-xs text-muted mt-1
            ">
              {description}
            </p>
          )}
        </div>
      </div>

      {action}
    </div>
  );
}

/* =========================================
   PAYMENT PROGRESS
========================================= */

function PaymentProgress({
  summary,
  status,
}) {
  const percentage =
    summary.total > 0
      ? Math.min(
          100,
          Math.round(
            (summary.amountPaid /
              summary.total) *
              100
          )
        )
      : 0;

  return (
    <Panel>
      <SectionHeading
        icon={Wallet}
        title="Payment progress"
        description="Track invoice settlement"
        action={
          <StatusBadge status={status} />
        }
      />

      <div className="
        flex items-end justify-between
        gap-3 mb-3
      ">
        <div>
          <p className="text-xs text-muted">
            Amount received
          </p>

          <p className="
            text-2xl font-semibold
            tabular-nums mt-1
          ">
            {formatCurrency(
              summary.amountPaid
            )}
          </p>
        </div>

        <span className="
          text-sm font-semibold
          text-[var(--success)]
        ">
          {percentage}%
        </span>
      </div>

      <div
        role="progressbar"
        aria-label="Invoice payment progress"
        aria-valuenow={percentage}
        aria-valuemin={0}
        aria-valuemax={100}
        className="
          h-2.5 rounded-full
          bg-[var(--bg-primary)]
          overflow-hidden
        "
      >
        <div
          className="
            h-full rounded-full
            bg-[var(--success)]
            transition-all duration-500
          "
          style={{
            width: `${percentage}%`,
          }}
        />
      </div>

      <div className="
        flex justify-between
        text-xs text-muted mt-3
      ">
        <span>
          {formatCurrency(
            summary.amountPaid
          )} paid
        </span>

        <span>
          {formatCurrency(
            summary.total
          )} total
        </span>
      </div>

      <div className="
        mt-5 p-4 rounded-lg
        border border-[var(--border)]
        bg-[var(--bg-primary)]
      ">
        <p className="text-xs text-muted">
          Outstanding balance
        </p>

        <p className={[
          "text-2xl font-semibold",
          "tabular-nums mt-2",
          summary.balanceDue === 0
            ? "text-[var(--success)]"
            : "text-[var(--accent-text)]",
        ].join(" ")}>
          {formatCurrency(
            summary.balanceDue
          )}
        </p>

        {summary.balanceDue === 0 && (
          <div className="
            flex items-center gap-2
            text-xs
            text-[var(--success)] mt-3
          ">
            <CheckCircle2 size={15} />
            Invoice fully settled
          </div>
        )}
      </div>
    </Panel>
  );
}

/* =========================================
   FINANCIAL BREAKDOWN
========================================= */

function AmountRow({
  label,
  amount,
  negative = false,
  color,
}) {
  return (
    <div className="
      flex items-center
      justify-between gap-3
    ">
      <span className="
        text-xs text-secondary
      ">
        {label}
      </span>

      <span
        className="
          text-sm font-medium
          tabular-nums
        "
        style={{ color }}
      >
        {negative && amount > 0
          ? "−"
          : ""}

        {formatCurrency(amount)}
      </span>
    </div>
  );
}

function FinancialBreakdown({
  invoice,
  summary,
}) {
  return (
    <Panel>
      <SectionHeading
        icon={IndianRupee}
        title="Financial breakdown"
        description="Invoice amount and applicable taxes"
      />

      <div className="space-y-4">
        <AmountRow
          label="Subtotal"
          amount={summary.subtotal}
        />

        <AmountRow
          label="Discount"
          amount={summary.discountTotal}
          negative
          color="var(--success)"
        />

        <AmountRow
          label="Taxable amount"
          amount={summary.taxableAmount}
        />

        {invoice.taxMode === "intra_state" ? (
          <>
            <AmountRow
              label="CGST"
              amount={summary.cgstTotal}
            />

            <AmountRow
              label="SGST"
              amount={summary.sgstTotal}
            />
          </>
        ) : invoice.taxMode === "inter_state" ? (
          <AmountRow
            label="IGST"
            amount={summary.igstTotal}
          />
        ) : (
          <AmountRow
            label="Tax"
            amount={summary.taxTotal}
          />
        )}
      </div>

      <div className="
        border-t border-[var(--border)]
        mt-5 pt-5
      ">
        <div className="
          flex items-center
          justify-between gap-3
        ">
          <span className="
            text-sm font-medium
          ">
            Grand total
          </span>

          <span className="
            text-xl font-semibold
            tabular-nums
            text-[var(--cream)]
          ">
            {formatCurrency(
              summary.total
            )}
          </span>
        </div>

        <div className="space-y-3 mt-4">
          <AmountRow
            label="Amount received"
            amount={summary.amountPaid}
            color="var(--success)"
          />

          <AmountRow
            label="Balance due"
            amount={summary.balanceDue}
            color="var(--accent-text)"
          />
        </div>
      </div>
    </Panel>
  );
}

/* =========================================
   INVOICE INFORMATION
========================================= */

function DetailField({
  label,
  value,
}) {
  return (
    <div className="min-w-0">
      <p className="
        text-[11px] uppercase
        tracking-wider text-muted
      ">
        {label}
      </p>

      <p className="
        text-sm text-[var(--text-primary)]
        mt-2 break-words
      ">
        {value || "—"}
      </p>
    </div>
  );
}

function InvoiceInformation({
  invoice,
  status,
}) {
  return (
    <Panel>
      <SectionHeading
        icon={FileText}
        title="Invoice information"
        description="Billing record details"
      />

      <div className="
        grid grid-cols-1
        sm:grid-cols-2 gap-5
      ">
        <DetailField
          label="Invoice number"
          value={getInvoiceNumber(invoice)}
        />

        <div>
          <p className="
            text-[11px] uppercase
            tracking-wider text-muted
            mb-2
          ">
            Status
          </p>

          <StatusBadge status={status} />
        </div>

        <DetailField
          label="Issue date"
          value={
            formatDate(invoice.issueDate)
          }
        />

        <DetailField
          label="Due date"
          value={
            formatDate(invoice.dueDate)
          }
        />

        <DetailField
          label="Currency"
          value="INR — Indian Rupee"
        />

        <DetailField
          label="Template"
          value={
            TEMPLATE_NAMES[
              invoice.template
            ] || "Classic"
          }
        />

        <DetailField
          label="Purchase order"
          value={
            invoice.purchaseOrderNumber ||
            invoice.reference
          }
        />

        <DetailField
          label="Place of supply"
          value={invoice.placeOfSupply}
        />

        <DetailField
          label="Created on"
          value={
            formatDate(invoice.createdAt)
          }
        />

        <DetailField
          label="Last updated"
          value={
            formatDate(invoice.updatedAt)
          }
        />
      </div>
    </Panel>
  );
}

/* =========================================
   CUSTOMER AND BUSINESS DETAILS
========================================= */

function ContactCard({
  title,
  icon: Icon,
  contact,
  name,
}) {
  const address = [
    contact?.address,
    contact?.city,
    contact?.state,
    contact?.postalCode,
    contact?.country,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="
      p-4 rounded-lg
      border border-[var(--border)]
      bg-[var(--bg-primary)]
      min-w-0
    ">
      <div className="
        flex items-center gap-2
        text-xs text-muted mb-4
      ">
        <Icon size={15} />

        {title}
      </div>

      <p className="
        text-sm font-semibold
        break-words
      ">
        {name}
      </p>

      {contact?.email && (
        <p className="
          text-xs text-secondary
          mt-2 break-all
        ">
          {contact.email}
        </p>
      )}

      {contact?.phone && (
        <p className="
          text-xs text-secondary mt-2
        ">
          {contact.phone}
        </p>
      )}

      {address && (
        <p className="
          text-xs text-muted
          mt-3 leading-relaxed
          whitespace-pre-line
        ">
          {address}
        </p>
      )}

      {contact?.gstin && (
        <p className="
          text-xs text-muted mt-3
          break-all
        ">
          GSTIN: {contact.gstin}
        </p>
      )}
    </div>
  );
}

function BillingContacts({
  business,
  customer,
  isDraft,
}) {
  return (
    <Panel>
      <SectionHeading
        icon={UserRound}
        title="Billing contacts"
        description={
          isDraft
            ? "Current business and customer information"
            : "Preserved billing information at issuance"
        }
      />

      <div className="
        grid grid-cols-1
        sm:grid-cols-2 gap-3
      ">
        <ContactCard
          title="Billed from"
          icon={ReceiptText}
          contact={business}
          name={getBusinessName(business)}
        />

        <ContactCard
          title="Billed to"
          icon={UserRound}
          contact={customer}
          name={getCustomerName(customer)}
        />
      </div>
    </Panel>
  );
}

/* =========================================
   INVOICE LINE ITEMS
========================================= */

function InvoiceLineItems({ invoice }) {
  const items = Array.isArray(invoice.items)
    ? invoice.items
    : [];

  const rows = items.map((item, index) => ({
    ...item,

    rowId:
      item.id ??
      `line-item-${index}`,
  }));

  const columns = [
    {
      key: "name",
      label: "Item / Service",

      render: (item) => (
        <div className="min-w-[160px]">
          <p className="
            text-sm font-medium
          ">
            {item.name || "Item"}
          </p>

          {item.description && (
            <p className="
              text-xs text-muted
              mt-1 max-w-[260px]
              whitespace-normal
            ">
              {item.description}
            </p>
          )}

          {(item.hsnSac || item.hsnCode) && (
            <p className="
              text-[10px] text-muted mt-1
            ">
              HSN/SAC: {
                item.hsnSac ||
                item.hsnCode
              }
            </p>
          )}
        </div>
      ),
    },

    {
      key: "quantity",
      label: "Qty",
      align: "right",

      render: (item) => (
        <span className="tabular-nums">
          {item.quantity ?? 0}
        </span>
      ),
    },

    {
      key: "unitPrice",
      label: "Rate",
      align: "right",

      render: (item) =>
        formatCurrency(
          getMoney(item.unitPrice)
        ),
    },

    {
      key: "discount",
      label: "Discount",
      align: "right",

      render: (item) =>
        `${getMoney(
          item.discountRateBps
        ) / 100}%`,
    },

    {
      key: "tax",
      label: "Tax",
      align: "right",

      render: (item) =>
        `${getMoney(
          item.taxRateBps
        ) / 100}%`,
    },

    {
      key: "total",
      label: "Amount",
      align: "right",

      render: (item) => (
        <span className="
          font-semibold tabular-nums
        ">
          {formatCurrency(
            getMoney(
              item.total ??
                item.lineTotal,
              Math.round(
                Number(item.quantity || 0) *
                getMoney(item.unitPrice)
              )
            )
          )}
        </span>
      ),
    },
  ];

  return (
    <Panel>
      <SectionHeading
        icon={ReceiptText}
        title="Invoice line items"
        description={`${items.length} ${
          items.length === 1
            ? "item"
            : "items"
        } included in this invoice`}
      />

      <DataTable
        columns={columns}
        rows={rows}
        rowKey="rowId"
        emptyMessage="No invoice items found."
      />
    </Panel>
  );
}

/* =========================================
   PAYMENT HISTORY
========================================= */

function PaymentHistory({
  payments,
  paymentError,
  canRecordPayment,
  onRecordPayment,
  onRefresh,
  busy,
}) {
  const sortedPayments = useMemo(
    () =>
      [...payments].sort((a, b) => {
        const dateA = new Date(
          a.paymentDate ||
            a.createdAt ||
            0
        ).getTime();

        const dateB = new Date(
          b.paymentDate ||
            b.createdAt ||
            0
        ).getTime();

        return dateB - dateA;
      }),
    [payments]
  );

  const columns = [
    {
      key: "paymentDate",
      label: "Date",

      render: (payment) =>
        formatDate(
          payment.paymentDate ||
            payment.createdAt
        ),
    },

    {
      key: "method",
      label: "Method",

      render: (payment) => {
        const Icon = getPaymentIcon(
          payment.method
        );

        return (
          <div className="
            flex items-center gap-2
            whitespace-nowrap
          ">
            <Icon
              size={16}
              className="
                text-[var(--accent-text)]
              "
            />

            <span>
              {getPaymentMethodLabel(
                payment.method
              )}
            </span>
          </div>
        );
      },
    },

    {
      key: "reference",
      label: "Reference",

      render: (payment) => (
        <div className="max-w-[200px]">
          <p className="break-words">
            {payment.reference || "—"}
          </p>

          {payment.notes && (
            <p className="
              text-xs text-muted
              mt-1 whitespace-normal
            ">
              {payment.notes}
            </p>
          )}
        </div>
      ),
    },

    {
      key: "amount",
      label: "Amount",
      align: "right",

      render: (payment) => (
        <span className="
          font-semibold tabular-nums
          text-[var(--success)]
        ">
          +{formatCurrency(
            getMoney(payment.amount)
          )}
        </span>
      ),
    },
  ];

  return (
    <Panel>
      <SectionHeading
        icon={Wallet}
        title="Payment history"
        description="Recorded payments against this invoice"
        action={
          canRecordPayment && (
            <Button
              variant="secondary"
              icon={Plus}
              disabled={busy}
              onClick={onRecordPayment}
            >
              Record payment
            </Button>
          )
        }
      />

      {paymentError ? (
        <div className="space-y-3">
          <Alert
            type="error"
            title="Unable to load payments"
          >
            {paymentError}
          </Alert>

          <Button
            variant="secondary"
            icon={RefreshCw}
            disabled={busy}
            onClick={onRefresh}
          >
            Retry
          </Button>
        </div>
      ) : sortedPayments.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No payments recorded"
          description="Payments recorded against this invoice will appear here."
          action={
            canRecordPayment && (
              <Button
                icon={Plus}
                disabled={busy}
                onClick={onRecordPayment}
              >
                Record first payment
              </Button>
            )
          }
        />
      ) : (
        <DataTable
          columns={columns}
          rows={sortedPayments}
          rowKey="id"
        />
      )}
    </Panel>
  );
}

/* =========================================
   RECORD PAYMENT MODAL
========================================= */

function RecordPaymentModal({
  open,
  onClose,
  onSubmit,
  balanceDue,
  issueDate,
  loading,
}) {
  const [form, setForm] = useState({
    amount: "",
    paymentDate: getLocalDate(),
    method: "upi",
    reference: "",
    notes: "",
  });

  const [errors, setErrors] =
    useState({});

  const [submitError, setSubmitError] =
    useState("");

  useEffect(() => {
    if (open) {
      setForm({
        amount:
          paiseToRupees(balanceDue),

        paymentDate:
          getLocalDate(),

        method: "upi",

        reference: "",

        notes: "",
      });

      setErrors({});
      setSubmitError("");
    }
  }, [open, balanceDue]);

  const paymentAmount =
    rupeesToPaise(form.amount);

  const remainingBalance =
    paymentAmount === null
      ? balanceDue
      : Math.max(
          0,
          balanceDue - paymentAmount
        );

  function updateField(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));

    setSubmitError("");
  }

  function validate() {
    const nextErrors = {};

    if (
      paymentAmount === null ||
      paymentAmount <= 0
    ) {
      nextErrors.amount =
        "Enter a valid payment amount.";
    } else if (
      paymentAmount > balanceDue
    ) {
      nextErrors.amount =
        "Payment cannot exceed the outstanding balance.";
    }

    if (!isValidDate(form.paymentDate)) {
      nextErrors.paymentDate =
        "Enter a valid payment date.";
    } else if (
      form.paymentDate > getLocalDate()
    ) {
      nextErrors.paymentDate =
        "Payment date cannot be in the future.";
    } else if (
      issueDate &&
      form.paymentDate <
        String(issueDate).slice(0, 10)
    ) {
      nextErrors.paymentDate =
        "Payment date cannot precede the invoice issue date.";
    }

    if (
      !PAYMENT_METHODS.some(
        (method) =>
          method.value === form.method
      )
    ) {
      nextErrors.method =
        "Select a valid payment method.";
    }

    if (form.reference.length > 150) {
      nextErrors.reference =
        "Reference cannot exceed 150 characters.";
    }

    if (form.notes.length > 1000) {
      nextErrors.notes =
        "Notes cannot exceed 1,000 characters.";
    }

    setErrors(nextErrors);

    return (
      Object.keys(nextErrors).length === 0
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (loading || !validate()) {
      return;
    }

    setSubmitError("");

    try {
      await onSubmit({
        amount: paymentAmount,

        paymentDate: form.paymentDate,

        method: form.method,

        reference:
          form.reference.trim(),

        notes:
          form.notes.trim(),
      });

    } catch (error) {
      setSubmitError(
        getError(error)
      );
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record payment"
      description="Add a payment received against this invoice."
      size="md"
      dismissible={!loading}
      closeOnBackdrop={!loading}
      closeOnEscape={!loading}
      footer={
        <div className="
          flex justify-end gap-3
          w-full
        ">
          <Button
            variant="secondary"
            disabled={loading}
            onClick={onClose}
          >
            Cancel
          </Button>

          <Button
            type="submit"
            form="record-payment-form"
            icon={CheckCircle2}
            loading={loading}
          >
            Save payment
          </Button>
        </div>
      }
    >
      <form
        id="record-payment-form"
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        {submitError && (
          <Alert
            type="error"
            title="Payment could not be recorded"
          >
            {submitError}
          </Alert>
        )}

        <div className="
          p-4 rounded-lg
          bg-[var(--accent-soft)]
          border border-[var(--border-light)]
        ">
          <p className="text-xs text-muted">
            Outstanding balance
          </p>

          <p className="
            text-2xl font-semibold
            tabular-nums mt-2
          ">
            {formatCurrency(balanceDue)}
          </p>
        </div>

        <Input
          label="Payment amount (₹)"
          type="number"
          min="0.01"
          max={paiseToRupees(balanceDue)}
          step="0.01"
          value={form.amount}
          required
          disabled={loading}
          error={errors.amount}
          onChange={(event) =>
            updateField(
              "amount",
              event.target.value
            )
          }
        />

        <button
          type="button"
          disabled={loading}
          className="
            text-xs
            text-[var(--accent-text)]
            hover:underline
          "
          onClick={() =>
            updateField(
              "amount",
              paiseToRupees(balanceDue)
            )
          }
        >
          Use full outstanding amount
        </button>

        <Input
          label="Payment date"
          type="date"
          value={form.paymentDate}
          min={
            issueDate
              ? String(issueDate).slice(0, 10)
              : undefined
          }
          max={getLocalDate()}
          required
          disabled={loading}
          error={errors.paymentDate}
          onChange={(event) =>
            updateField(
              "paymentDate",
              event.target.value
            )
          }
        />

        <Select
          label="Payment method"
          options={PAYMENT_METHODS}
          value={form.method}
          required
          disabled={loading}
          error={errors.method}
          onChange={(event) =>
            updateField(
              "method",
              event.target.value
            )
          }
        />

        <Input
          label="Transaction reference"
          placeholder="UPI ID, transaction ID or cheque number"
          value={form.reference}
          maxLength={150}
          disabled={loading}
          error={errors.reference}
          onChange={(event) =>
            updateField(
              "reference",
              event.target.value
            )
          }
        />

        <Textarea
          label="Notes"
          placeholder="Optional payment information"
          rows={3}
          value={form.notes}
          maxLength={1000}
          disabled={loading}
          error={errors.notes}
          onChange={(event) =>
            updateField(
              "notes",
              event.target.value
            )
          }
        />

        <div className="
          p-4 rounded-lg
          border border-[var(--border)]
          bg-[var(--bg-primary)]
          space-y-3
        ">
          <AmountRow
            label="Current balance"
            amount={balanceDue}
          />

          <AmountRow
            label="Payment amount"
            amount={paymentAmount ?? 0}
            negative
            color="var(--success)"
          />

          <div className="
            border-t border-[var(--border)]
            pt-3
          ">
            <AmountRow
              label="Remaining balance"
              amount={remainingBalance}
              color="var(--accent-text)"
            />
          </div>

          {paymentAmount === balanceDue &&
            balanceDue > 0 && (
              <div className="
                flex items-center gap-2
                text-xs
                text-[var(--success)]
              ">
                <CheckCircle2 size={15} />

                This payment will fully
                settle the invoice.
              </div>
            )}
        </div>

        <div className="
          flex items-start gap-2
          text-xs text-muted
          leading-relaxed
        ">
          <Info
            size={16}
            className="shrink-0 mt-0.5"
          />

          BillBuddy records payments
          received outside the application.
          It does not process or transfer money.
        </div>
      </form>
    </Modal>
  );
}

/* =========================================
   INVOICE NOTES
========================================= */

function InvoiceNotes({ invoice }) {
  if (!invoice.notes && !invoice.terms) {
    return null;
  }

  return (
    <Panel>
      <SectionHeading
        icon={FileText}
        title="Notes & terms"
        description="Additional billing instructions"
      />

      <div className="space-y-5">
        {invoice.notes && (
          <div>
            <p className="
              text-xs font-semibold mb-2
            ">
              Customer notes
            </p>

            <p className="
              text-sm text-secondary
              whitespace-pre-wrap
              break-words leading-relaxed
            ">
              {invoice.notes}
            </p>
          </div>
        )}

        {invoice.terms && (
          <div>
            <p className="
              text-xs font-semibold mb-2
            ">
              Payment terms
            </p>

            <p className="
              text-sm text-secondary
              whitespace-pre-wrap
              break-words leading-relaxed
            ">
              {invoice.terms}
            </p>
          </div>
        )}
      </div>
    </Panel>
  );
}

/* =========================================
   MAIN DETAILS WORKSPACE
========================================= */

function InvoiceDetailsWorkspace({
  data,
  refreshing,
  refreshError,
  reload,
}) {
  const navigate = useNavigate();
  const location = useLocation();

  const {
    invoice,
    business,
    customer,
    payments,
    paymentError,
  } = data;

  const [notification, setNotification] =
    useState(null);

  const [action, setAction] =
    useState("");

  const [paymentModal, setPaymentModal] =
    useState(false);

  const [deleteDialog, setDeleteDialog] =
    useState(false);

  const [duplicateDialog, setDuplicateDialog] =
    useState(false);

  const [issueDialog, setIssueDialog] =
    useState(false);

  const [activeView, setActiveView] =
    useState("details");

  const actionLockRef = useRef(false);

  const mountedRef = useRef(true);

  const busy =
    Boolean(action) || refreshing;

  const invoiceStatus = normalizeStatus(
    invoice.status
  );

  const isDraft =
    invoiceStatus === "draft";

  const isIssued =
    invoiceStatus === "issued";

  const summary = useMemo(
    () => getFinancialSummary(invoice),
    [invoice]
  );

  const status = getDisplayStatus(
    invoice,
    summary
  );

  const canRecordPayment =
    isIssued &&
    summary.balanceDue > 0 &&
    !paymentError &&
    !refreshError;

  /* =========================================
     LIFECYCLE
  ========================================= */

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const previousTitle = document.title;

    document.title =
      `${getInvoiceNumber(invoice)} — BillBuddy`;

    return () => {
      document.title = previousTitle;
    };
  }, [invoice.id, invoice.invoiceNumber]);

  useEffect(() => {
    if (location.state?.issued) {
      setNotification({
        type: "success",

        title: "Invoice issued successfully",

        message:
          `${getInvoiceNumber(invoice)} is now an official billing record.`,
      });
    }
  }, [location.state, invoice.id]);

  /* =========================================
     ACTION LOCK
  ========================================= */

  function beginAction(name) {
    if (
      actionLockRef.current ||
      refreshing
    ) {
      return false;
    }

    actionLockRef.current = true;

    setAction(name);
    setNotification(null);

    return true;
  }

  function endAction() {
    actionLockRef.current = false;

    if (mountedRef.current) {
      setAction("");
    }
  }

  function showError(title, error) {
    if (!mountedRef.current) {
      return;
    }

    setNotification({
      type: "error",
      title,
      message: getError(error),
    });
  }

  /* =========================================
     DOWNLOAD OFFICIAL PDF
  ========================================= */

  async function handleDownloadPDF() {
    if (
      !isIssued ||
      !beginAction("download")
    ) {
      return;
    }

    try {
      await downloadInvoicePDF(
        invoice.id,
        invoice.invoiceNumber
      );

      if (mountedRef.current) {
        setNotification({
          type: "success",

          title: "PDF download started",

          message:
            "Your official invoice PDF has been generated.",
        });
      }

    } catch (error) {
      showError(
        "Unable to download invoice",
        error
      );

    } finally {
      endAction();
    }
  }

  /* =========================================
     DUPLICATE INVOICE
  ========================================= */

  async function handleDuplicate() {
    if (!beginAction("duplicate")) {
      return;
    }

    try {
      const response =
        await invoiceAPI.duplicate(
          invoice.id
        );

      const duplicate = extractInvoice(
        unwrapResponse(response)
      );

      if (
        normalizeStatus(
          duplicate.status
        ) !== "draft"
      ) {
        throw new Error(
          "The server did not return a new draft."
        );
      }

      if (!mountedRef.current) {
        return;
      }

      setDuplicateDialog(false);

      navigate(
        `/dashboard/invoices/${duplicate.id}/edit`,
        {
          state: {
            duplicated: true,
          },
        }
      );

    } catch (error) {
      setDuplicateDialog(false);

      showError(
        "Unable to duplicate invoice",
        error
      );

    } finally {
      endAction();
    }
  }

  /* =========================================
     DELETE DRAFT
  ========================================= */

  async function handleDelete() {
    if (
      !isDraft ||
      !beginAction("delete")
    ) {
      return;
    }

    try {
      const response =
        await invoiceAPI.delete(
          invoice.id
        );

      unwrapResponse(response);

      if (!mountedRef.current) {
        return;
      }

      setDeleteDialog(false);

      navigate(
        "/dashboard/invoices",
        {
          replace: true,

          state: {
            deleted: true,
          },
        }
      );

    } catch (error) {
      setDeleteDialog(false);

      showError(
        "Unable to delete draft",
        error
      );

    } finally {
      endAction();
    }
  }

  /* =========================================
     ISSUE SAVED DRAFT
  ========================================= */

  async function handleIssue() {
    if (
      !isDraft ||
      !beginAction("issue")
    ) {
      return;
    }

    try {
      const response =
        await invoiceAPI.issue(
          invoice.id
        );

      const issued = extractInvoice(
        unwrapResponse(response)
      );

      if (
        normalizeStatus(
          issued.status
        ) !== "issued" ||
        !issued.invoiceNumber
      ) {
        throw new Error(
          "The server did not confirm invoice issuance."
        );
      }

      if (!mountedRef.current) {
        return;
      }

      setIssueDialog(false);

      const updated = await reload({
        silent: true,
      });

      if (!mountedRef.current) {
        return;
      }

      setNotification({
        type: updated
          ? "success"
          : "warning",

        title: "Invoice issued",

        message: updated
          ? `${issued.invoiceNumber} is now an official invoice.`
          : "The invoice was issued, but the page could not refresh. Refresh before taking another action.",
      });

    } catch (error) {
      setIssueDialog(false);

      const updated = await reload({
        silent: true,
      });

      if (!mountedRef.current) {
        return;
      }

      if (
        normalizeStatus(
          updated?.invoice?.status
        ) === "issued"
      ) {
        setNotification({
          type: "success",
          title: "Invoice issued",
          message:
            "The server confirmed that the invoice has been issued.",
        });
      } else {
        showError(
          "Unable to confirm invoice issuance",
          error
        );
      }

    } finally {
      endAction();
    }
  }

  /* =========================================
     RECORD PAYMENT
  ========================================= */

  async function handleRecordPayment(payload) {
    if (!canRecordPayment) {
      throw new Error(
        "This invoice cannot receive another payment."
      );
    }

    if (!beginAction("payment")) {
      throw new Error(
        "Another operation is in progress."
      );
    }

    try {
      let response;

      try {
        response = await paymentAPI.create(
          invoice.id,
          payload
        );

        unwrapResponse(response);

      } catch (requestError) {
        if (
          !requestError?.response ||
          requestError.response.status >= 500
        ) {
          if (mountedRef.current) {
            setPaymentModal(false);
          }

          await reload({
            silent: true,
          });

          if (mountedRef.current) {
            setNotification({
              type: "warning",

              title: "Payment result uncertain",

              message:
                "The request may have reached the server. Check the payment history before recording the same payment again.",
            });
          }

          return;
        }

        throw requestError;
      }

      if (!mountedRef.current) {
        return;
      }

      setPaymentModal(false);

      const updated = await reload({
        silent: true,
      });

      if (!mountedRef.current) {
        return;
      }

      const fullyPaid =
        updated &&
        getFinancialSummary(
          updated.invoice
        ).balanceDue === 0;

      setNotification({
        type: updated
          ? "success"
          : "warning",

        title: fullyPaid
          ? "Invoice fully paid"
          : "Payment recorded",

        message: updated
          ? `${formatCurrency(payload.amount)} has been recorded successfully.`
          : "Payment was recorded, but the invoice could not refresh. Refresh before recording another payment.",
      });

    } finally {
      endAction();
    }
  }

  /* =========================================
     RENDER DETAILS
  ========================================= */

  return (
    <div className="
      w-full min-w-0 pb-8
      animate-fade-in
    ">
      {/* BACK LINK */}

      <Link
        to="/dashboard/invoices"
        className="
          inline-flex items-center gap-2
          text-xs text-muted
          hover:text-[var(--accent-text)]
          transition-colors mb-5
        "
      >
        <ArrowLeft size={16} />

        Back to invoices
      </Link>

      {/* PAGE HEADER */}

      <div className="
        flex flex-col
        xl:flex-row xl:items-end
        justify-between gap-5 mb-6
      ">
        <div>
          <p className="eyebrow mb-3">
            Billing record
          </p>

          <div className="
            flex flex-wrap items-center gap-3
          ">
            <h1 className="page-heading">
              {getInvoiceNumber(invoice)}

              <span className="text-accent">
                .
              </span>
            </h1>

            <StatusBadge status={status} />
          </div>

          <p className="
            page-description mt-2
          ">
            Invoice for {
              getCustomerName(customer)
            }
          </p>
        </div>

        <div className="
          flex flex-wrap items-center gap-2
        ">
          <Button
            variant="ghost"
            icon={RefreshCw}
            loading={refreshing}
            disabled={busy}
            onClick={() =>
              reload({ silent: true })
            }
          >
            Refresh
          </Button>

          <Button
            variant="secondary"
            icon={Copy}
            disabled={busy}
            loading={action === "duplicate"}
            onClick={() =>
              setDuplicateDialog(true)
            }
          >
            Duplicate
          </Button>

          {isDraft ? (
            <>
              <Button
                variant="danger"
                icon={Trash2}
                disabled={busy || !!refreshError}
                onClick={() =>
                  setDeleteDialog(true)
                }
              >
                Delete
              </Button>

              <Button
                variant="secondary"
                icon={Pencil}
                disabled={busy || !!refreshError}
                onClick={() =>
                  navigate(
                    `/dashboard/invoices/${invoice.id}/edit`
                  )
                }
              >
                Edit draft
              </Button>

              <Button
                icon={Send}
                loading={action === "issue"}
                disabled={busy || !!refreshError}
                onClick={() =>
                  setIssueDialog(true)
                }
              >
                Issue invoice
              </Button>
            </>
          ) : isIssued ? (
            <>
              <Button
                variant="secondary"
                icon={Download}
                loading={action === "download"}
                disabled={busy}
                onClick={handleDownloadPDF}
              >
                Download PDF
              </Button>

              {canRecordPayment && (
                <Button
                  icon={Plus}
                  disabled={busy}
                  onClick={() =>
                    setPaymentModal(true)
                  }
                >
                  Record payment
                </Button>
              )}
            </>
          ) : null}
        </div>
      </div>

      {/* NOTIFICATIONS */}

      {notification && (
        <div className="mb-5">
          <Alert
            type={notification.type}
            title={notification.title}
            onClose={() =>
              setNotification(null)
            }
          >
            {notification.message}
          </Alert>
        </div>
      )}

      {refreshError && (
        <div className="mb-5">
          <Alert
            type="warning"
            title="Invoice data may be outdated"
          >
            {refreshError}
            {" "}Refresh the invoice before
            performing financial operations.
          </Alert>
        </div>
      )}

      {/* DRAFT NOTICE */}

      {isDraft && (
        <div className="mb-5">
          <Alert
            type="info"
            title="This invoice is a draft"
          >
            You can edit or delete this invoice
            before issuing it. An official
            invoice number will be assigned
            when it is issued.
          </Alert>
        </div>
      )}

      {/* OVERDUE NOTICE */}

      {status === "overdue" && (
        <div className="mb-5">
          <Alert
            type="warning"
            title="Payment overdue"
          >
            This invoice was due on {
              formatDate(invoice.dueDate)
            }.
            {" "}An outstanding balance of {
              formatCurrency(
                summary.balanceDue
              )
            } remains.
          </Alert>
        </div>
      )}

      {/* FINANCIAL STAT CARDS */}

      <div className="
        grid grid-cols-1
        sm:grid-cols-2
        xl:grid-cols-4 gap-4 mb-6
      ">
        <StatCard
          label="Invoice total"
          value={
            formatCurrency(summary.total)
          }
          icon={IndianRupee}
          description="Total billed amount"
        />

        <StatCard
          label="Amount received"
          value={
            formatCurrency(
              summary.amountPaid
            )
          }
          icon={Wallet}
          description="Recorded payments"
        />

        <StatCard
          label="Balance due"
          value={
            formatCurrency(
              summary.balanceDue
            )
          }
          icon={Clock3}
          description={
            status === "paid"
              ? "Fully settled"
              : "Outstanding amount"
          }
        />

        <StatCard
          label="Due date"
          value={
            formatDate(invoice.dueDate)
          }
          icon={CalendarDays}
          description={
            status === "overdue"
              ? "Payment overdue"
              : "Payment deadline"
          }
        />
      </div>

      {/* DETAILS / PREVIEW SWITCH */}

      <div className="
        flex items-center gap-2
        border-b border-[var(--border)]
        mb-6
      ">
        {[
          {
            id: "details",
            label: "Invoice details",
            icon: FileText,
          },
          {
            id: "preview",
            label: "Invoice preview",
            icon: Eye,
          },
        ].map((tab) => {
          const Icon = tab.icon;

          const active =
            activeView === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() =>
                setActiveView(tab.id)
              }
              className={[
                "flex items-center gap-2",
                "px-4 py-3 text-xs",
                "border-b-2 transition-colors",
                active
                  ? "border-[var(--terracotta)] text-[var(--accent-text)]"
                  : "border-transparent text-muted hover:text-[var(--cream)]",
              ].join(" ")}
            >
              <Icon size={16} />

              {tab.label}
            </button>
          );
        })}
      </div>

      {/* DETAILS VIEW */}

      {activeView === "details" && (
        <div className="
          grid grid-cols-1
          xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]
          gap-5 items-start
        ">
          {/* LEFT COLUMN */}

          <div className="
            min-w-0 space-y-5
          ">
            <InvoiceInformation
              invoice={invoice}
              status={status}
            />

            <BillingContacts
              business={business}
              customer={customer}
              isDraft={isDraft}
            />

            <InvoiceLineItems
              invoice={invoice}
            />

            {isIssued && (
              <PaymentHistory
                payments={payments}
                paymentError={paymentError}
                canRecordPayment={
                  canRecordPayment
                }
                onRecordPayment={() =>
                  setPaymentModal(true)
                }
                onRefresh={() =>
                  reload({ silent: true })
                }
                busy={busy}
              />
            )}

            <InvoiceNotes
              invoice={invoice}
            />
          </div>

          {/* RIGHT COLUMN */}

          <div className="
            min-w-0 space-y-5
          ">
            {isIssued && (
              <PaymentProgress
                summary={summary}
                status={status}
              />
            )}

            <FinancialBreakdown
              invoice={invoice}
              summary={summary}
            />

            <Panel>
              <SectionHeading
                icon={Eye}
                title="Invoice document"
                description={
                  TEMPLATE_NAMES[
                    invoice.template
                  ] || "Classic"
                }
              />

              <div className="
                rounded-lg
                bg-[var(--bg-primary)]
                border border-[var(--border)]
                p-5 text-center
              ">
                <div className="
                  w-14 h-14 mx-auto
                  rounded-xl
                  bg-[var(--accent-soft)]
                  text-[var(--accent-text)]
                  flex items-center
                  justify-center
                ">
                  <ReceiptText size={28} />
                </div>

                <p className="
                  text-sm font-medium mt-4
                ">
                  {getInvoiceNumber(invoice)}
                </p>

                <p className="
                  text-xs text-muted mt-2
                ">
                  A4 invoice document
                </p>

                <div className="
                  flex flex-col gap-2 mt-5
                ">
                  <Button
                    variant="secondary"
                    icon={Eye}
                    onClick={() =>
                      setActiveView("preview")
                    }
                  >
                    View invoice
                  </Button>

                  {isIssued && (
                    <Button
                      icon={Download}
                      disabled={busy}
                      loading={
                        action === "download"
                      }
                      onClick={
                        handleDownloadPDF
                      }
                    >
                      Download PDF
                    </Button>
                  )}
                </div>
              </div>
            </Panel>

            {isIssued && (
              <div className="
                p-4 rounded-lg
                border border-[var(--border)]
                bg-[var(--bg-secondary)]
                flex items-start gap-3
              ">
                <CheckCircle2
                  size={19}
                  className="
                    text-[var(--success)]
                    shrink-0
                  "
                />

                <div>
                  <p className="
                    text-xs font-semibold
                  ">
                    Permanent billing record
                  </p>

                  <p className="
                    text-xs text-muted
                    leading-relaxed mt-2
                  ">
                    Issued invoice details
                    cannot be edited or deleted.
                    You can record payments or
                    duplicate this invoice to
                    create a new draft.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PREVIEW VIEW */}

      {activeView === "preview" && (
        <div className="
          max-w-[1000px] mx-auto
          min-w-0
        ">
          <div className="
            flex flex-wrap items-center
            justify-between gap-3 mb-4
          ">
            <div>
              <p className="eyebrow">
                Document preview
              </p>

              <p className="
                text-xs text-muted mt-2
              ">
                {
                  TEMPLATE_NAMES[
                    invoice.template
                  ] || "Classic"
                }
                {" "}template · A4
              </p>
            </div>

            {isIssued && (
              <Button
                icon={Download}
                disabled={busy}
                loading={
                  action === "download"
                }
                onClick={handleDownloadPDF}
              >
                Download official PDF
              </Button>
            )}
          </div>

          <div className="
            rounded-xl
            border border-[var(--border)]
            bg-[var(--bg-tertiary)]
            p-3 sm:p-6
            overflow-x-auto
          ">
            <InvoicePreview
              invoice={invoice}
              business={business}
              customer={customer}
              template={
                invoice.template || "classic"
              }
              showLabel={false}
            />
          </div>

          <p className="
            text-xs text-muted
            text-center mt-4
          ">
            {isDraft
              ? "Draft preview — not an official issued invoice."
              : "Download the official PDF for printing and sharing."}
          </p>
        </div>
      )}

      {/* PAYMENT MODAL */}

      <RecordPaymentModal
        open={paymentModal}
        onClose={() => {
          if (action !== "payment") {
            setPaymentModal(false);
          }
        }}
        onSubmit={handleRecordPayment}
        balanceDue={summary.balanceDue}
        issueDate={invoice.issueDate}
        loading={action === "payment"}
      />

      {/* DUPLICATE CONFIRMATION */}

      <ConfirmDialog
        open={duplicateDialog}
        onClose={() => {
          if (action !== "duplicate") {
            setDuplicateDialog(false);
          }
        }}
        onConfirm={handleDuplicate}
        title="Duplicate this invoice?"
        description="Create a new editable draft using the billing items and details from this invoice. Existing payments and the official invoice number will not be copied."
        confirmLabel="Create duplicate"
        cancelLabel="Cancel"
        loading={action === "duplicate"}
        danger={false}
      />

      {/* DELETE CONFIRMATION */}

      <ConfirmDialog
        open={deleteDialog}
        onClose={() => {
          if (action !== "delete") {
            setDeleteDialog(false);
          }
        }}
        onConfirm={handleDelete}
        title="Delete this draft?"
        description="This draft invoice and its line items will be permanently deleted. This action cannot be undone."
        confirmLabel="Delete draft"
        cancelLabel="Keep draft"
        loading={action === "delete"}
        danger
      />

      {/* ISSUE CONFIRMATION */}

      <ConfirmDialog
        open={issueDialog}
        onClose={() => {
          if (action !== "issue") {
            setIssueDialog(false);
          }
        }}
        onConfirm={handleIssue}
        title="Issue this invoice?"
        description={`Issue this invoice for ${formatCurrency(
          summary.total
        )}? An official invoice number will be assigned, and the billing details will become permanent.`}
        confirmLabel="Issue invoice"
        cancelLabel="Cancel"
        loading={action === "issue"}
        danger={false}
      />
    </div>
  );
}

/* =========================================
   MAIN PAGE ENTRY POINT
========================================= */

export default function InvoiceDetails() {
  const { id } = useParams();

  const {
    data,
    loading,
    refreshing,
    error,
    reload,
  } = useInvoiceDetails(id);

  if (loading) {
    return (
      <LoadingState
        message="Loading invoice details..."
      />
    );
  }

  if (!data) {
    return (
      <Panel>
        <EmptyState
          icon={AlertCircle}
          title="Unable to load invoice"
          description={
            error ||
            "This invoice may not exist or may be unavailable."
          }
          action={
            <div className="
              flex flex-wrap gap-3
            ">
              <Button
                icon={RefreshCw}
                onClick={() => reload()}
              >
                Try again
              </Button>

              <Link
                to="/dashboard/invoices"
                className="btn btn-secondary"
              >
                Back to invoices
              </Link>
            </div>
          }
        />
      </Panel>
    );
  }

  return (
    <InvoiceDetailsWorkspace
      key={id}
      data={data}
      refreshing={refreshing}
      refreshError={error}
      reload={reload}
    />
  );
}
