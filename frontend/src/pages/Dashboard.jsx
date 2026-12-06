
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { Link } from "react-router-dom";

import {
  motion,
  useReducedMotion,
} from "motion/react";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

import {
  ArrowRight,
  ArrowUpRight,
  Plus,
  Wallet,
  IndianRupee,
  FileText,
  Clock3,
  Users,
  Package,
  Settings,
  RefreshCw,
  CalendarDays,
  ChartNoAxesCombined,
  ReceiptText,
  AlertCircle,
  ChevronRight,
} from "lucide-react";

import {
  Button,
  Panel,
  StatCard,
  StatusBadge,
  EmptyState,
  Skeleton,
  Alert,
  formatCurrency,
  formatDate,
} from "../components/UI.jsx";

import {
  dashboardAPI,
  authStorage,
  getErrorMessage,
} from "../api.js";

/* =========================================
   BILLBUDDY — DASHBOARD PAGE

   Design: Dark Editorial
   Charts: Recharts
   Currency: INR / integer paise
========================================= */

const COLORS = {
  charcoal: "#24211e",
  terracotta: "#c76d3a",
  sand: "#d7bfa6",
  cream: "#f3ebdd",
  muted: "#a69a8e",
  border: "#3b342e",
  success: "#8bb69a",
  warning: "#dfb36f",
  danger: "#e18c85",
};

const PERIOD_OPTIONS = [
  {
    value: "7d",
    label: "Last 7 days",
  },
  {
    value: "30d",
    label: "Last 30 days",
  },
  {
    value: "90d",
    label: "Last 90 days",
  },
  {
    value: "1y",
    label: "Last 12 months",
  },
  {
    value: "all",
    label: "All time",
  },
];

const PAYMENT_STATUSES = [
  {
    key: "paid",
    name: "Paid",
    color: COLORS.success,
  },
  {
    key: "partial",
    name: "Partially paid",
    color: COLORS.warning,
  },
  {
    key: "unpaid",
    name: "Unpaid",
    color: COLORS.terracotta,
  },
  {
    key: "overdue",
    name: "Overdue",
    color: COLORS.danger,
  },
];

const QUICK_ACTIONS = [
  {
    title: "Create invoice",
    description: "Start a new invoice",
    icon: FileText,
    to: "/dashboard/invoices/new",
  },
  {
    title: "Manage customers",
    description: "Organize customer records",
    icon: Users,
    to: "/dashboard/customers",
  },
  {
    title: "Products & services",
    description: "Manage your catalogue",
    icon: Package,
    to: "/dashboard/products",
  },
  {
    title: "Record payment",
    description: "Manage received payments",
    icon: Wallet,
    to: "/dashboard/payments",
  },
];

/* =========================================
   API RESPONSE HELPERS
========================================= */

function unwrapResponse(response) {
  const body = response?.data;

  if (body?.success === false) {
    throw new Error(
      body.message ||
        "Unable to retrieve dashboard data."
    );
  }

  return body?.data ?? body;
}

function extractArray(payload, keys = []) {
  if (Array.isArray(payload)) {
    return payload;
  }

  for (const key of keys) {
    if (Array.isArray(payload?.[key])) {
      return payload[key];
    }
  }

  throw new Error(
    "The server returned an invalid dashboard list."
  );
}

function safeNumber(value) {
  const number = Number(value);

  return Number.isFinite(number)
    ? Math.max(0, number)
    : 0;
}

function requireNumber(value, field) {
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    !Number.isFinite(Number(value)) ||
    Number(value) < 0
  ) {
    throw new Error(
      `Invalid dashboard field: ${field}`
    );
  }

  return Number(value);
}

function normalizeSummary(payload) {
  const data = payload?.summary ?? payload;

  if (!data || typeof data !== "object") {
    throw new Error(
      "Invalid dashboard summary."
    );
  }

  return {
    totalRevenue: requireNumber(
      data.totalRevenue,
      "totalRevenue"
    ),

    outstandingAmount: requireNumber(
      data.outstandingAmount,
      "outstandingAmount"
    ),

    totalInvoices: requireNumber(
      data.totalInvoices,
      "totalInvoices"
    ),

    overdueInvoices: requireNumber(
      data.overdueInvoices,
      "overdueInvoices"
    ),

    totalCustomers:
      data.totalCustomers == null
        ? null
        : safeNumber(data.totalCustomers),

    draftInvoices:
      data.draftInvoices == null
        ? null
        : safeNumber(data.draftInvoices),

    paidInvoices:
      data.paidInvoices == null
        ? null
        : safeNumber(data.paidInvoices),

    overdueAmount:
      data.overdueAmount == null
        ? null
        : safeNumber(data.overdueAmount),
  };
}

