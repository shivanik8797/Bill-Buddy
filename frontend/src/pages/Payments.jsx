
import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";

import { Link } from "react-router-dom";

import {
  Wallet,
  IndianRupee,
  CreditCard,
  Banknote,
  Landmark,
  Smartphone,
  ReceiptText,
  Clock3,
  AlertCircle,
  Plus,
  RefreshCw,
  ArrowUpRight,
  CheckCircle2,
  CalendarDays,
  Search,
  Info,
  CircleDollarSign,
} from "lucide-react";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";

import {
  Button,
  IconButton,
  Input,
  Select,
  Textarea,
  Panel,
  PageHeader,
  StatCard,
  SearchInput,
  DataTable,
  Pagination,
  EmptyState,
  LoadingState,
  Alert,
  Modal,
  StatusBadge,
  formatCurrency,
  formatDate,
} from "../components/UI.jsx";

import {
  paymentAPI,
  invoiceAPI,
  getErrorMessage,
} from "../api.js";

/* =========================================
   BILLBUDDY — PAYMENT MANAGEMENT

   Theme: Dark Editorial
   Currency: INR
   Storage: Integer paise
   Payment processing: Manual recording
========================================= */

const PAGE_SIZE = 10;

const PAYMENT_METHODS = [
  {
    value: "upi",
    label: "UPI",
    icon: Smartphone,
    color: "#c76d3a",
  },
  {
    value: "bank_transfer",
    label: "Bank transfer",
    icon: Landmark,
    color: "#d7bfa6",
  },
  {
    value: "cash",
    label: "Cash",
    icon: Banknote,
    color: "#8bb69a",
  },
  {
    value: "card",
    label: "Card",
    icon: CreditCard,
    color: "#92b1cc",
  },
  {
    value: "cheque",
    label: "Cheque",
    icon: ReceiptText,
    color: "#dfb36f",
  },
  {
    value: "other",
    label: "Other",
    icon: Wallet,
    color: "#82786f",
  },
];

const DATE_OPTIONS = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "month", label: "This month" },
  { value: "year", label: "This year" },
  { value: "custom", label: "Custom range" },
];

/* =========================================
   GENERAL HELPERS
========================================= */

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