function normalizeRevenue(payload) {
  const rows = extractArray(
    payload,
    ["revenue", "points", "series"]
  );

  return rows.map((row) => ({
    label: String(
      row.label ??
      row.date ??
      row.month ??
      ""
    ),

    revenue: requireNumber(
      row.revenue ?? row.amount,
      "revenue"
    ),
  }));
}

function normalizePaymentOverview(payload) {
  const data = payload?.overview ?? payload;

  if (!data || typeof data !== "object") {
    throw new Error(
      "Invalid payment overview."
    );
  }

  return PAYMENT_STATUSES.map((status) => {
    let value;

    if (Array.isArray(data)) {
      const matchingRow = data.find(
        (row) =>
          String(
            row.status ?? row.key ?? ""
          ).toLowerCase() === status.key
      );

      value =
        matchingRow?.count ??
        matchingRow?.value ??
        0;
    } else {
      value =
        data[status.key] ??
        (
          status.key === "partial"
            ? data.partiallyPaid
            : undefined
        ) ??
        0;
    }

    return {
      ...status,
      value: requireNumber(
        value,
        status.key
      ),
    };
  });
}

function normalizeRecentInvoices(payload) {
  const invoices = extractArray(
    payload,
    ["invoices", "items", "recentInvoices"]
  );

  return invoices
    .filter(
      (invoice) => invoice?.id != null
    )
    .slice(0, 5);
}

/* =========================================
   DATE AND CURRENCY HELPERS
========================================= */

function formatCompactCurrency(value) {
  const rupees =
    safeNumber(value) / 100;

  if (rupees >= 10000000) {
    return `₹${Number(
      (rupees / 10000000).toFixed(1)
    )}Cr`;
  }

  if (rupees >= 100000) {
    return `₹${Number(
      (rupees / 100000).toFixed(1)
    )}L`;
  }

  if (rupees >= 1000) {
    return `₹${Number(
      (rupees / 1000).toFixed(1)
    )}k`;
  }

  return `₹${Number(
    rupees.toFixed(0)
  )}`;
}

function formatChartLabel(value) {
  const label = String(value ?? "");

  if (/^\d{4}-\d{2}-\d{2}$/.test(label)) {
    const date = new Date(
      `${label}T00:00:00Z`
    );

    if (!Number.isNaN(date.getTime())) {
      return new Intl.DateTimeFormat(
        "en-IN",
        {
          day: "numeric",
          month: "short",
          timeZone: "UTC",
        }
      ).format(date);
    }
  }

  if (/^\d{4}-\d{2}$/.test(label)) {
    const date = new Date(
      `${label}-01T00:00:00Z`
    );

    if (!Number.isNaN(date.getTime())) {
      return new Intl.DateTimeFormat(
        "en-IN",
        {
          month: "short",
          year: "2-digit",
          timeZone: "UTC",
        }
      ).format(date);
    }
  }

  return label;
}

function getFirstName(user) {
  const name = String(
    user?.name ??
    user?.fullName ??
    ""
  ).trim();

  return name
    ? name.split(/\s+/)[0]
    : "";
}

function getInvoiceStatus(invoice) {
  const rawStatus = String(
    invoice.paymentStatus ??
    invoice.status ??
    "draft"
  ).toLowerCase();

  const lifecycleStatus = String(
    invoice.status ?? ""
  ).toLowerCase();

  if (lifecycleStatus === "draft") {
    return "draft";
  }

  if (rawStatus === "paid") {
    return "paid";
  }

  if (
    rawStatus === "overdue" ||
    invoice.isOverdue === true
  ) {
    return "overdue";
  }

  if (
    rawStatus === "partial" ||
    rawStatus === "partially_paid"
  ) {
    return "partial";
  }

  return "unpaid";
}

function getCustomerName(invoice) {
  return (
    invoice.customerSnapshot?.name ||
    invoice.customerSnapshot?.businessName ||
    invoice.customer?.name ||
    invoice.customerName ||
    "Unnamed customer"
  );
}

/* =========================================
   DASHBOARD ANIMATION WRAPPER
========================================= */

function DashboardReveal({
  children,
  delay = 0,
  className = "",
}) {
  const reducedMotion =
    useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={
        reducedMotion
          ? false
          : {
              opacity: 0,
              y: 14,
            }
      }
      animate={{
        opacity: 1,
        y: 0,
      }}
      transition={{
        duration: reducedMotion ? 0 : 0.4,
        delay: reducedMotion ? 0 : delay,
        ease: "easeOut",
      }}
    >
      {children}
    </motion.div>
  );
}

/* =========================================
   DASHBOARD HEADER
========================================= */

function DashboardHeader({
  user,
  period,
  onPeriodChange,
  onRefresh,
  refreshing,
}) {
  const firstName = getFirstName(user);

  return (
    <div
      className="
        flex flex-col xl:flex-row
        xl:items-end justify-between
        gap-5 mb-8
      "
    >
      <div>
        <p className="eyebrow mb-3">
          Your business at a glance
        </p>

        <h1 className="page-heading">
          Welcome back
          {firstName ? `, ${firstName}` : ""}
          <span className="text-accent">.</span>
        </h1>

        <p className="page-description mt-3">
          Here's what's happening with your
          business and billing activity.
        </p>
      </div>

      {/* HEADER ACTIONS */}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <CalendarDays
            size={16}
            className="
              absolute left-3 top-1/2
              -translate-y-1/2
              text-muted pointer-events-none
            "
          />

          <select
            aria-label="Dashboard reporting period"
            value={period}
            onChange={(event) =>
              onPeriodChange(event.target.value)
            }
            className="
              form-select
              !pl-9 !pr-8
              text-xs min-h-[42px]
            "
          >
            {PERIOD_OPTIONS.map((option) => (
              <option
                key={option.value}
                value={option.value}
              >
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          aria-label="Refresh dashboard"
          title="Refresh dashboard"
          className="
            btn btn-secondary
            !px-3 min-h-[42px]
          "
        >
          <RefreshCw
            size={17}
            className={
              refreshing
                ? "motion-safe:animate-spin"
                : ""
            }
          />
        </button>

        <Link
          to="/dashboard/invoices/new"
          className="btn btn-primary min-h-[42px]"
        >
          <Plus size={18} />

          New invoice
        </Link>
      </div>
    </div>
  );
}

/* =========================================
   SUMMARY STATISTICS
========================================= */

function SummaryCards({ summary }) {
  const cards = [
    {
      label: "Total revenue",
      value: formatCurrency(
        summary.totalRevenue
      ),
      icon: IndianRupee,
      description:
        "Payments received in selected period",
    },
    {
      label: "Outstanding amount",
      value: formatCurrency(
        summary.outstandingAmount
      ),
      icon: Wallet,
      description:
        "Current unpaid invoice balances",
    },
    {
      label: "Total invoices",
      value: summary.totalInvoices.toLocaleString(
        "en-IN"
      ),
      icon: FileText,
      description:
        "Invoices created in selected period",
    },
    {
      label: "Overdue invoices",
      value: summary.overdueInvoices.toLocaleString(
        "en-IN"
      ),
      icon: Clock3,
      description:
        summary.overdueAmount !== null
          ? `${formatCurrency(
              summary.overdueAmount
            )} overdue`
          : "Current invoices past due date",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-4">
      {cards.map((card, index) => (
        <DashboardReveal
          key={card.label}
          delay={index * 0.06}
          className="min-w-0"
        >
          <StatCard
            label={card.label}
            value={card.value}
            icon={card.icon}
            description={card.description}
            className="h-full"
          />
        </DashboardReveal>
      ))}
    </div>
  );
}

/* =========================================
   REVENUE CHART TOOLTIP
========================================= */

function RevenueTooltip({
  active,
  payload,
  label,
}) {
  if (
    !active ||
    !Array.isArray(payload) ||
    payload.length === 0
  ) {
    return null;
  }

  return (
    <div
      className="
        rounded-lg p-3 shadow-xl
        border border-[var(--border-light)]
        bg-[var(--bg-tertiary)]
      "
    >
      <p className="text-xs text-muted mb-2">
        {formatChartLabel(label)}
      </p>

      <p className="text-[10px] uppercase tracking-wider text-sand">
        Revenue received
      </p>

      <p className="text-lg font-semibold text-[var(--cream)] mt-1">
        {formatCurrency(payload[0].value)}
      </p>
    </div>
  );
}

/* =========================================
   REVENUE OVERVIEW CHART
========================================= */

function RevenueOverview({
  revenue,
  period,
}) {
  const reducedMotion =
    useReducedMotion();

  const gradientId =
    useId().replace(/:/g, "");

  const totalRevenue = revenue.reduce(
    (total, item) =>
      total + item.revenue,
    0
  );

  const periodLabel =
    PERIOD_OPTIONS.find(
      (option) => option.value === period
    )?.label || "Selected period";

  const hasRevenue = revenue.some(
    (item) => item.revenue > 0
  );

  return (
    <Panel
      title="Revenue overview"
      description="Payments received over time"
      className="h-full min-w-0"
    >
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <p className="text-muted text-xs mb-2">
            Revenue received
          </p>

          <p className="text-3xl font-semibold tracking-tight tabular-nums">
            {formatCurrency(totalRevenue)}
          </p>
        </div>

        <span className="text-xs text-muted">
          {periodLabel}
        </span>
      </div>

      {!hasRevenue ? (
        <div className="min-h-[260px] flex items-center justify-center">
          <EmptyState
            icon={ChartNoAxesCombined}
            title="No revenue recorded"
            description="Received payments will appear here for the selected period."
          />
        </div>
      ) : (
        <div
          className="w-full h-[280px] min-w-0"
          role="img"
          aria-label={`Revenue chart. Total revenue ${formatCurrency(
            totalRevenue
          )} for ${periodLabel}.`}
        >
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <AreaChart
              data={revenue}
              margin={{
                top: 12,
                right: 8,
                left: 0,
                bottom: 0,
              }}
            >
              <defs>
                <linearGradient
                  id={gradientId}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor={COLORS.terracotta}
                    stopOpacity={0.3}
                  />

                  <stop
                    offset="100%"
                    stopColor={COLORS.terracotta}
                    stopOpacity={0.01}
                  />
                </linearGradient>
              </defs>

              <CartesianGrid
                stroke={COLORS.border}
                strokeDasharray="4 5"
                vertical={false}
              />

              <XAxis
                dataKey="label"
                tickFormatter={formatChartLabel}
                axisLine={false}
                tickLine={false}
                tick={{
                  fill: COLORS.muted,
                  fontSize: 11,
                }}
                tickMargin={12}
                minTickGap={20}
              />

              <YAxis
                tickFormatter={formatCompactCurrency}
                axisLine={false}
                tickLine={false}
                tick={{
                  fill: COLORS.muted,
                  fontSize: 11,
                }}
                width={62}
                allowDecimals={false}
                domain={[0, "auto"]}
              />

              <Tooltip
                content={<RevenueTooltip />}
                cursor={{
                  stroke: COLORS.sand,
                  strokeOpacity: 0.35,
                  strokeDasharray: "4 4",
                }}
              />

              <Area
                type="monotone"
                dataKey="revenue"
                name="Revenue"
                stroke={COLORS.terracotta}
                strokeWidth={2.5}
                fill={`url(#${gradientId})`}
                isAnimationActive={!reducedMotion}
                animationDuration={750}
                dot={revenue.length === 1}
                activeDot={{
                  r: 5,
                  fill: COLORS.terracotta,
                  stroke: COLORS.cream,
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  );
}

/* =========================================
   PAYMENT CHART TOOLTIP
========================================= */

function PaymentTooltip({
  active,
  payload,
}) {
  if (
    !active ||
    !payload?.length
  ) {
    return null;
  }

  const item = payload[0];

  return (
    <div
      className="
        rounded-lg p-3 shadow-xl
        border border-[var(--border-light)]
        bg-[var(--bg-tertiary)]
      "
    >
      <p className="text-xs text-muted">
        {item.name}
      </p>

      <p className="text-sm font-semibold mt-1">
        {item.value}{" "}
        {item.value === 1
          ? "invoice"
          : "invoices"}
      </p>
    </div>
  );
}

/* =========================================
   PAYMENT OVERVIEW CHART
========================================= */

function PaymentOverview({ payments }) {
  const reducedMotion =
    useReducedMotion();

  const totalInvoices = payments.reduce(
    (total, item) =>
      total + item.value,
    0
  );

  const chartData = payments.filter(
    (item) => item.value > 0
  );

  return (
    <Panel
      title="Payment overview"
      description="Current issued invoice status"
      className="h-full min-w-0"
    >
      {totalInvoices === 0 ? (
        <div className="min-h-[320px] flex items-center justify-center">
          <EmptyState
            icon={Wallet}
            title="No issued invoices"
            description="Payment status will appear after you issue your first invoice."
          />
        </div>
      ) : (
        <>
          {/* DONUT CHART */}

          <div
            className="relative w-full h-[220px]"
            role="img"
            aria-label={`Payment distribution across ${totalInvoices} issued invoices.`}
          >
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="61%"
                  outerRadius="84%"
                  paddingAngle={
                    chartData.length > 1
                      ? 3
                      : 0
                  }
                  startAngle={90}
                  endAngle={-270}
                  stroke="none"
                  cornerRadius={4}
                  isAnimationActive={!reducedMotion}
                  animationDuration={700}
                >
                  {chartData.map((item) => (
                    <Cell
                      key={item.key}
                      fill={item.color}
                    />
                  ))}
                </Pie>

                <Tooltip
                  content={<PaymentTooltip />}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* DONUT CENTER */}

            <div
              className="
                absolute inset-0
                flex flex-col items-center
                justify-center
                pointer-events-none
              "
            >
              <p className="text-4xl font-semibold tabular-nums">
                {totalInvoices.toLocaleString(
                  "en-IN"
                )}
              </p>

              <p className="text-xs text-muted mt-1">
                Issued invoices
              </p>
            </div>
          </div>

          {/* PAYMENT LEGEND */}

          <div className="space-y-3 mt-4">
            {payments.map((item) => {
              const percentage =
                totalInvoices > 0
                  ? (
                      item.value /
                      totalInvoices
                    ) * 100
                  : 0;

              return (
                <div
                  key={item.key}
                  className="flex items-center gap-3"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{
                      background: item.color,
                    }}
                  />

                  <span className="text-xs text-secondary flex-1">
                    {item.name}
                  </span>

                  <span className="text-xs font-medium tabular-nums">
                    {item.value}
                  </span>

                  <span className="text-xs text-muted tabular-nums w-12 text-right">
                    {percentage.toFixed(0)}%
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </Panel>
  );
}

/* =========================================
   RECENT INVOICES
========================================= */

function RecentInvoices({ invoices }) {
  return (
    <Panel
      title="Recent invoices"
      description="Your latest invoice activity"
      className="min-w-0"
      action={
        <Link
          to="/dashboard/invoices"
          className="
            inline-flex items-center gap-2
            text-xs font-medium
            text-[var(--accent-text)]
            hover:text-[var(--accent-hover)]
            transition-colors
          "
        >
          View all
          <ArrowRight size={15} />
        </Link>
      }
    >
      {invoices.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title="No invoices yet"
          description="Create your first invoice to start organizing your billing activity."
          action={
            <Link
              to="/dashboard/invoices/new"
              className="btn btn-primary"
            >
              <Plus size={17} />

              Create invoice
            </Link>
          }
        />
      ) : (
        <div className="table-container overflow-x-auto">
          <table className="data-table min-w-[650px]">
            <thead>
              <tr>
                <th scope="col">
                  Invoice
                </th>

                <th scope="col">
                  Customer
                </th>

                <th scope="col">
                  Issue date
                </th>

                <th scope="col">
                  Amount
                </th>

                <th scope="col">
                  Status
                </th>

                <th scope="col">
                  <span className="sr-only">
                    View invoice
                  </span>
                </th>
              </tr>
            </thead>

            <tbody>
              {invoices.map((invoice) => {
                const status =
                  getInvoiceStatus(invoice);

                const invoicePath =
                  `/dashboard/invoices/${encodeURIComponent(
                    invoice.id
                  )}`;

                return (
                  <tr key={invoice.id}>
                    {/* INVOICE NUMBER */}

                    <td>
                      <Link
                        to={invoicePath}
                        className="
                          font-medium text-sm
                          hover:text-[var(--accent-text)]
                          transition-colors
                        "
                      >
                        {invoice.invoiceNumber ||
                          `Draft #${invoice.id}`}
                      </Link>
                    </td>

                    {/* CUSTOMER */}

                    <td>
                      <p className="text-sm text-secondary">
                        {getCustomerName(invoice)}
                      </p>
                    </td>

                    {/* DATE */}

                    <td>
                      <span className="text-xs text-muted whitespace-nowrap">
                        {formatDate(
                          invoice.issueDate ??
                          invoice.createdAt
                        )}
                      </span>
                    </td>

                    {/* AMOUNT */}

                    <td>
                      <span className="text-sm font-medium tabular-nums whitespace-nowrap">
                        {invoice.total == null
                          ? "—"
                          : formatCurrency(
                              invoice.total,
                              invoice.currency || "INR"
                            )}
                      </span>
                    </td>

                    {/* STATUS */}

                    <td>
                      <StatusBadge
                        status={status}
                      />
                    </td>

                    {/* DETAILS LINK */}

                    <td>
                      <Link
                        to={invoicePath}
                        className="btn-icon"
                        aria-label={`View ${
                          invoice.invoiceNumber ||
                          "draft invoice"
                        }`}
                        title="View invoice"
                      >
                        <ArrowUpRight
                          size={17}
                        />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

/* =========================================
   QUICK ACTIONS
========================================= */

function QuickActions() {
  return (
    <Panel
      title="Quick actions"
      description="Get things done faster"
      className="h-full"
    >
      <div className="space-y-3">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;

          return (
            <Link
              key={action.title}
              to={action.to}
              className="
                group flex items-center
                gap-3 p-3 rounded-lg
                border border-[var(--border)]
                hover:border-[var(--border-light)]
                hover:bg-[var(--bg-tertiary)]
                transition-colors
              "
            >
              <div
                className="
                  w-10 h-10 rounded-lg
                  flex items-center justify-center
                  bg-[var(--accent-soft)]
                  text-[var(--accent-text)]
                  shrink-0
                "
              >
                <Icon
                  size={19}
                  strokeWidth={1.7}
                />
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">
                  {action.title}
                </p>

                <p className="text-[11px] text-muted mt-1">
                  {action.description}
                </p>
              </div>

              <ChevronRight
                size={17}
                className="
                  text-muted shrink-0
                  group-hover:text-[var(--accent-text)]
                  transition-colors
                "
              />
            </Link>
          );
        })}
      </div>
    </Panel>
  );
}

/* =========================================
   BUSINESS ACTIVITY SUMMARY
========================================= */

function BusinessActivity({ summary }) {
  const activities = [
    {
      label: "Total customers",
      value: summary.totalCustomers,
      icon: Users,
      to: "/dashboard/customers",
    },
    {
      label: "Draft invoices",
      value: summary.draftInvoices,
      icon: FileText,
      to: "/dashboard/invoices?status=draft",
    },
    {
      label: "Paid invoices",
      value: summary.paidInvoices,
      icon: Wallet,
      to: "/dashboard/invoices?status=paid",
    },
  ].filter(
    (activity) => activity.value !== null
  );

  if (activities.length === 0) {
    return null;
  }

  return (
    <Panel
      title="Business activity"
      description="Current workspace records"
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {activities.map((activity) => {
          const Icon = activity.icon;

          return (
            <Link
              key={activity.label}
              to={activity.to}
              className="
                flex items-center gap-4
                p-4 rounded-lg
                border border-[var(--border)]
                hover:bg-[var(--bg-tertiary)]
                transition-colors
              "
            >
              <div
                className="
                  w-11 h-11 rounded-lg
                  bg-[var(--accent-soft)]
                  text-[var(--accent-text)]
                  flex items-center justify-center
                  shrink-0
                "
              >
                <Icon size={20} />
              </div>

              <div className="min-w-0">
                <p className="text-xs text-muted">
                  {activity.label}
                </p>

                <p className="text-2xl font-semibold mt-1 tabular-nums">
                  {activity.value.toLocaleString(
                    "en-IN"
                  )}
                </p>
              </div>

              <ArrowUpRight
                size={16}
                className="ml-auto text-muted shrink-0"
              />
            </Link>
          );
        })}
      </div>
    </Panel>
  );
}

/* =========================================
   FIRST INVOICE ONBOARDING
========================================= */

function OnboardingBanner() {
  return (
    <div
      className="
        relative overflow-hidden
        rounded-xl
        border border-[var(--border-light)]
        bg-[var(--bg-secondary)]
        p-6 md:p-8
      "
    >
      {/* DECORATIVE CIRCLE */}

      <div
        className="
          absolute -right-24 -top-24
          w-80 h-80 rounded-full
          border border-[var(--border-light)]
          opacity-40 pointer-events-none
        "
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <p className="eyebrow mb-3">
            Get started
          </p>

          <h2 className="font-editorial text-3xl md:text-4xl">
            Your first invoice awaits.
          </h2>

          <p className="text-sm text-secondary leading-relaxed max-w-xl mt-3">
            Complete your business profile,
            add your customers and create
            your first professional invoice.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/dashboard/settings"
            className="btn btn-outline"
          >
            <Settings size={17} />

            Business profile
          </Link>

          <Link
            to="/dashboard/invoices/new"
            className="btn btn-primary"
          >
            <Plus size={18} />

            Create invoice
          </Link>
        </div>
      </div>
    </div>
  );
}

/* =========================================
   DASHBOARD LOADING SKELETON
========================================= */

function DashboardSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="Loading dashboard"
    >
      {/* STAT CARDS */}

      <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="panel p-5"
          >
            <div className="flex justify-between items-center mb-5">
              <Skeleton
                width="55%"
                height={13}
              />

              <Skeleton
                width={38}
                height={38}
              />
            </div>

            <Skeleton
              width="70%"
              height={30}
            />

            <div className="mt-4">
              <Skeleton
                width="90%"
                height={10}
              />
            </div>
          </div>
        ))}
      </div>

      {/* CHARTS */}

      <div className="grid grid-cols-1 xl:grid-cols-[1.65fr_1fr] gap-5">
        {[0, 1].map((index) => (
          <div
            key={index}
            className="panel p-6"
          >
            <Skeleton
              width="45%"
              height={23}
            />

            <div className="mt-3">
              <Skeleton
                width="65%"
                height={12}
              />
            </div>

            <div className="mt-7">
              <Skeleton height={280} />
            </div>
          </div>
        ))}
      </div>

      {/* RECENT INVOICES */}

      <div className="panel p-6">
        <Skeleton
          width="30%"
          height={23}
        />

        <div className="space-y-4 mt-7">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton
              key={index}
              height={42}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/* =========================================
   SECTION ERROR
========================================= */

function SectionError({
  title,
  message,
  onRetry,
}) {
  return (
    <Panel
      title={title}
      className="h-full"
    >
      <div className="py-7 text-center">
        <div
          className="
            w-12 h-12 rounded-xl
            flex items-center justify-center
            mx-auto mb-4
            bg-[var(--accent-soft)]
            text-[var(--danger)]
          "
        >
          <AlertCircle size={23} />
        </div>

        <p className="text-sm font-medium">
          Unable to load this section
        </p>

        <p className="text-xs text-muted leading-relaxed mt-2 max-w-sm mx-auto">
          {message}
        </p>

        <Button
          variant="secondary"
          icon={RefreshCw}
          onClick={onRetry}
          className="mt-5"
        >
          Try again
        </Button>
      </div>
    </Panel>
  );
}

/* =========================================
   DASHBOARD DATA HOOK

   Parallel API requests
   Partial failure handling
   Stale response protection
========================================= */

function useDashboardData(period) {
  const [data, setData] = useState(null);

  const [errors, setErrors] =
    useState({});

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [lastUpdated, setLastUpdated] =
    useState(null);

  const requestIdRef = useRef(0);
  const mountedRef = useRef(false);

  const loadDashboard = useCallback(
    async ({ background = false } = {}) => {
      const requestId =
        ++requestIdRef.current;

      if (background) {
        setRefreshing(true);
      } else {
        setLoading(true);
        setRefreshing(false);
        setData(null);
        setLastUpdated(null);
      }

      setErrors({});

      /* DASHBOARD REQUESTS */

      const requests = [
        {
          key: "summary",
          request: () =>
            dashboardAPI.getSummary({
              period,
            }),
          normalize: normalizeSummary,
        },
        {
          key: "revenue",
          request: () =>
            dashboardAPI.getRevenue({
              period,
            }),
          normalize: normalizeRevenue,
        },
        {
          key: "recentInvoices",
          request: () =>
            dashboardAPI.getRecentInvoices({
              limit: 5,
            }),
          normalize: normalizeRecentInvoices,
        },
        {
          key: "paymentOverview",
          request: () =>
            dashboardAPI.getPaymentOverview(),
          normalize: normalizePaymentOverview,
        },
      ];

      try {
        const results =
          await Promise.allSettled(
            requests.map(
              async (item) => {
                const response =
                  await item.request();

                const payload =
                  unwrapResponse(response);

                return item.normalize(
                  payload
                );
              }
            )
          );

        /* IGNORE STALE RESPONSES */

        if (
          !mountedRef.current ||
          requestId !== requestIdRef.current
        ) {
          return;
        }

        const nextData = {};
        const nextErrors = {};

        let successfulRequests = 0;

        results.forEach((result, index) => {
          const key = requests[index].key;

          if (
            result.status === "fulfilled"
          ) {
            nextData[key] = result.value;

            successfulRequests += 1;
          } else {
            nextData[key] = null;

            nextErrors[key] =
              getErrorMessage(result.reason) ||
              result.reason?.message ||
              "Unable to load data.";
          }
        });

        setData(nextData);
        setErrors(nextErrors);

        if (successfulRequests > 0) {
          setLastUpdated(new Date());
        }

      } catch (error) {
        if (
          !mountedRef.current ||
          requestId !== requestIdRef.current
        ) {
          return;
        }

        setData(null);

        setErrors({
          general: getErrorMessage(error),
        });

      } finally {
        if (
          mountedRef.current &&
          requestId === requestIdRef.current
        ) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [period]
  );

  /* INITIAL LOAD AND PERIOD CHANGES */

  useEffect(() => {
    mountedRef.current = true;

    loadDashboard();

    return () => {
      mountedRef.current = false;

      requestIdRef.current += 1;
    };
  }, [loadDashboard]);

  /* MANUAL REFRESH */

  const refresh = useCallback(() => {
    return loadDashboard({
      background: true,
    });
  }, [loadDashboard]);

  return {
    data,
    errors,
    loading,
    refreshing,
    lastUpdated,
    refresh,
  };
}

/* =========================================
   MAIN DASHBOARD PAGE
========================================= */

export default function Dashboard() {
  const user = authStorage.getUser();

  const [period, setPeriod] =
    useState("30d");

  const {
    data,
    errors,
    loading,
    refreshing,
    lastUpdated,
    refresh,
  } = useDashboardData(period);

  /* PAGE TITLE */

  useEffect(() => {
    const previousTitle = document.title;

    document.title =
      "Overview — BillBuddy";

    return () => {
      document.title = previousTitle;
    };
  }, []);

  /* DASHBOARD DATA */

  const summary = data?.summary;
  const revenue = data?.revenue;
  const recentInvoices = data?.recentInvoices;
  const paymentOverview = data?.paymentOverview;

  const hasErrors =
    Object.keys(errors).length > 0;

  const allSectionsFailed =
    !loading &&
    !summary &&
    !revenue &&
    !recentInvoices &&
    !paymentOverview;

  const isNewWorkspace =
    summary?.totalCustomers === 0 &&
    summary?.draftInvoices === 0 &&
    Array.isArray(paymentOverview) &&
    paymentOverview.every(
      (item) => item.value === 0
    ) &&
    Array.isArray(recentInvoices) &&
    recentInvoices.length === 0;

  return (
    <div className="w-full min-w-0 pb-8">
      {/* DASHBOARD HEADER */}

      <DashboardHeader
        user={user}
        period={period}
        onPeriodChange={setPeriod}
        onRefresh={refresh}
        refreshing={refreshing || loading}
      />

      {/* LOADING STATE */}

      {loading ? (
        <DashboardSkeleton />
      ) : allSectionsFailed ? (
        /* COMPLETE DASHBOARD FAILURE */

        <Panel className="py-10">
          <EmptyState
            icon={AlertCircle}
            title="Unable to load dashboard"
            description={
              errors.general ||
              "We couldn't retrieve your business data. Check your connection and try again."
            }
            action={
              <Button
                icon={RefreshCw}
                loading={refreshing}
                onClick={refresh}
              >
                Retry
              </Button>
            }
          />
        </Panel>
      ) : (
        <div className="space-y-6">
          {/* PARTIAL API FAILURE */}

          {hasErrors && (
            <Alert
              type="warning"
              title="Some dashboard data is unavailable"
            >
              One or more sections could not
              be loaded. Available records
              are displayed below.
            </Alert>
          )}

          {/* NEW WORKSPACE ONBOARDING */}

          {isNewWorkspace && (
            <DashboardReveal>
              <OnboardingBanner />
            </DashboardReveal>
          )}

          {/* SUMMARY CARDS */}

          {summary ? (
            <SummaryCards
              summary={summary}
            />
          ) : (
            <SectionError
              title="Business summary"
              message={
                errors.summary ||
                "Summary unavailable."
              }
              onRetry={refresh}
            />
          )}

          {/* CHARTS */}

          <div className="grid grid-cols-1 xl:grid-cols-[1.65fr_1fr] gap-5">
            <DashboardReveal
              delay={0.1}
              className="min-w-0"
            >
              {revenue ? (
                <RevenueOverview
                  revenue={revenue}
                  period={period}
                />
              ) : (
                <SectionError
                  title="Revenue overview"
                  message={
                    errors.revenue ||
                    "Revenue data unavailable."
                  }
                  onRetry={refresh}
                />
              )}
            </DashboardReveal>

            <DashboardReveal
              delay={0.15}
              className="min-w-0"
            >
              {paymentOverview ? (
                <PaymentOverview
                  payments={paymentOverview}
                />
              ) : (
                <SectionError
                  title="Payment overview"
                  message={
                    errors.paymentOverview ||
                    "Payment data unavailable."
                  }
                  onRetry={refresh}
                />
              )}
            </DashboardReveal>
          </div>

          {/* RECENT INVOICES AND QUICK ACTIONS */}

          <div className="grid grid-cols-1 2xl:grid-cols-[1.8fr_1fr] gap-5">
            <DashboardReveal
              delay={0.2}
              className="min-w-0"
            >
              {recentInvoices ? (
                <RecentInvoices
                  invoices={recentInvoices}
                />
              ) : (
                <SectionError
                  title="Recent invoices"
                  message={
                    errors.recentInvoices ||
                    "Invoice records unavailable."
                  }
                  onRetry={refresh}
                />
              )}
            </DashboardReveal>

            <DashboardReveal
              delay={0.25}
              className="min-w-0"
            >
              <QuickActions />
            </DashboardReveal>
          </div>

          {/* ADDITIONAL BUSINESS ACTIVITY */}

          {summary && (
            <DashboardReveal delay={0.3}>
              <BusinessActivity
                summary={summary}
              />
            </DashboardReveal>
          )}

          {/* LAST UPDATED */}

          {lastUpdated && (
            <div
              className="
                flex flex-wrap items-center
                justify-between gap-3
                text-[11px] text-muted
                pt-3
              "
            >
              <p>
                All amounts are displayed in INR.
              </p>

              <p
                className="flex items-center gap-2"
                aria-live="polite"
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{
                    background: hasErrors
                      ? COLORS.warning
                      : COLORS.success,
                  }}
                />

                {refreshing
                  ? "Updating dashboard..."
                  : `Last updated at ${lastUpdated.toLocaleTimeString(
                      "en-IN",
                      {
                        hour: "2-digit",
                        minute: "2-digit",
                      }
                    )}`}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