function extractRecords(payload, key) {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (Array.isArray(payload?.[key])) {
    return payload[key];
  }

  if (Array.isArray(payload?.items)) {
    return payload.items;
  }

  throw new Error(
    `The server returned invalid ${key} data.`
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

function getMoney(value) {
  const amount = Number(value);

  return (
    Number.isSafeInteger(amount) &&
    amount >= 0
  )
    ? amount
    : 0;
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

function normalizeDate(value) {
  if (!value) {
    return "";
  }

  const text = String(value);

  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return text;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? ""
    : getLocalDate(date);
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(
    `${value}T00:00:00`
  );

  return (
    !Number.isNaN(date.getTime()) &&
    getLocalDate(date) === value
  );
}

function getPaymentMethod(value) {
  return (
    PAYMENT_METHODS.find(
      (method) => method.value === value
    ) ||
    PAYMENT_METHODS.find(
      (method) => method.value === "other"
    )
  );
}

function getPaymentDate(payment) {
  return (
    payment.paymentDate ||
    payment.createdAt ||
    ""
  );
}

function getInvoiceStatus(invoice) {
  return String(
    invoice.status || ""
  ).toLowerCase();
}

function isIssuedInvoice(invoice) {
  return [
    "issued",
    "unpaid",
    "partial",
    "partially_paid",
    "partially-paid",
    "paid",
    "overdue",
  ].includes(
    getInvoiceStatus(invoice)
  );
}

function getInvoiceBalance(invoice) {
  const total = getMoney(invoice.total);

  const paid = getMoney(
    invoice.amountPaid
  );

  if (invoice.balanceDue != null) {
    return Math.min(
      total,
      getMoney(invoice.balanceDue)
    );
  }

  return Math.max(0, total - paid);
}

function isOverdueInvoice(invoice) {
  if (
    !isIssuedInvoice(invoice) ||
    getInvoiceBalance(invoice) <= 0
  ) {
    return false;
  }

  const dueDate = normalizeDate(
    invoice.dueDate
  );

  return Boolean(
    dueDate &&
    dueDate < getLocalDate()
  );
}

function getInvoiceNumber(invoice) {
  return (
    invoice.invoiceNumber ||
    `Invoice #${invoice.id}`
  );
}

function getCustomerName(invoice) {
  return (
    invoice.customerName ||
    invoice.customerSnapshot?.name ||
    invoice.customer?.name ||
    invoice.customerSnapshot?.businessName ||
    "Unknown customer"
  );
}

function getDisplayStatus(invoice) {
  if (isOverdueInvoice(invoice)) {
    return "overdue";
  }

  const balance =
    getInvoiceBalance(invoice);

  const total =
    getMoney(invoice.total);

  if (balance === 0) {
    return "paid";
  }

  if (balance < total) {
    return "partial";
  }

  return "unpaid";
}

/* =========================================
   DATE FILTER HELPERS
========================================= */

function getDateRange(
  period,
  customStart,
  customEnd
) {
  const today = new Date();

  const end = getLocalDate(today);

  if (period === "all") {
    return {
      start: "",
      end: "",
    };
  }

  if (period === "custom") {
    return {
      start: customStart,
      end: customEnd,
    };
  }

  if (period === "today") {
    return {
      start: end,
      end,
    };
  }

  const start = new Date(today);

  if (period === "7d") {
    start.setDate(
      start.getDate() - 6
    );
  }

  if (period === "30d") {
    start.setDate(
      start.getDate() - 29
    );
  }

  if (period === "month") {
    start.setDate(1);
  }

  if (period === "year") {
    start.setMonth(0, 1);
  }

  return {
    start: getLocalDate(start),
    end,
  };
}

/* =========================================
   PAYMENTS DATA HOOK
========================================= */

function usePaymentData() {
  const [payments, setPayments] =
    useState([]);

  const [invoices, setInvoices] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [hasLoaded, setHasLoaded] =
    useState(false);

  const requestRef = useRef(0);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      const requestId =
        ++requestRef.current;

      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const [
          paymentResponse,
          invoiceResponse,
        ] = await Promise.all([
          paymentAPI.getAll(),
          invoiceAPI.getAll(),
        ]);

        const paymentRecords =
          extractRecords(
            unwrapResponse(paymentResponse),
            "payments"
          );

        const invoiceRecords =
          extractRecords(
            unwrapResponse(invoiceResponse),
            "invoices"
          );

        if (
          requestId !== requestRef.current
        ) {
          return false;
        }

        setPayments(paymentRecords);
        setInvoices(invoiceRecords);
        setHasLoaded(true);

        return true;

      } catch (requestError) {
        if (
          requestId === requestRef.current
        ) {
          setError(
            getError(requestError)
          );
        }

        return false;

      } finally {
        if (
          requestId === requestRef.current
        ) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    load();

    return () => {
      requestRef.current += 1;
    };
  }, [load]);

  return {
    payments,
    invoices,
    loading,
    refreshing,
    error,
    hasLoaded,
    reload: load,
  };
}

/* =========================================
   PAYMENT METHOD LABEL
========================================= */

function PaymentMethodLabel({ method }) {
  const config =
    getPaymentMethod(method);

  const Icon = config.icon;

  return (
    <span className="
      inline-flex items-center
      gap-2 text-xs text-secondary
      whitespace-nowrap
    ">
      <span
        className="
          w-8 h-8 rounded-lg
          flex items-center
          justify-center shrink-0
        "
        style={{
          background:
            `${config.color}18`,
          color: config.color,
        }}
      >
        <Icon
          size={15}
          strokeWidth={1.8}
        />
      </span>

      {config.label}
    </span>
  );
}

/* =========================================
   PAYMENT STATISTICS
========================================= */

function PaymentStatistics({
  payments,
  invoices,
  available,
}) {
  const issuedInvoices =
    invoices.filter(isIssuedInvoice);

  const totalCollected =
    payments.reduce(
      (sum, payment) =>
        sum + getMoney(payment.amount),
      0
    );

  const outstanding =
    issuedInvoices.reduce(
      (sum, invoice) =>
        sum + getInvoiceBalance(invoice),
      0
    );

  const overdueInvoices =
    issuedInvoices.filter(
      isOverdueInvoice
    );

  const overdueAmount =
    overdueInvoices.reduce(
      (sum, invoice) =>
        sum + getInvoiceBalance(invoice),
      0
    );

  const pendingCount =
    issuedInvoices.filter(
      (invoice) =>
        getInvoiceBalance(invoice) > 0
    ).length;

  const money = (value) =>
    available
      ? formatCurrency(value)
      : "—";

  return (
    <div className="
      grid grid-cols-1
      sm:grid-cols-2
      xl:grid-cols-4
      gap-4 mb-6
    ">
      <StatCard
        label="Total collected"
        value={money(totalCollected)}
        icon={Wallet}
        description="All recorded payments"
      />

      <StatCard
        label="Outstanding balance"
        value={money(outstanding)}
        icon={Clock3}
        description="Unpaid invoice balances"
      />

      <StatCard
        label="Overdue amount"
        value={money(overdueAmount)}
        icon={AlertCircle}
        description={
          available
            ? `${overdueInvoices.length} overdue invoices`
            : "Data unavailable"
        }
      />

      <StatCard
        label="Pending invoices"
        value={
          available
            ? pendingCount
            : "—"
        }
        icon={ReceiptText}
        description="Invoices awaiting payment"
      />
    </div>
  );
}

/* =========================================
   PAYMENT CHART TOOLTIP
========================================= */

function PaymentChartTooltip({
  active,
  payload,
}) {
  if (
    !active ||
    !payload?.length
  ) {
    return null;
  }

  const item = payload[0].payload;

  return (
    <div className="
      rounded-lg p-3
      border border-[var(--border-light)]
      bg-[var(--bg-secondary)]
      shadow-lg
    ">
      <p className="
        text-xs text-muted mb-1
      ">
        {item.name}
      </p>

      <p className="
        text-sm font-semibold
      ">
        {formatCurrency(item.amount)}
      </p>

      <p className="
        text-[10px] text-muted mt-1
      ">
        {item.count} transactions
      </p>
    </div>
  );
}

/* =========================================
   PAYMENT METHOD DISTRIBUTION
========================================= */

function PaymentDistribution({
  payments,
  available,
}) {
  const data = useMemo(() => {
    const groups = new Map();

    payments.forEach((payment) => {
      const method =
        getPaymentMethod(payment.method);

      const current =
        groups.get(method.value) || {
          name: method.label,
          amount: 0,
          count: 0,
          color: method.color,
        };

      current.amount += getMoney(
        payment.amount
      );

      current.count += 1;

      groups.set(
        method.value,
        current
      );
    });

    return [...groups.values()]
      .filter(
        (item) => item.amount > 0
      )
      .sort(
        (a, b) => b.amount - a.amount
      );
  }, [payments]);

  const total = data.reduce(
    (sum, item) => sum + item.amount,
    0
  );

  return (
    <Panel
      title="Payment distribution"
      description="Collections by payment method within the selected filters"
      className="h-full"
    >
      {!available ? (
        <EmptyState
          icon={AlertCircle}
          title="Data unavailable"
          description="Refresh payments to retrieve your collection data."
        />
      ) : total === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No collections yet"
          description="Recorded payments will appear here."
        />
      ) : (
        <>
          <div className="
            relative h-[230px]
            w-full min-w-0
          ">
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <PieChart>
                <Pie
                  data={data}
                  dataKey="amount"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={72}
                  outerRadius={100}
                  paddingAngle={3}
                  stroke="none"
                  isAnimationActive={false}
                >
                  {data.map((item) => (
                    <Cell
                      key={item.name}
                      fill={item.color}
                    />
                  ))}
                </Pie>

                <Tooltip
                  content={
                    <PaymentChartTooltip />
                  }
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="
              absolute inset-0
              flex flex-col items-center
              justify-center
              pointer-events-none
            ">
              <span className="
                text-[10px] text-muted
              ">
                Collected
              </span>

              <span className="
                text-sm font-semibold
                tabular-nums mt-1
              ">
                {formatCurrency(total)}
              </span>
            </div>
          </div>

          <div className="space-y-3 mt-4">
            {data.map((item) => (
              <div
                key={item.name}
                className="
                  flex items-center
                  justify-between gap-3
                "
              >
                <div className="
                  flex items-center gap-2
                ">
                  <span
                    className="
                      w-2.5 h-2.5
                      rounded-full shrink-0
                    "
                    style={{
                      background: item.color,
                    }}
                  />

                  <span className="
                    text-xs text-secondary
                  ">
                    {item.name}
                  </span>
                </div>

                <div className="
                  flex items-center gap-3
                ">
                  <span className="
                    text-xs tabular-nums
                  ">
                    {formatCurrency(
                      item.amount
                    )}
                  </span>

                  <span className="
                    text-[10px] text-muted
                    w-10 text-right
                  ">
                    {
                      (
                        (item.amount / total) *
                        100
                      ).toFixed(1)
                    }%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </Panel>
  );
}

/* =========================================
   OUTSTANDING INVOICES
========================================= */

function OutstandingInvoices({
  invoices,
  onRecord,
  disabled,
  available,
}) {
  const outstandingInvoices = useMemo(
    () =>
      invoices
        .filter(
          (invoice) =>
            isIssuedInvoice(invoice) &&
            getInvoiceBalance(invoice) > 0
        )
        .sort((a, b) => {
          const overdueDifference =
            Number(isOverdueInvoice(b)) -
            Number(isOverdueInvoice(a));

          if (overdueDifference !== 0) {
            return overdueDifference;
          }

          const first =
            normalizeDate(a.dueDate) ||
            "9999-12-31";

          const second =
            normalizeDate(b.dueDate) ||
            "9999-12-31";

          return first.localeCompare(second);
        }),
    [invoices]
  );

  return (
    <Panel
      title="Awaiting payment"
      description="Outstanding invoices, prioritized by due date"
      className="h-full"
      action={
        <Link
          to="/dashboard/invoices"
          className="
            btn btn-ghost text-xs
          "
        >
          View all

          <ArrowUpRight size={14} />
        </Link>
      }
    >
      {!available ? (
        <EmptyState
          icon={AlertCircle}
          title="Invoices unavailable"
          description="Refresh to retrieve outstanding invoices."
        />
      ) : outstandingInvoices.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="You're all caught up"
          description="No issued invoices are awaiting payment."
        />
      ) : (
        <div className="space-y-3">
          {outstandingInvoices
            .slice(0, 5)
            .map((invoice) => (
              <div
                key={invoice.id}
                className="
                  p-3 rounded-lg
                  border border-[var(--border)]
                  bg-[var(--bg-primary)]
                "
              >
                <div className="
                  flex items-start
                  justify-between gap-3
                ">
                  <div className="
                    min-w-0
                  ">
                    <Link
                      to={
                        `/dashboard/invoices/${invoice.id}`
                      }
                      className="
                        text-sm font-medium
                        hover:text-[var(--accent-text)]
                      "
                    >
                      {
                        getInvoiceNumber(
                          invoice
                        )
                      }
                    </Link>

                    <p className="
                      text-xs text-muted
                      mt-1 truncate
                    ">
                      {
                        getCustomerName(
                          invoice
                        )
                      }
                    </p>
                  </div>

                  <StatusBadge
                    status={
                      getDisplayStatus(
                        invoice
                      )
                    }
                  />
                </div>

                <div className="
                  flex flex-wrap
                  items-end justify-between
                  gap-3 mt-4
                ">
                  <div>
                    <p className="
                      text-[10px] text-muted
                    ">
                      Balance due
                    </p>

                    <p className="
                      text-sm font-semibold
                      tabular-nums mt-1
                    ">
                      {
                        formatCurrency(
                          getInvoiceBalance(
                            invoice
                          )
                        )
                      }
                    </p>

                    <p className="
                      text-[10px] text-muted
                      mt-1
                    ">
                      Due {
                        formatDate(
                          invoice.dueDate
                        )
                      }
                    </p>
                  </div>

                  <Button
                    variant="secondary"
                    icon={Plus}
                    disabled={disabled}
                    className="!text-xs"
                    onClick={() =>
                      onRecord(invoice)
                    }
                  >
                    Record
                  </Button>
                </div>
              </div>
            ))}
        </div>
      )}
    </Panel>
  );
}

/* =========================================
   PAYMENT FORM HELPERS
========================================= */

function createPaymentForm(invoice) {
  return {
    invoiceId:
      invoice?.id != null
        ? String(invoice.id)
        : "",

    amount:
      invoice
        ? paiseToRupees(
            getInvoiceBalance(invoice)
          )
        : "",

    method: "upi",

    paymentDate: getLocalDate(),

    reference: "",

    notes: "",
  };
}

function validatePayment(form, invoice) {
  const errors = {};

  if (
    !invoice ||
    !isIssuedInvoice(invoice) ||
    getInvoiceBalance(invoice) <= 0
  ) {
    errors.invoiceId =
      "Select an invoice with an outstanding balance.";
  }

  const amount = rupeesToPaise(
    form.amount
  );

  if (amount === null || amount <= 0) {
    errors.amount =
      "Enter a valid payment amount greater than zero.";

  } else if (
    invoice &&
    amount > getInvoiceBalance(invoice)
  ) {
    errors.amount =
      "Payment cannot exceed the outstanding balance.";
  }

  if (
    !PAYMENT_METHODS.some(
      (method) =>
        method.value === form.method
    )
  ) {
    errors.method =
      "Select a valid payment method.";
  }

  if (!isValidDate(form.paymentDate)) {
    errors.paymentDate =
      "Enter a valid payment date.";

  } else if (
    form.paymentDate > getLocalDate()
  ) {
    errors.paymentDate =
      "Payment date cannot be in the future.";
  }

  if (form.reference.length > 150) {
    errors.reference =
      "Reference cannot exceed 150 characters.";
  }

  if (form.notes.length > 500) {
    errors.notes =
      "Notes cannot exceed 500 characters.";
  }

  return errors;
}

/* =========================================
   RECORD PAYMENT MODAL
========================================= */

function RecordPaymentModal({
  open,
  invoices,
  selectedInvoice,
  onClose,
  onSubmit,
  loading,
}) {
  const [form, setForm] = useState(
    createPaymentForm(selectedInvoice)
  );

  const [errors, setErrors] =
    useState({});

  const [serverError, setServerError] =
    useState("");

  const submittingRef =
    useRef(false);

  useEffect(() => {
    if (open) {
      setForm(
        createPaymentForm(
          selectedInvoice
        )
      );

      setErrors({});
      setServerError("");
    }
  }, [open, selectedInvoice]);

  const eligibleInvoices =
    useMemo(
      () =>
        invoices.filter(
          (invoice) =>
            isIssuedInvoice(invoice) &&
            getInvoiceBalance(invoice) > 0
        ),
      [invoices]
    );

  const invoice =
    eligibleInvoices.find(
      (item) =>
        String(item.id) ===
        form.invoiceId
    );

  const balance = invoice
    ? getInvoiceBalance(invoice)
    : 0;

  const amount =
    rupeesToPaise(form.amount) ?? 0;

  const remainingBalance =
    Math.max(0, balance - amount);

  const validAmount =
    amount > 0 && amount <= balance;

  function updateField(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));

    setServerError("");
  }

  function handleInvoiceChange(value) {
    const selected =
      eligibleInvoices.find(
        (item) =>
          String(item.id) === value
      );

    setForm((previous) => ({
      ...previous,

      invoiceId: value,

      amount: selected
        ? paiseToRupees(
            getInvoiceBalance(selected)
          )
        : "",
    }));

    setErrors({});
    setServerError("");
  }

  function fieldProps(field) {
    return {
      value: form[field],

      error: errors[field],

      disabled: loading,

      onChange: (event) =>
        updateField(
          field,
          event.target.value
        ),
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (
      loading ||
      submittingRef.current
    ) {
      return;
    }

    const validationErrors =
      validatePayment(form, invoice);

    setErrors(validationErrors);

    if (
      Object.keys(validationErrors).length
    ) {
      return;
    }

    submittingRef.current = true;

    setServerError("");

    try {
      await onSubmit(
        invoice.id,
        {
          amount:
            rupeesToPaise(form.amount),

          method: form.method,

          paymentDate: form.paymentDate,

          reference:
            form.reference.trim(),

          notes:
            form.notes.trim(),
        }
      );

    } catch (error) {
      setServerError(
        getError(error)
      );

    } finally {
      submittingRef.current = false;
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record a payment"
      description="Log a payment that you have already received."
      size="lg"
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
            form="payment-form"
            icon={CheckCircle2}
            loading={loading}
            disabled={
              !eligibleInvoices.length
            }
          >
            Record payment
          </Button>
        </div>
      }
    >
      <form
        id="payment-form"
        onSubmit={handleSubmit}
        className="space-y-6"
        noValidate
      >
        {serverError && (
          <Alert
            type="error"
            title="Unable to record payment"
          >
            {serverError}
          </Alert>
        )}

        {!eligibleInvoices.length && (
          <Alert
            type="info"
            title="No outstanding invoices"
          >
            Issue an invoice before
            recording a payment.
          </Alert>
        )}

        {/* INVOICE SELECTION */}

        <Select
          label="Select invoice"
          placeholder="Choose an outstanding invoice"
          required
          value={form.invoiceId}
          disabled={loading}
          error={errors.invoiceId}
          options={
            eligibleInvoices.map(
              (item) => ({
                value: String(item.id),

                label:
                  `${getInvoiceNumber(item)} — ` +
                  `${getCustomerName(item)} — ` +
                  `${formatCurrency(
                    getInvoiceBalance(item)
                  )}`,
              })
            )
          }
          onChange={(event) =>
            handleInvoiceChange(
              event.target.value
            )
          }
        />

        {invoice && (
          <div className="
            p-4 rounded-xl
            border border-[var(--border)]
            bg-[var(--bg-primary)]
          ">
            <div className="
              flex items-start
              justify-between gap-3
            ">
              <div>
                <p className="
                  text-xs text-muted
                ">
                  Selected invoice
                </p>

                <p className="
                  font-medium mt-1
                ">
                  {
                    getInvoiceNumber(
                      invoice
                    )
                  }
                </p>

                <p className="
                  text-xs text-secondary
                  mt-1
                ">
                  {
                    getCustomerName(
                      invoice
                    )
                  }
                </p>
              </div>

              <StatusBadge
                status={
                  getDisplayStatus(invoice)
                }
              />
            </div>

            <div className="
              grid grid-cols-1
              sm:grid-cols-3 gap-4
              border-t border-[var(--border)]
              mt-4 pt-4
            ">
              <div>
                <p className="
                  text-[10px] text-muted
                ">
                  Invoice total
                </p>

                <p className="
                  text-sm font-medium
                  mt-1 tabular-nums
                ">
                  {formatCurrency(
                    getMoney(invoice.total)
                  )}
                </p>
              </div>

              <div>
                <p className="
                  text-[10px] text-muted
                ">
                  Already paid
                </p>

                <p className="
                  text-sm font-medium
                  mt-1 tabular-nums
                  text-[var(--success)]
                ">
                  {formatCurrency(
                    getMoney(
                      invoice.total
                    ) - balance
                  )}
                </p>
              </div>

              <div>
                <p className="
                  text-[10px] text-muted
                ">
                  Outstanding
                </p>

                <p className="
                  text-sm font-medium
                  mt-1 tabular-nums
                  text-[var(--accent-text)]
                ">
                  {formatCurrency(balance)}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* PAYMENT AMOUNT */}

        <section>
          <div className="
            flex items-center
            justify-between gap-3 mb-3
          ">
            <h3 className="
              font-editorial text-xl
            ">
              Payment amount
            </h3>

            {invoice && (
              <Button
                variant="ghost"
                className="!text-xs"
                disabled={loading}
                onClick={() =>
                  updateField(
                    "amount",
                    paiseToRupees(balance)
                  )
                }
              >
                Pay full balance
              </Button>
            )}
          </div>

          <Input
            label="Amount received (₹)"
            type="number"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            placeholder="0.00"
            max={
              invoice
                ? paiseToRupees(balance)
                : undefined
            }
            required
            {...fieldProps("amount")}
          />
        </section>

        {/* PAYMENT METHOD */}

        <section>
          <h3 className="
            font-editorial text-xl mb-4
          ">
            Payment method
          </h3>

          <div className="
            grid grid-cols-2
            sm:grid-cols-3 gap-3
          ">
            {PAYMENT_METHODS.map(
              (method) => {
                const Icon = method.icon;

                const selected =
                  form.method === method.value;

                return (
                  <button
                    key={method.value}
                    type="button"
                    disabled={loading}
                    aria-pressed={selected}
                    onClick={() =>
                      updateField(
                        "method",
                        method.value
                      )
                    }
                    className={[
                      "rounded-lg p-3",
                      "border text-left",
                      "transition-colors",
                      selected
                        ? "border-[var(--terracotta)] bg-[var(--accent-soft)]"
                        : "border-[var(--border)] bg-[var(--bg-primary)] hover:border-[var(--border-light)]",
                    ].join(" ")}
                  >
                    <div className="
                      flex items-center
                      justify-between
                    ">
                      <Icon
                        size={21}
                        strokeWidth={1.7}
                        className={
                          selected
                            ? "text-[var(--accent-text)]"
                            : "text-muted"
                        }
                      />

                      {selected && (
                        <CheckCircle2
                          size={15}
                          className="
                            text-[var(--accent-text)]
                          "
                        />
                      )}
                    </div>

                    <p className="
                      text-xs font-medium
                      mt-3
                    ">
                      {method.label}
                    </p>
                  </button>
                );
              }
            )}
          </div>

          {errors.method && (
            <p className="
              form-error mt-2
            ">
              {errors.method}
            </p>
          )}
        </section>

        {/* TRANSACTION INFORMATION */}

        <section className="
          border-t border-[var(--border)]
          pt-5
        ">
          <h3 className="
            font-editorial text-xl mb-4
          ">
            Transaction information
          </h3>

          <div className="form-grid">
            <Input
              label="Payment date"
              type="date"
              max={getLocalDate()}
              required
              {...fieldProps("paymentDate")}
            />

            <Input
              label="Transaction reference"
              placeholder="UTR, cheque or reference number"
              maxLength={150}
              {...fieldProps("reference")}
            />
          </div>

          <div className="mt-4">
            <Textarea
              label="Payment notes"
              placeholder="Optional information about this payment"
              rows={3}
              maxLength={500}
              {...fieldProps("notes")}
            />
          </div>
        </section>

        {/* PAYMENT SUMMARY */}

        {invoice && validAmount && (
          <div className="
            p-5 rounded-xl
            border border-[var(--border)]
            bg-[var(--bg-primary)]
          ">
            <p className="
              eyebrow mb-4
            ">
              Payment summary
            </p>

            <div className="space-y-3">
              <div className="
                flex justify-between
                items-center gap-3
              ">
                <span className="
                  text-xs text-muted
                ">
                  Current balance
                </span>

                <span className="
                  text-sm tabular-nums
                ">
                  {formatCurrency(balance)}
                </span>
              </div>

              <div className="
                flex justify-between
                items-center gap-3
              ">
                <span className="
                  text-xs text-muted
                ">
                  Payment received
                </span>

                <span className="
                  text-sm tabular-nums
                  text-[var(--success)]
                ">
                  -{formatCurrency(amount)}
                </span>
              </div>

              <div className="
                border-t border-[var(--border)]
                pt-4
                flex justify-between
                items-center gap-3
              ">
                <span className="
                  text-sm font-medium
                ">
                  Remaining balance
                </span>

                <span className="
                  text-xl font-semibold
                  tabular-nums
                  text-[var(--accent-text)]
                ">
                  {
                    formatCurrency(
                      remainingBalance
                    )
                  }
                </span>
              </div>

              <div className="
                flex justify-between
                items-center gap-3
              ">
                <span className="
                  text-xs text-muted
                ">
                  Expected payment status
                </span>

                <StatusBadge
                  status={
                    remainingBalance === 0
                      ? "paid"
                      : isOverdueInvoice(invoice)
                        ? "overdue"
                        : "partial"
                  }
                />
              </div>
            </div>
          </div>
        )}

        <div className="
          flex items-start gap-3
          p-4 rounded-lg
          border border-[var(--border)]
          bg-[var(--bg-primary)]
        ">
          <Info
            size={18}
            className="
              text-[var(--accent-text)]
              shrink-0
            "
          />

          <p className="
            text-xs text-muted
            leading-relaxed
          ">
            BillBuddy records payments
            received outside the platform.
            It does not initiate a bank
            transfer, charge a card or
            collect money through a
            payment gateway.
          </p>
        </div>
      </form>
    </Modal>
  );
}

/* =========================================
   PAYMENT HISTORY TABLE
========================================= */

function PaymentHistoryTable({
  payments,
  invoiceMap,
  onView,
}) {
  const columns = [
    {
      key: "invoice",
      label: "Invoice / Customer",

      render: (payment) => {
        const invoice =
          invoiceMap.get(
            String(payment.invoiceId)
          );

        const number =
          payment.invoiceNumber ||
          invoice?.invoiceNumber ||
          `Invoice #${payment.invoiceId}`;

        const customer =
          payment.customerName ||
          (
            invoice
              ? getCustomerName(invoice)
              : "Unknown customer"
          );

        return (
          <div className="min-w-[160px]">
            <Link
              to={
                `/dashboard/invoices/${payment.invoiceId}`
              }
              className="
                text-sm font-medium
                hover:text-[var(--accent-text)]
              "
            >
              {number}
            </Link>

            <p className="
              text-xs text-muted mt-1
            ">
              {customer}
            </p>
          </div>
        );
      },
    },

    {
      key: "paymentDate",
      label: "Payment date",

      render: (payment) =>
        formatDate(
          getPaymentDate(payment)
        ),
    },

    {
      key: "method",
      label: "Method",

      render: (payment) => (
        <PaymentMethodLabel
          method={payment.method}
        />
      ),
    },

    {
      key: "reference",
      label: "Reference",

      render: (payment) => (
        <span className="
          text-xs text-muted
          break-all
        ">
          {payment.reference || "—"}
        </span>
      ),
    },

    {
      key: "amount",
      label: "Amount received",
      align: "right",

      render: (payment) => (
        <span className="
          text-sm font-semibold
          tabular-nums whitespace-nowrap
          text-[var(--success)]
        ">
          +{formatCurrency(
            getMoney(payment.amount)
          )}
        </span>
      ),
    },

    {
      key: "actions",
      label: "Details",
      align: "right",

      render: (payment) => (
        <div className="
          flex justify-end
        ">
          <IconButton
            icon={ArrowUpRight}
            label="View payment details"
            onClick={() =>
              onView(payment)
            }
          />
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={payments}
      rowKey="id"
      emptyMessage="No payments found."
    />
  );
}

/* =========================================
   PAYMENT DETAILS MODAL
========================================= */

function DetailField({
  label,
  value,
}) {
  return (
    <div className="min-w-0">
      <p className="
        text-[10px] uppercase
        tracking-wider text-muted
      ">
        {label}
      </p>

      <p className="
        text-sm text-secondary
        mt-2 break-words
        whitespace-pre-wrap
      ">
        {value || "Not provided"}
      </p>
    </div>
  );
}

function PaymentDetailsModal({
  payment,
  invoice,
  open,
  onClose,
}) {
  if (!payment) {
    return null;
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Payment details"
      description="Recorded transaction information"
      size="md"
      footer={
        <div className="
          flex justify-end gap-3
          w-full
        ">
          <Button
            variant="secondary"
            onClick={onClose}
          >
            Close
          </Button>

          <Link
            to={
              `/dashboard/invoices/${payment.invoiceId}`
            }
            className="btn btn-primary"
          >
            View invoice

            <ArrowUpRight size={16} />
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="
          flex flex-col items-center
          justify-center text-center
          p-6 rounded-xl
          border border-[var(--border)]
          bg-[var(--bg-primary)]
        ">
          <div className="
            w-14 h-14 rounded-full
            flex items-center justify-center
            bg-[rgba(139,182,154,0.12)]
            text-[var(--success)]
          ">
            <CheckCircle2
              size={28}
              strokeWidth={1.7}
            />
          </div>

          <p className="
            text-xs text-muted mt-4
          ">
            Payment recorded
          </p>

          <h2 className="
            text-3xl font-semibold
            tabular-nums mt-2
            text-[var(--success)]
          ">
            {formatCurrency(
              getMoney(payment.amount)
            )}
          </h2>

          <div className="mt-3">
            <PaymentMethodLabel
              method={payment.method}
            />
          </div>
        </div>

        <div className="
          grid grid-cols-1
          sm:grid-cols-2 gap-5
        ">
          <DetailField
            label="Invoice"
            value={
              payment.invoiceNumber ||
              invoice?.invoiceNumber ||
              `Invoice #${payment.invoiceId}`
            }
          />

          <DetailField
            label="Customer"
            value={
              payment.customerName ||
              (
                invoice
                  ? getCustomerName(invoice)
                  : ""
              )
            }
          />

          <DetailField
            label="Payment date"
            value={
              formatDate(
                getPaymentDate(payment)
              )
            }
          />

          <DetailField
            label="Payment method"
            value={
              getPaymentMethod(
                payment.method
              ).label
            }
          />

          <DetailField
            label="Transaction reference"
            value={payment.reference}
          />

          <DetailField
            label="Payment record ID"
            value={String(payment.id)}
          />
        </div>

        {payment.notes && (
          <div className="
            border-t border-[var(--border)]
            pt-5
          ">
            <DetailField
              label="Notes"
              value={payment.notes}
            />
          </div>
        )}

        <div className="
          border-t border-[var(--border)]
          pt-4
        ">
          <p className="
            text-xs text-muted
          ">
            Recorded on {
              formatDate(payment.createdAt)
            }
          </p>
        </div>
      </div>
    </Modal>
  );
}

/* =========================================
   MAIN PAYMENTS PAGE
========================================= */

export default function Payments() {
  const {
    payments,
    invoices,
    loading,
    refreshing,
    error,
    hasLoaded,
    reload,
  } = usePaymentData();

  const [search, setSearch] =
    useState("");

  const [methodFilter, setMethodFilter] =
    useState("all");

  const [period, setPeriod] =
    useState("all");

  const [customStart, setCustomStart] =
    useState("");

  const [customEnd, setCustomEnd] =
    useState("");

  const [sort, setSort] =
    useState("newest");

  const [page, setPage] =
    useState(1);

  const [recordOpen, setRecordOpen] =
    useState(false);

  const [selectedInvoice, setSelectedInvoice] =
    useState(null);

  const [viewingPayment, setViewingPayment] =
    useState(null);

  const [saving, setSaving] =
    useState(false);

  const [notification, setNotification] =
    useState(null);

  const actionLockRef =
    useRef(false);

  const mountedRef =
    useRef(true);

  const busy =
    saving || refreshing;

  /* =========================================
     PAGE LIFECYCLE
  ========================================= */

  useEffect(() => {
    mountedRef.current = true;

    const previousTitle =
      document.title;

    document.title =
      "Payments — BillBuddy";

    return () => {
      mountedRef.current = false;

      document.title =
        previousTitle;
    };
  }, []);

  /* =========================================
     INVOICE LOOKUP
  ========================================= */

  const invoiceMap = useMemo(
    () =>
      new Map(
        invoices.map(
          (invoice) => [
            String(invoice.id),
            invoice,
          ]
        )
      ),
    [invoices]
  );

  const eligibleInvoices = useMemo(
    () =>
      invoices.filter(
        (invoice) =>
          isIssuedInvoice(invoice) &&
          getInvoiceBalance(invoice) > 0
      ),
    [invoices]
  );

  /* =========================================
     DATE RANGE VALIDATION
  ========================================= */

  const dateRange = getDateRange(
    period,
    customStart,
    customEnd
  );

  const invalidDateRange =
    period === "custom" &&
    Boolean(
      customStart &&
      customEnd &&
      customStart > customEnd
    );

  /* =========================================
     PAYMENT FILTERING
  ========================================= */

  const filteredPayments = useMemo(() => {
    if (invalidDateRange) {
      return [];
    }

    const query =
      search.trim().toLowerCase();

    const result = payments.filter(
      (payment) => {
        if (
          methodFilter !== "all" &&
          payment.method !== methodFilter
        ) {
          return false;
        }

        const date = normalizeDate(
          getPaymentDate(payment)
        );

        if (
          dateRange.start &&
          (!date || date < dateRange.start)
        ) {
          return false;
        }

        if (
          dateRange.end &&
          (!date || date > dateRange.end)
        ) {
          return false;
        }

        if (!query) {
          return true;
        }

        const invoice =
          invoiceMap.get(
            String(payment.invoiceId)
          );

        const searchableText = [
          payment.invoiceNumber,
          payment.customerName,
          payment.reference,
          payment.notes,
          payment.method,
          invoice?.invoiceNumber,
          invoice
            ? getCustomerName(invoice)
            : "",
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        return searchableText.includes(
          query
        );
      }
    );

    result.sort((a, b) => {
      switch (sort) {
        case "amount_asc":
          return (
            getMoney(a.amount) -
            getMoney(b.amount)
          );

        case "amount_desc":
          return (
            getMoney(b.amount) -
            getMoney(a.amount)
          );

        case "oldest":
          return (
            (
              Date.parse(
                getPaymentDate(a)
              ) || 0
            ) -
            (
              Date.parse(
                getPaymentDate(b)
              ) || 0
            )
          );

        default:
          return (
            (
              Date.parse(
                getPaymentDate(b)
              ) || 0
            ) -
            (
              Date.parse(
                getPaymentDate(a)
              ) || 0
            )
          );
      }
    });

    return result;
  }, [
    payments,
    search,
    methodFilter,
    sort,
    invoiceMap,
    dateRange.start,
    dateRange.end,
    invalidDateRange,
  ]);

  const filteredTotal =
    filteredPayments.reduce(
      (sum, payment) =>
        sum + getMoney(payment.amount),
      0
    );

  /* =========================================
     PAGINATION
  ========================================= */

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredPayments.length /
        PAGE_SIZE
    )
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const startIndex =
    (currentPage - 1) * PAGE_SIZE;

  const visiblePayments =
    filteredPayments.slice(
      startIndex,
      startIndex + PAGE_SIZE
    );

  useEffect(() => {
    setPage(1);
  }, [
    search,
    methodFilter,
    period,
    customStart,
    customEnd,
    sort,
  ]);

  useEffect(() => {
    setPage((previous) =>
      Math.min(previous, totalPages)
    );
  }, [totalPages]);

  /* =========================================
     MODAL HANDLERS
  ========================================= */

  function openRecordModal(invoice = null) {
    if (
      busy ||
      error ||
      !eligibleInvoices.length
    ) {
      return;
    }

    setSelectedInvoice(invoice);
    setRecordOpen(true);
  }

  function closeRecordModal() {
    if (saving) {
      return;
    }

    setRecordOpen(false);
    setSelectedInvoice(null);
  }

  function resetFilters() {
    setSearch("");
    setMethodFilter("all");
    setPeriod("all");
    setCustomStart("");
    setCustomEnd("");
    setSort("newest");
    setPage(1);
  }

  /* =========================================
     RECORD PAYMENT
  ========================================= */

  async function handleRecordPayment(
    invoiceId,
    payload
  ) {
    if (
      actionLockRef.current ||
      refreshing
    ) {
      throw new Error(
        "Another operation is in progress."
      );
    }

    actionLockRef.current = true;

    setSaving(true);
    setNotification(null);

    try {
      try {
        const response =
          await paymentAPI.create(
            invoiceId,
            payload
          );

        unwrapResponse(response);

      } catch (requestError) {
        const status =
          requestError?.response?.status;

        if (status === 409) {
          await reload({
            silent: true,
          });

          throw new Error(
            "The invoice balance may have changed. Review the updated balance before recording the payment."
          );
        }

        if (
          !requestError?.response ||
          status >= 500
        ) {
          if (mountedRef.current) {
            setRecordOpen(false);
            setSelectedInvoice(null);
          }

          await reload({
            silent: true,
          });

          if (mountedRef.current) {
            setNotification({
              type: "warning",

              title:
                "Payment result uncertain",

              message:
                "The payment may have been recorded. Check the payment history and invoice balance before submitting it again.",
            });
          }

          return;
        }

        throw requestError;
      }

      if (!mountedRef.current) {
        return;
      }

      setRecordOpen(false);
      setSelectedInvoice(null);

      const refreshed =
        await reload({
          silent: true,
        });

      if (!mountedRef.current) {
        return;
      }

      resetFilters();

      setNotification({
        type: refreshed
          ? "success"
          : "warning",

        title: "Payment recorded",

        message: refreshed
          ? `${formatCurrency(
              payload.amount
            )} has been recorded successfully. Invoice balances have been refreshed.`
          : "The payment was saved, but the latest balances could not be retrieved. Refresh before recording another payment.",
      });

    } finally {
      actionLockRef.current = false;

      if (mountedRef.current) {
        setSaving(false);
      }
    }
  }

  /* =========================================
     LOADING STATE
  ========================================= */

  if (loading) {
    return (
      <LoadingState
        message="Loading payment information..."
      />
    );
  }

  /* =========================================
     MAIN PAGE RENDER
  ========================================= */

  return (
    <div className="
      w-full min-w-0 pb-8
      animate-fade-in
    ">
      <PageHeader
        eyebrow="Cash Flow"
        title="Payments."
        description="Track incoming payments, monitor outstanding balances and stay on top of your collections."
        action={
          <Button
            icon={Plus}
            disabled={
              busy ||
              Boolean(error) ||
              !eligibleInvoices.length
            }
            onClick={() =>
              openRecordModal()
            }
          >
            Record payment
          </Button>
        }
      />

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

      {error && (
        <div className="mb-5">
          <Alert
            type="error"
            title="Unable to refresh payment data"
          >
            {error}

            {hasLoaded && (
              <p className="mt-2">
                Displayed figures may be
                outdated. Recording payments
                is disabled until the data
                is refreshed successfully.
              </p>
            )}

            <div className="mt-3">
              <Button
                variant="secondary"
                icon={RefreshCw}
                disabled={busy}
                onClick={() =>
                  reload({
                    silent: true,
                  })
                }
              >
                Retry
              </Button>
            </div>
          </Alert>
        </div>
      )}

      {/* STATISTICS */}

      <PaymentStatistics
        payments={payments}
        invoices={invoices}
        available={hasLoaded}
      />

      {/* ANALYTICS AND OUTSTANDING INVOICES */}

      <div className="
        grid grid-cols-1
        xl:grid-cols-2 gap-5 mb-6
      ">
        <PaymentDistribution
          payments={filteredPayments}
          available={
            hasLoaded &&
            !invalidDateRange
          }
        />

        <OutstandingInvoices
          invoices={invoices}
          onRecord={openRecordModal}
          disabled={
            busy || Boolean(error)
          }
          available={hasLoaded}
        />
      </div>

      {/* PAYMENT HISTORY */}

      <Panel>
        <div className="
          flex flex-wrap items-start
          justify-between gap-3 mb-5
        ">
          <div>
            <h2 className="
              font-editorial text-3xl
            ">
              Payment history
            </h2>

            <p className="
              text-xs text-muted mt-2
            ">
              {
                hasLoaded
                  ? `${filteredPayments.length} recorded transactions`
                  : "Payment data unavailable"
              }
            </p>
          </div>

          <Button
            variant="ghost"
            icon={RefreshCw}
            loading={refreshing}
            disabled={busy}
            onClick={() =>
              reload({
                silent: true,
              })
            }
          >
            Refresh
          </Button>
        </div>

        {/* SEARCH AND FILTERS */}

        <div className="
          management-toolbar
          flex flex-wrap items-center
          gap-3 mb-5
        ">
          <div className="
            flex-1 min-w-[180px]
          ">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search invoice, customer or reference..."
              label="Search payments"
            />
          </div>

          <select
            aria-label="Payment method"
            className="
              form-select
              !w-auto min-w-[145px]
            "
            value={methodFilter}
            onChange={(event) =>
              setMethodFilter(
                event.target.value
              )
            }
          >
            <option value="all">
              All methods
            </option>

            {PAYMENT_METHODS.map(
              (method) => (
                <option
                  key={method.value}
                  value={method.value}
                >
                  {method.label}
                </option>
              )
            )}
          </select>

          <select
            aria-label="Payment date range"
            className="
              form-select
              !w-auto min-w-[145px]
            "
            value={period}
            onChange={(event) =>
              setPeriod(event.target.value)
            }
          >
            {DATE_OPTIONS.map(
              (option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              )
            )}
          </select>

          <select
            aria-label="Sort payments"
            className="
              form-select
              !w-auto min-w-[145px]
            "
            value={sort}
            onChange={(event) =>
              setSort(event.target.value)
            }
          >
            <option value="newest">
              Newest first
            </option>

            <option value="oldest">
              Oldest first
            </option>

            <option value="amount_desc">
              Highest amount
            </option>

            <option value="amount_asc">
              Lowest amount
            </option>
          </select>
        </div>

        {/* CUSTOM DATE RANGE */}

        {period === "custom" && (
          <div className="
            p-4 rounded-lg mb-5
            border border-[var(--border)]
            bg-[var(--bg-primary)]
          ">
            <div className="
              flex items-center gap-2
              mb-4
            ">
              <CalendarDays
                size={17}
                className="
                  text-[var(--accent-text)]
                "
              />

              <p className="
                text-sm font-medium
              ">
                Custom date range
              </p>
            </div>

            <div className="form-grid">
              <Input
                label="From"
                type="date"
                value={customStart}
                max={
                  customEnd ||
                  getLocalDate()
                }
                onChange={(event) =>
                  setCustomStart(
                    event.target.value
                  )
                }
              />

              <Input
                label="To"
                type="date"
                value={customEnd}
                min={
                  customStart ||
                  undefined
                }
                max={getLocalDate()}
                onChange={(event) =>
                  setCustomEnd(
                    event.target.value
                  )
                }
              />
            </div>

            {invalidDateRange && (
              <p className="
                form-error mt-3
              ">
                Start date cannot be
                after the end date.
              </p>
            )}
          </div>
        )}

        {/* FILTERED COLLECTION TOTAL */}

        <div className="
          flex flex-wrap items-center
          justify-between gap-3
          p-4 rounded-lg mb-5
          border border-[var(--border)]
          bg-[var(--bg-primary)]
        ">
          <div className="
            flex items-center gap-3
          ">
            <div className="
              w-10 h-10 rounded-lg
              flex items-center justify-center
              bg-[var(--accent-soft)]
              text-[var(--accent-text)]
            ">
              <IndianRupee size={20} />
            </div>

            <div>
              <p className="
                text-xs text-muted
              ">
                Filtered collections
              </p>

              <p className="
                text-lg font-semibold
                tabular-nums mt-1
              ">
                {
                  hasLoaded &&
                  !invalidDateRange
                    ? formatCurrency(
                        filteredTotal
                      )
                    : "—"
                }
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            onClick={resetFilters}
            className="!text-xs"
          >
            Reset filters
          </Button>
        </div>

        {/* PAYMENT HISTORY STATES */}

        {!hasLoaded ? (
          <EmptyState
            icon={AlertCircle}
            title="Payment history unavailable"
            description="Refresh to retrieve your recorded transactions."
            action={
              <Button
                icon={RefreshCw}
                disabled={busy}
                onClick={() => reload()}
              >
                Try again
              </Button>
            }
          />
        ) : payments.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No payments recorded yet"
            description="Record a received payment to begin tracking your collections."
            action={
              eligibleInvoices.length ? (
                <Button
                  icon={Plus}
                  disabled={
                    busy || Boolean(error)
                  }
                  onClick={() =>
                    openRecordModal()
                  }
                >
                  Record first payment
                </Button>
              ) : (
                <Link
                  to="/dashboard/invoices/new"
                  className="btn btn-primary"
                >
                  <Plus size={17} />

                  Create invoice
                </Link>
              )
            }
          />
        ) : invalidDateRange ? (
          <EmptyState
            icon={CalendarDays}
            title="Invalid date range"
            description="Select an end date that is on or after the start date."
          />
        ) : filteredPayments.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No matching payments"
            description="Try a different search term or change your filters."
            action={
              <Button
                variant="secondary"
                onClick={resetFilters}
              >
                Reset filters
              </Button>
            }
          />
        ) : (
          <>
            <PaymentHistoryTable
              payments={visiblePayments}
              invoiceMap={invoiceMap}
              onView={setViewingPayment}
            />

            <div className="
              flex flex-wrap items-center
              justify-between gap-4
              mt-6 pt-5
              border-t border-[var(--border)]
            ">
              <p className="
                text-xs text-muted
              ">
                Showing {startIndex + 1}
                {" "}–{" "}
                {
                  Math.min(
                    startIndex + PAGE_SIZE,
                    filteredPayments.length
                  )
                }
                {" "}of{" "}
                {filteredPayments.length}
                {" "}payments
              </p>

              {totalPages > 1 && (
                <Pagination
                  page={currentPage}
                  totalPages={totalPages}
                  onChange={setPage}
                />
              )}
            </div>
          </>
        )}
      </Panel>

      {/* INFORMATION PANEL */}

      <div className="
        mt-5 p-4 rounded-lg
        border border-[var(--border)]
        bg-[var(--bg-secondary)]
        flex items-start gap-3
      ">
        <CircleDollarSign
          size={19}
          className="
            text-[var(--accent-text)]
            shrink-0
          "
        />

        <div>
          <p className="
            text-xs font-medium
          ">
            Keep your records accurate
          </p>

          <p className="
            text-xs text-muted
            leading-relaxed mt-1
          ">
            Record each received payment
            only once. Partial payments
            reduce the outstanding balance,
            while full payments settle the
            invoice. Payment records are
            retained for transaction history.
          </p>
        </div>
      </div>

      {/* RECORD PAYMENT MODAL */}

      <RecordPaymentModal
        open={recordOpen}
        invoices={invoices}
        selectedInvoice={selectedInvoice}
        onClose={closeRecordModal}
        onSubmit={handleRecordPayment}
        loading={saving}
      />

      {/* PAYMENT DETAILS MODAL */}

      <PaymentDetailsModal
        open={Boolean(viewingPayment)}
        payment={viewingPayment}
        invoice={
          viewingPayment
            ? invoiceMap.get(
                String(
                  viewingPayment.invoiceId
                )
              )
            : null
        }
        onClose={() =>
          setViewingPayment(null)
        }
      />
    </div>
  );
}
