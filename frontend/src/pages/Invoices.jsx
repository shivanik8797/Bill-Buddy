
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
  useSearchParams,
} from "react-router-dom";

import {
  motion,
  useReducedMotion,
} from "motion/react";

import {
  Plus,
  FileText,
  ReceiptText,
  LayoutGrid,
  List,
  Download,
  Copy,
  Trash2,
  Pencil,
  Eye,
  ArrowUpRight,
  RefreshCw,
  Wallet,
  Clock3,
  CircleCheck,
  AlertCircle,
  CalendarDays,
  UserRound,
  X,
  Filter,
} from "lucide-react";

import {
  Button,
  IconButton,
  PageHeader,
  Panel,
  StatCard,
  SearchInput,
  StatusBadge,
  EmptyState,
  Skeleton,
  Alert,
  ConfirmDialog,
  ViewToggle,
  Pagination,
  formatCurrency,
  formatDate,
} from "../components/UI.jsx";

import {
  invoiceAPI,
  downloadInvoicePDF,
  getErrorMessage,
} from "../api.js";

/* =========================================
   BILLBUDDY — INVOICE MANAGEMENT

   Design: Hybrid Table / Card Layout
   Theme: Dark Editorial
   Currency: INR / Integer Paise
========================================= */

const PAGE_SIZE = 10;

const VIEW_STORAGE_KEY =
  "billbuddy_invoice_view";

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "draft", label: "Draft" },
  { value: "paid", label: "Paid" },
  { value: "partial", label: "Partially paid" },
  { value: "unpaid", label: "Unpaid" },
  { value: "overdue", label: "Overdue" },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "amount-high", label: "Highest amount" },
  { value: "amount-low", label: "Lowest amount" },
  { value: "due-date", label: "Due date" },
  { value: "customer", label: "Customer name" },
];

const VIEW_OPTIONS = [
  {
    value: "table",
    label: "Table view",
    icon: List,
  },
  {
    value: "grid",
    label: "Card view",
    icon: LayoutGrid,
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
        "The invoice request could not be completed."
    );
  }

  return body?.data ?? body;
}

function extractInvoices(response) {
  const payload = unwrapResponse(response);

  if (Array.isArray(payload)) {
    return payload;
  }

  if (Array.isArray(payload?.invoices)) {
    return payload.invoices;
  }

  if (Array.isArray(payload?.items)) {
    return payload.items;
  }

  throw new Error(
    "The server returned an invalid invoice list."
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

/* =========================================
   INVOICE DATA HELPERS
========================================= */

function getInvoiceNumber(invoice) {
  return (
    invoice.invoiceNumber ||
    `Draft #${invoice.id}`
  );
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

function getCustomerEmail(invoice) {
  return (
    invoice.customerSnapshot?.email ||
    invoice.customer?.email ||
    invoice.customerEmail ||
    ""
  );
}

function isDraft(invoice) {
  return (
    String(invoice.status ?? "")
      .toLowerCase() === "draft"
  );
}

function getTotal(invoice) {
  const amount = Number(invoice.total ?? 0);

  return Number.isSafeInteger(amount) &&
    amount >= 0
    ? amount
    : 0;
}

function getAmountPaid(invoice) {
  const amount = Number(
    invoice.amountPaid ?? 0
  );

  return Number.isSafeInteger(amount) &&
    amount >= 0
    ? amount
    : 0;
}

function getBalance(invoice) {
  return Math.max(
    0,
    getTotal(invoice) -
      getAmountPaid(invoice)
  );
}

function getInvoiceStatus(invoice) {
  if (isDraft(invoice)) {
    return "draft";
  }

  const status = String(
    invoice.paymentStatus ??
    invoice.status ??
    "unpaid"
  ).toLowerCase();

  if (
    status === "paid" ||
    (
      getTotal(invoice) > 0 &&
      getBalance(invoice) === 0
    )
  ) {
    return "paid";
  }

  if (
    invoice.isOverdue === true ||
    status === "overdue"
  ) {
    return "overdue";
  }

  if (
    status === "partial" ||
    status === "partially_paid" ||
    getAmountPaid(invoice) > 0
  ) {
    return "partial";
  }

  return "unpaid";
}

function getInvoicePath(invoice) {
  return `/dashboard/invoices/${encodeURIComponent(
    invoice.id
  )}`;
}

function getEditPath(invoice) {
  return `${getInvoicePath(invoice)}/edit`;
}

function getDateTimestamp(value) {
  if (!value) {
    return null;
  }

  const timestamp = new Date(value).getTime();

  return Number.isFinite(timestamp)
    ? timestamp
    : null;
}

function getCreatedTimestamp(invoice) {
  return (
    getDateTimestamp(invoice.createdAt) ??
    getDateTimestamp(invoice.issueDate) ??
    0
  );
}

function getCustomerInitials(invoice) {
  return getCustomerName(invoice)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
}

function getTemplateName(template) {
  const templates = {
    classic: "Classic",
    executive: "Executive",
    modern: "Modern",
    creative: "Creative",
  };

  return (
    templates[
      String(template || "classic").toLowerCase()
    ] || "Classic"
  );
}

/* =========================================
   VIEW PREFERENCE
========================================= */

function getSavedView() {
  try {
    const saved = localStorage.getItem(
      VIEW_STORAGE_KEY
    );

    return saved === "grid"
      ? "grid"
      : "table";
  } catch {
    return "table";
  }
}

function saveView(view) {
  try {
    localStorage.setItem(
      VIEW_STORAGE_KEY,
      view
    );
  } catch {
    // View remains available for this session.
  }
}

/* =========================================
   FILTER AND SORT HELPERS
========================================= */

function filterInvoices(
  invoices,
  search,
  status
) {
  const query = search
    .trim()
    .toLowerCase();

  return invoices.filter((invoice) => {
    const invoiceStatus =
      getInvoiceStatus(invoice);

    const matchesStatus =
      status === "all" ||
      status === invoiceStatus;

    if (!matchesStatus) {
      return false;
    }

    if (!query) {
      return true;
    }

    const searchableText = [
      getInvoiceNumber(invoice),
      getCustomerName(invoice),
      getCustomerEmail(invoice),
      invoice.notes,
      invoiceStatus,
      getTemplateName(invoice.template),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return searchableText.includes(query);
  });
}

function sortInvoices(invoices, sortBy) {
  const sorted = [...invoices];

  sorted.sort((a, b) => {
    switch (sortBy) {
      case "oldest":
        return (
          getCreatedTimestamp(a) -
          getCreatedTimestamp(b)
        );

      case "amount-high":
        return getTotal(b) - getTotal(a);

      case "amount-low":
        return getTotal(a) - getTotal(b);

      case "customer":
        return getCustomerName(a)
          .localeCompare(
            getCustomerName(b),
            "en",
            { sensitivity: "base" }
          );

      case "due-date": {
        const dateA =
          getDateTimestamp(a.dueDate) ??
          Number.MAX_SAFE_INTEGER;

        const dateB =
          getDateTimestamp(b.dueDate) ??
          Number.MAX_SAFE_INTEGER;

        return dateA - dateB;
      }

      case "newest":
      default:
        return (
          getCreatedTimestamp(b) -
          getCreatedTimestamp(a)
        );
    }
  });

  return sorted;
}

/* =========================================
   INVOICE STATISTICS
========================================= */

function calculateStatistics(invoices) {
  const statistics = {
    total: invoices.length,
    draft: 0,
    paid: 0,
    partial: 0,
    unpaid: 0,
    overdue: 0,
    outstanding: 0,
    outstandingAmount: 0,
    paidAmount: 0,
    overdueAmount: 0,
  };

  invoices.forEach((invoice) => {
    const status =
      getInvoiceStatus(invoice);

    statistics[status] += 1;

    if (status === "draft") {
      return;
    }

    const balance = getBalance(invoice);

    statistics.paidAmount +=
      getAmountPaid(invoice);

    if (balance > 0) {
      statistics.outstanding += 1;
      statistics.outstandingAmount += balance;
    }

    if (status === "overdue") {
      statistics.overdueAmount += balance;
    }
  });

  return statistics;
}

/* =========================================
   STATISTICS CARDS
========================================= */

function InvoiceStatistics({ statistics }) {
  return (
    <div className="
      grid grid-cols-1
      sm:grid-cols-2
      2xl:grid-cols-4
      gap-4
    ">
      <StatCard
        label="All invoices"
        value={statistics.total.toLocaleString("en-IN")}
        icon={ReceiptText}
        description={`${statistics.draft} draft invoices`}
      />

      <StatCard
        label="Paid invoices"
        value={statistics.paid.toLocaleString("en-IN")}
        icon={CircleCheck}
        description={`${formatCurrency(
          statistics.paidAmount
        )} received across issued invoices`}
      />

      <StatCard
        label="Outstanding"
        value={statistics.outstanding.toLocaleString("en-IN")}
        icon={Wallet}
        description={`${formatCurrency(
          statistics.outstandingAmount
        )} remaining`}
      />

      <StatCard
        label="Overdue invoices"
        value={statistics.overdue.toLocaleString("en-IN")}
        icon={Clock3}
        description={`${formatCurrency(
          statistics.overdueAmount
        )} overdue`}
      />
    </div>
  );
}

/* =========================================
   FILTER TOOLBAR
========================================= */

function InvoiceToolbar({
  search,
  onSearchChange,
  status,
  onStatusChange,
  sortBy,
  onSortChange,
  view,
  onViewChange,
  onReset,
  onRefresh,
  refreshing,
}) {
  const hasFilters =
    search.trim() !== "" ||
    status !== "all" ||
    sortBy !== "newest";

  return (
    <div className="space-y-3">
      <div className="
        flex flex-col
        xl:flex-row
        xl:items-center
        justify-between gap-3
      ">
        {/* SEARCH */}

        <div className="flex-1 min-w-0 max-w-xl">
          <SearchInput
            value={search}
            onChange={onSearchChange}
            placeholder="Search invoice or customer..."
            label="Search invoices"
          />
        </div>

        {/* FILTERS */}

        <div className="
          flex flex-wrap items-center gap-3
        ">
          <div className="relative">
            <Filter
              size={15}
              className="
                absolute left-3 top-1/2
                -translate-y-1/2
                text-muted pointer-events-none
              "
            />

            <select
              value={status}
              onChange={(event) =>
                onStatusChange(event.target.value)
              }
              aria-label="Filter by invoice status"
              className="
                form-select
                !pl-9
                min-h-[42px]
                text-xs
              "
            >
              {STATUS_OPTIONS.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* SORT */}

          <select
            value={sortBy}
            onChange={(event) =>
              onSortChange(event.target.value)
            }
            aria-label="Sort invoices"
            className="
              form-select
              min-h-[42px]
              text-xs
            "
          >
            {SORT_OPTIONS.map((option) => (
              <option
                key={option.value}
                value={option.value}
              >
                {option.label}
              </option>
            ))}
          </select>

          {/* VIEW TOGGLE */}

          <ViewToggle
            value={view}
            onChange={onViewChange}
            options={VIEW_OPTIONS}
          />

          {/* REFRESH */}

          <IconButton
            icon={RefreshCw}
            label="Refresh invoices"
            onClick={onRefresh}
            disabled={refreshing}
            className={
              refreshing
                ? "motion-safe:animate-pulse"
                : ""
            }
          />
        </div>
      </div>

      {/* RESET FILTERS */}

      {hasFilters && (
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted">
            Filters applied
          </span>

          <button
            type="button"
            onClick={onReset}
            className="
              inline-flex items-center gap-1.5
              text-xs text-[var(--accent-text)]
              hover:text-[var(--accent-hover)]
              transition-colors
            "
          >
            <X size={13} />
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}

/* =========================================
   INVOICE ACTION BUTTONS
========================================= */

function InvoiceActions({
  invoice,
  onDownload,
  onDuplicate,
  onDelete,
  busy,
  expanded = false,
}) {
  const draft = isDraft(invoice);

  const actions = [
    {
      label: "View invoice",
      icon: Eye,
      to: getInvoicePath(invoice),
    },

    ...(draft
      ? [
          {
            label: "Edit draft",
            icon: Pencil,
            to: getEditPath(invoice),
          },
        ]
      : [
          {
            label: "Download PDF",
            icon: Download,
            onClick: () =>
              onDownload(invoice),
          },
        ]),

    {
      label: "Duplicate invoice",
      icon: Copy,
      onClick: () =>
        onDuplicate(invoice),
    },

    ...(draft
      ? [
          {
            label: "Delete draft",
            icon: Trash2,
            danger: true,
            onClick: () =>
              onDelete(invoice),
          },
        ]
      : []),
  ];

  return (
    <div className="
      flex flex-wrap items-center gap-1.5
    ">
      {actions.map((action) => {
        const Icon = action.icon;

        const className = [
          expanded
            ? "btn btn-secondary !px-3 !py-2 text-xs"
            : "btn-icon",
          action.danger
            ? "hover:!text-[var(--danger)]"
            : "",
        ].join(" ");

        if (action.to) {
          return (
            <Link
              key={action.label}
              to={action.to}
              className={className}
              aria-label={action.label}
              title={action.label}
            >
              <Icon
                size={16}
                strokeWidth={1.7}
              />

              {expanded && (
                <span>{action.label}</span>
              )}
            </Link>
          );
        }

        return (
          <button
            key={action.label}
            type="button"
            onClick={action.onClick}
            disabled={busy}
            className={className}
            aria-label={action.label}
            title={action.label}
          >
            <Icon
              size={16}
              strokeWidth={1.7}
            />

            {expanded && (
              <span>{action.label}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* =========================================
   CUSTOMER AVATAR
========================================= */

function CustomerAvatar({ invoice }) {
  return (
    <div className="
      w-9 h-9 rounded-lg
      shrink-0
      flex items-center justify-center
      bg-[var(--accent-soft)]
      text-[var(--accent-text)]
      text-xs font-semibold
    ">
      {getCustomerInitials(invoice)}
    </div>
  );
}

/* =========================================
   TABLE VIEW
========================================= */

function InvoiceTable({
  invoices,
  onDownload,
  onDuplicate,
  onDelete,
  busyId,
}) {
  return (
    <div className="
      table-container overflow-x-auto
    ">
      <table className="
        data-table min-w-[1050px]
      ">
        <thead>
          <tr>
            <th scope="col">Invoice</th>
            <th scope="col">Customer</th>
            <th scope="col">Issue date</th>
            <th scope="col">Due date</th>
            <th scope="col">Total amount</th>
            <th scope="col">Balance</th>
            <th scope="col">Status</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>

        <tbody>
          {invoices.map((invoice) => {
            const status =
              getInvoiceStatus(invoice);

            const draft = isDraft(invoice);

            const busy =
              busyId === invoice.id;

            return (
              <tr
                key={invoice.id}
                aria-busy={busy}
              >
                {/* INVOICE NUMBER */}

                <td>
                  <div className="
                    flex items-center gap-3
                  ">
                    <div className="
                      w-9 h-10 rounded-md
                      flex items-center
                      justify-center
                      bg-[var(--bg-tertiary)]
                      text-[var(--accent-text)]
                      shrink-0
                    ">
                      <FileText
                        size={18}
                        strokeWidth={1.6}
                      />
                    </div>

                    <div>
                      <Link
                        to={getInvoicePath(invoice)}
                        className="
                          text-sm font-medium
                          whitespace-nowrap
                          hover:text-[var(--accent-text)]
                          transition-colors
                        "
                      >
                        {getInvoiceNumber(invoice)}
                      </Link>

                      <p className="
                        text-[11px]
                        text-muted mt-1
                      ">
                        {getTemplateName(
                          invoice.template
                        )}
                      </p>
                    </div>
                  </div>
                </td>

                {/* CUSTOMER */}

                <td>
                  <div className="
                    flex items-center gap-3
                  ">
                    <CustomerAvatar
                      invoice={invoice}
                    />

                    <div className="min-w-0">
                      <p className="
                        text-sm font-medium
                        max-w-[180px] truncate
                      ">
                        {getCustomerName(invoice)}
                      </p>

                      {getCustomerEmail(invoice) && (
                        <p className="
                          text-[11px] text-muted
                          max-w-[180px] truncate mt-1
                        ">
                          {getCustomerEmail(invoice)}
                        </p>
                      )}
                    </div>
                  </div>
                </td>

                {/* ISSUE DATE */}

                <td>
                  <span className="
                    text-xs text-secondary
                    whitespace-nowrap
                  ">
                    {invoice.issueDate
                      ? formatDate(invoice.issueDate)
                      : "—"}
                  </span>
                </td>

                {/* DUE DATE */}

                <td>
                  <span className={[
                    "text-xs whitespace-nowrap",
                    status === "overdue"
                      ? "text-[var(--danger)]"
                      : "text-secondary",
                  ].join(" ")}>
                    {invoice.dueDate
                      ? formatDate(invoice.dueDate)
                      : "—"}
                  </span>
                </td>

                {/* TOTAL AMOUNT */}

                <td>
                  <span className="
                    text-sm font-semibold
                    tabular-nums whitespace-nowrap
                  ">
                    {formatCurrency(
                      getTotal(invoice)
                    )}
                  </span>
                </td>

                {/* BALANCE */}

                <td>
                  <span className={[
                    "text-xs font-medium",
                    "tabular-nums whitespace-nowrap",
                    status === "paid"
                      ? "text-[var(--success)]"
                      : status === "overdue"
                        ? "text-[var(--danger)]"
                        : "text-secondary",
                  ].join(" ")}>
                    {draft
                      ? "—"
                      : formatCurrency(
                          getBalance(invoice)
                        )}
                  </span>
                </td>

                {/* STATUS */}

                <td>
                  <StatusBadge
                    status={status}
                  />
                </td>

                {/* ACTIONS */}

                <td>
                  <InvoiceActions
                    invoice={invoice}
                    onDownload={onDownload}
                    onDuplicate={onDuplicate}
                    onDelete={onDelete}
                    busy={busy}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* =========================================
   PAYMENT PROGRESS BAR
========================================= */

function PaymentProgress({ invoice }) {
  if (isDraft(invoice)) {
    return null;
  }

  const total = getTotal(invoice);
  const paid = getAmountPaid(invoice);

  const percentage =
    total > 0
      ? Math.min(100, (paid / total) * 100)
      : getInvoiceStatus(invoice) === "paid"
        ? 100
        : 0;

  return (
    <div className="mt-4">
      <div className="
        flex justify-between
        items-center gap-3
        mb-2
      ">
        <span className="text-[11px] text-muted">
          Payment progress
        </span>

        <span className="
          text-[11px] text-secondary
          tabular-nums
        ">
          {percentage.toFixed(0)}%
        </span>
      </div>

      <div
        role="progressbar"
        aria-label="Invoice payment progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percentage)}
        className="
          h-1.5 rounded-full
          bg-[var(--bg-hover)]
          overflow-hidden
        "
      >
        <div
          className="
            h-full rounded-full
            transition-all duration-300
          "
          style={{
            width: `${percentage}%`,
            background:
              percentage >= 100
                ? "var(--success)"
                : "var(--terracotta)",
          }}
        />
      </div>
    </div>
  );
}

/* =========================================
   INVOICE CARD
========================================= */

function InvoiceCard({
  invoice,
  onDownload,
  onDuplicate,
  onDelete,
  busy,
  index,
}) {
  const reducedMotion =
    useReducedMotion();

  const status =
    getInvoiceStatus(invoice);

  const draft = isDraft(invoice);

  return (
    <motion.article
      initial={
        reducedMotion
          ? false
          : { opacity: 0, y: 12 }
      }
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reducedMotion ? 0 : 0.3,
        delay: reducedMotion
          ? 0
          : Math.min(index * 0.04, 0.2),
      }}
      aria-busy={busy}
      className="
        management-card
        flex flex-col
        min-w-0
        p-5
      "
    >
      {/* CARD HEADER */}

      <div className="
        flex items-start
        justify-between gap-3
      ">
        <div className="
          w-11 h-12 rounded-lg
          flex items-center justify-center
          bg-[var(--accent-soft)]
          text-[var(--accent-text)]
        ">
          <ReceiptText
            size={23}
            strokeWidth={1.5}
          />
        </div>

        <StatusBadge status={status} />
      </div>

      {/* INVOICE IDENTIFICATION */}

      <div className="mt-5">
        <Link
          to={getInvoicePath(invoice)}
          className="
            font-editorial text-2xl
            hover:text-[var(--accent-text)]
            transition-colors
            break-words
          "
        >
          {getInvoiceNumber(invoice)}
        </Link>

        <p className="text-xs text-muted mt-1">
          {getTemplateName(invoice.template)}
          {" "}template
        </p>
      </div>

      {/* CUSTOMER */}

      <div className="
        flex items-center gap-3
        mt-5
      ">
        <CustomerAvatar invoice={invoice} />

        <div className="min-w-0">
          <p className="text-sm font-medium truncate">
            {getCustomerName(invoice)}
          </p>

          <p className="text-[11px] text-muted truncate">
            {getCustomerEmail(invoice) ||
              "Customer"}
          </p>
        </div>
      </div>

      {/* INVOICE DATES */}

      <div className="
        grid grid-cols-2 gap-3
        mt-5 pt-4
        border-t border-[var(--border)]
      ">
        <div>
          <p className="
            flex items-center gap-1.5
            text-[11px] text-muted
          ">
            <CalendarDays size={13} />
            Issue date
          </p>

          <p className="text-xs mt-2">
            {invoice.issueDate
              ? formatDate(invoice.issueDate)
              : "Not issued"}
          </p>
        </div>

        <div>
          <p className="
            flex items-center gap-1.5
            text-[11px] text-muted
          ">
            <Clock3 size={13} />
            Due date
          </p>

          <p className={[
            "text-xs mt-2",
            status === "overdue"
              ? "text-[var(--danger)]"
              : "",
          ].join(" ")}>
            {invoice.dueDate
              ? formatDate(invoice.dueDate)
              : "Not set"}
          </p>
        </div>
      </div>

      {/* FINANCIAL INFORMATION */}

      <div className="
        mt-5 pt-4
        border-t border-[var(--border)]
      ">
        <p className="text-xs text-muted">
          Total invoice amount
        </p>

        <p className="
          text-2xl font-semibold
          tabular-nums tracking-tight
          mt-1 break-words
        ">
          {formatCurrency(getTotal(invoice))}
        </p>

        {!draft && (
          <div className="
            flex items-center
            justify-between gap-3 mt-3
          ">
            <span className="text-xs text-muted">
              Balance due
            </span>

            <span className={[
              "text-xs font-medium tabular-nums",
              status === "overdue"
                ? "text-[var(--danger)]"
                : status === "paid"
                  ? "text-[var(--success)]"
                  : "text-secondary",
            ].join(" ")}>
              {formatCurrency(
                getBalance(invoice)
              )}
            </span>
          </div>
        )}

        <PaymentProgress invoice={invoice} />
      </div>

      {/* CARD FOOTER */}

      <div className="
        flex items-center
        justify-between gap-3
        mt-auto pt-5
      ">
        <InvoiceActions
          invoice={invoice}
          onDownload={onDownload}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          busy={busy}
        />

        <Link
          to={getInvoicePath(invoice)}
          className="
            text-muted
            hover:text-[var(--accent-text)]
            transition-colors
          "
          aria-label={`Open ${getInvoiceNumber(invoice)}`}
        >
          <ArrowUpRight size={19} />
        </Link>
      </div>
    </motion.article>
  );
}

/* =========================================
   GRID VIEW
========================================= */

function InvoiceGrid({
  invoices,
  onDownload,
  onDuplicate,
  onDelete,
  busyId,
}) {
  return (
    <div className="
      grid grid-cols-1
      md:grid-cols-2
      2xl:grid-cols-3
      gap-4
    ">
      {invoices.map((invoice, index) => (
        <InvoiceCard
          key={invoice.id}
          invoice={invoice}
          index={index}
          onDownload={onDownload}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          busy={busyId === invoice.id}
        />
      ))}
    </div>
  );
}

/* =========================================
   LOADING SKELETON
========================================= */

function InvoiceLoadingSkeleton({ view }) {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="Loading invoices"
    >
      <div className="
        grid grid-cols-1
        sm:grid-cols-2
        2xl:grid-cols-4
        gap-4
      ">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="panel p-5"
          >
            <Skeleton
              width="60%"
              height={14}
            />

            <div className="mt-5">
              <Skeleton
                width="45%"
                height={30}
              />
            </div>

            <div className="mt-4">
              <Skeleton
                width="85%"
                height={12}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="
        flex flex-wrap gap-3
      ">
        <Skeleton
          width="45%"
          height={42}
        />

        <Skeleton
          width={130}
          height={42}
        />

        <Skeleton
          width={120}
          height={42}
        />
      </div>

      {view === "grid" ? (
        <div className="
          grid grid-cols-1
          md:grid-cols-2
          2xl:grid-cols-3
          gap-4
        ">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <div
              key={index}
              className="panel p-5"
            >
              <Skeleton
                width={45}
                height={48}
              />

              <div className="mt-5">
                <Skeleton
                  width="70%"
                  height={26}
                />
              </div>

              <div className="space-y-4 mt-5">
                <Skeleton height={15} />
                <Skeleton height={15} />
                <Skeleton height={15} />
              </div>

              <div className="mt-6">
                <Skeleton
                  width="60%"
                  height={30}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="panel p-5 space-y-4">
          <Skeleton height={30} />

          {[0, 1, 2, 3, 4, 5].map((index) => (
            <Skeleton
              key={index}
              height={56}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* =========================================
   INVOICE DATA HOOK
========================================= */

function useInvoices() {
  const [invoices, setInvoices] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const requestIdRef = useRef(0);
  const mountedRef = useRef(false);

  const loadInvoices = useCallback(
    async ({ background = false } = {}) => {
      const requestId =
        ++requestIdRef.current;

      if (background) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const response =
          await invoiceAPI.getAll({
            all: true,
          });

        const records =
          extractInvoices(response);

        if (
          !mountedRef.current ||
          requestId !== requestIdRef.current
        ) {
          return false;
        }

        if (
          records.some(
            (invoice) =>
              !invoice ||
              invoice.id == null
          )
        ) {
          throw new Error(
            "One or more invoice records are invalid."
          );
        }

        setInvoices(records);

        return true;

      } catch (requestError) {
        if (
          mountedRef.current &&
          requestId === requestIdRef.current
        ) {
          setError(
            getError(requestError)
          );
        }

        return false;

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
    []
  );

  useEffect(() => {
    mountedRef.current = true;

    loadInvoices();

    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
    };
  }, [loadInvoices]);

  const refresh = useCallback(() => {
    return loadInvoices({
      background: true,
    });
  }, [loadInvoices]);

  const removeInvoice = useCallback((id) => {
    setInvoices((previous) =>
      previous.filter(
        (invoice) => invoice.id !== id
      )
    );
  }, []);

  return {
    invoices,
    loading,
    refreshing,
    error,
    refresh,
    removeInvoice,
  };
}

/* =========================================
   MAIN INVOICES PAGE
========================================= */

export default function Invoices() {
  const navigate = useNavigate();

  const [
    searchParams,
    setSearchParams,
  ] = useSearchParams();

  const {
    invoices,
    loading,
    refreshing,
    error,
    refresh,
    removeInvoice,
  } = useInvoices();

  const [search, setSearch] =
    useState("");

  const [sortBy, setSortBy] =
    useState("newest");

  const [view, setView] =
    useState(getSavedView);

  const [page, setPage] =
    useState(1);

  const [busyId, setBusyId] =
    useState(null);

  const [deleteTarget, setDeleteTarget] =
    useState(null);

  const [deleting, setDeleting] =
    useState(false);

  const [notification, setNotification] =
    useState(null);

  const actionLockRef = useRef(false);
  const mountedRef = useRef(true);

  /* =========================================
     URL STATUS FILTER
  ========================================= */

  const requestedStatus =
    searchParams.get("status") || "all";

  const status = STATUS_OPTIONS.some(
    (option) =>
      option.value === requestedStatus
  )
    ? requestedStatus
    : "all";

  /* =========================================
     PAGE LIFECYCLE
  ========================================= */

  useEffect(() => {
    mountedRef.current = true;

    const previousTitle = document.title;

    document.title =
      "Invoices — BillBuddy";

    return () => {
      mountedRef.current = false;
      document.title = previousTitle;
    };
  }, []);

  /* =========================================
     AUTO DISMISS SUCCESS NOTIFICATIONS
  ========================================= */

  useEffect(() => {
    if (
      !notification ||
      notification.type !== "success"
    ) {
      return;
    }

    const timeout = setTimeout(() => {
      setNotification(null);
    }, 4500);

    return () => clearTimeout(timeout);
  }, [notification]);

  /* =========================================
     RESET PAGE WHEN FILTERS CHANGE
  ========================================= */

  useEffect(() => {
    setPage(1);
  }, [search, status, sortBy]);

  /* =========================================
     COMPUTED STATISTICS
  ========================================= */

  const statistics = useMemo(
    () => calculateStatistics(invoices),
    [invoices]
  );

  /* =========================================
     FILTERED AND SORTED INVOICES
  ========================================= */

  const filteredInvoices = useMemo(() => {
    const filtered = filterInvoices(
      invoices,
      search,
      status
    );

    return sortInvoices(
      filtered,
      sortBy
    );
  }, [
    invoices,
    search,
    status,
    sortBy,
  ]);

  /* =========================================
     PAGINATION
  ========================================= */

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredInvoices.length /
      PAGE_SIZE
    )
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const startIndex =
    (currentPage - 1) * PAGE_SIZE;

  const endIndex = Math.min(
    startIndex + PAGE_SIZE,
    filteredInvoices.length
  );

  const visibleInvoices =
    filteredInvoices.slice(
      startIndex,
      endIndex
    );

  useEffect(() => {
    setPage((previous) =>
      Math.min(previous, totalPages)
    );
  }, [totalPages]);

  /* =========================================
     FILTER HANDLERS
  ========================================= */

  function handleStatusChange(value) {
    const nextParams =
      new URLSearchParams(searchParams);

    if (value === "all") {
      nextParams.delete("status");
    } else {
      nextParams.set("status", value);
    }

    setSearchParams(nextParams, {
      replace: true,
    });

    setPage(1);
  }

  function handleViewChange(value) {
    if (
      value !== "table" &&
      value !== "grid"
    ) {
      return;
    }

    setView(value);
    saveView(value);
  }

  function handleResetFilters() {
    setSearch("");
    setSortBy("newest");
    handleStatusChange("all");
    setPage(1);
  }

  /* =========================================
     DOWNLOAD INVOICE PDF
  ========================================= */

  async function handleDownload(invoice) {
    if (
      actionLockRef.current ||
      isDraft(invoice)
    ) {
      return;
    }

    actionLockRef.current = true;

    setBusyId(invoice.id);
    setNotification(null);

    try {
      await downloadInvoicePDF(
        invoice.id,
        getInvoiceNumber(invoice)
      );

      if (!mountedRef.current) {
        return;
      }

      setNotification({
        type: "success",
        title: "PDF download started",
        message: `${getInvoiceNumber(
          invoice
        )} is ready.`,
      });

    } catch (downloadError) {
      if (!mountedRef.current) {
        return;
      }

      setNotification({
        type: "error",
        title: "Download failed",
        message: getError(downloadError),
      });

    } finally {
      actionLockRef.current = false;

      if (mountedRef.current) {
        setBusyId(null);
      }
    }
  }

  /* =========================================
     DUPLICATE INVOICE
  ========================================= */

  async function handleDuplicate(invoice) {
    if (actionLockRef.current) {
      return;
    }

    actionLockRef.current = true;

    setBusyId(invoice.id);
    setNotification(null);

    try {
      const response =
        await invoiceAPI.duplicate(
          invoice.id
        );

      const payload =
        unwrapResponse(response);

      const duplicatedInvoice =
        payload?.invoice ?? payload;

      if (!mountedRef.current) {
        return;
      }

      if (duplicatedInvoice?.id == null) {
        await refresh();

        throw new Error(
          "The server did not return the duplicated invoice ID. Check your invoice list before retrying."
        );
      }

      /* DUPLICATION MUST CREATE A DRAFT */

      if (
        duplicatedInvoice.status &&
        !isDraft(duplicatedInvoice)
      ) {
        await refresh();

        throw new Error(
          "The duplicated invoice was not returned as a draft."
        );
      }

      navigate(
        getEditPath(duplicatedInvoice),
        {
          state: {
            duplicated: true,
            sourceInvoice:
              getInvoiceNumber(invoice),
          },
        }
      );

    } catch (duplicateError) {
      if (!mountedRef.current) {
        return;
      }

      setNotification({
        type: "error",
        title: "Duplication failed",
        message: getError(duplicateError),
      });

    } finally {
      actionLockRef.current = false;

      if (mountedRef.current) {
        setBusyId(null);
      }
    }
  }

  /* =========================================
     OPEN DELETE CONFIRMATION
  ========================================= */

  function handleDeleteRequest(invoice) {
    if (actionLockRef.current) {
      return;
    }

    if (!isDraft(invoice)) {
      setNotification({
        type: "error",
        title: "Invoice cannot be deleted",
        message:
          "Only draft invoices can be deleted.",
      });

      return;
    }

    setDeleteTarget(invoice);
  }

  /* =========================================
     DELETE DRAFT INVOICE
  ========================================= */

  async function handleConfirmDelete() {
    if (
      !deleteTarget ||
      deleting ||
      actionLockRef.current
    ) {
      return;
    }

    if (!isDraft(deleteTarget)) {
      setDeleteTarget(null);

      return;
    }

    const target = deleteTarget;

    actionLockRef.current = true;

    setDeleting(true);
    setBusyId(target.id);
    setNotification(null);

    try {
      const response =
        await invoiceAPI.delete(
          target.id
        );

      unwrapResponse(response);

      if (!mountedRef.current) {
        return;
      }

      removeInvoice(target.id);
      setDeleteTarget(null);

      setNotification({
        type: "success",
        title: "Draft deleted",
        message: `${getInvoiceNumber(
          target
        )} has been deleted successfully.`,
      });

    } catch (deleteError) {
      if (!mountedRef.current) {
        return;
      }

      setDeleteTarget(null);

      setNotification({
        type: "error",
        title: "Unable to delete draft",
        message: getError(deleteError),
      });

    } finally {
      actionLockRef.current = false;

      if (mountedRef.current) {
        setDeleting(false);
        setBusyId(null);
      }
    }
  }

  /* =========================================
     CLOSE DELETE CONFIRMATION
  ========================================= */

  function handleCloseDelete() {
    if (!deleting) {
      setDeleteTarget(null);
    }
  }

  /* =========================================
     RENDER PAGE
  ========================================= */

  return (
    <div className="
      w-full min-w-0 pb-8
      space-y-6
    ">
      {/* PAGE HEADER */}

      <PageHeader
        eyebrow="Billing management"
        title="Invoices."
        description="Create, organize and track all your business invoices."
        action={
          <Link
            to="/dashboard/invoices/new"
            className="btn btn-primary"
          >
            <Plus size={18} />
            New invoice
          </Link>
        }
      />

      {/* ACTION NOTIFICATIONS */}

      {notification && (
        <Alert
          type={notification.type}
          title={notification.title}
          onClose={() =>
            setNotification(null)
          }
        >
          {notification.message}
        </Alert>
      )}

      {/* INITIAL LOADING */}

      {loading ? (
        <InvoiceLoadingSkeleton
          view={view}
        />
      ) : error && invoices.length === 0 ? (
        /* INITIAL API ERROR */

        <Panel>
          <EmptyState
            icon={AlertCircle}
            title="Unable to load invoices"
            description={error}
            action={
              <Button
                icon={RefreshCw}
                loading={refreshing}
                onClick={refresh}
              >
                Try again
              </Button>
            }
          />
        </Panel>
      ) : (
        <>
          {/* BACKGROUND REFRESH ERROR */}

          {error && (
            <Alert
              type="warning"
              title="Unable to refresh invoices"
            >
              {error}
              {" "}Previously loaded records
              are still displayed.
            </Alert>
          )}

          {/* STATISTICS */}

          <InvoiceStatistics
            statistics={statistics}
          />

          {/* FILTER TOOLBAR */}

          <InvoiceToolbar
            search={search}
            onSearchChange={setSearch}
            status={status}
            onStatusChange={handleStatusChange}
            sortBy={sortBy}
            onSortChange={setSortBy}
            view={view}
            onViewChange={handleViewChange}
            onReset={handleResetFilters}
            onRefresh={refresh}
            refreshing={refreshing}
          />

          {/* RECORD COUNT */}

          <div className="
            flex flex-wrap items-center
            justify-between gap-3
          ">
            <p className="text-xs text-muted">
              {filteredInvoices.length.toLocaleString(
                "en-IN"
              )}
              {" "}
              {filteredInvoices.length === 1
                ? "invoice"
                : "invoices"}

              {filteredInvoices.length !==
                invoices.length &&
                ` of ${invoices.length} total`}
            </p>

            {refreshing && (
              <p
                className="
                  text-xs text-muted
                  flex items-center gap-2
                "
                role="status"
              >
                <RefreshCw
                  size={13}
                  className="motion-safe:animate-spin"
                />

                Refreshing invoices...
              </p>
            )}
          </div>

          {/* NO INVOICES CREATED */}

          {invoices.length === 0 ? (
            <Panel>
              <EmptyState
                icon={ReceiptText}
                title="Your first invoice awaits."
                description="Create a professional invoice for your customer and start managing your business payments."
                action={
                  <Link
                    to="/dashboard/invoices/new"
                    className="btn btn-primary"
                  >
                    <Plus size={18} />
                    Create your first invoice
                  </Link>
                }
              />
            </Panel>
          ) : filteredInvoices.length === 0 ? (
            /* NO MATCHING FILTER RESULTS */

            <Panel>
              <EmptyState
                icon={FileText}
                title="No matching invoices"
                description="Try a different search term or clear the selected filters."
                action={
                  <Button
                    variant="secondary"
                    icon={X}
                    onClick={handleResetFilters}
                  >
                    Clear filters
                  </Button>
                }
              />
            </Panel>
          ) : (
            <>
              {/* HYBRID MANAGEMENT VIEW */}

              {view === "table" ? (
                <InvoiceTable
                  invoices={visibleInvoices}
                  onDownload={handleDownload}
                  onDuplicate={handleDuplicate}
                  onDelete={handleDeleteRequest}
                  busyId={busyId}
                />
              ) : (
                <InvoiceGrid
                  invoices={visibleInvoices}
                  onDownload={handleDownload}
                  onDuplicate={handleDuplicate}
                  onDelete={handleDeleteRequest}
                  busyId={busyId}
                />
              )}

              {/* PAGINATION */}

              <div className="
                flex flex-col
                sm:flex-row
                sm:items-center
                justify-between gap-4
                pt-3
              ">
                <p className="text-xs text-muted">
                  Showing{" "}
                  {startIndex + 1}
                  {"–"}
                  {endIndex}
                  {" of "}
                  {filteredInvoices.length}
                  {" "}invoices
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
        </>
      )}

      {/* DELETE CONFIRMATION DIALOG */}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={handleCloseDelete}
        onConfirm={handleConfirmDelete}
        title="Delete draft invoice?"
        description={
          deleteTarget
            ? `Are you sure you want to delete ${getInvoiceNumber(
                deleteTarget
              )}? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete draft"
        cancelLabel="Keep draft"
        loading={deleting}
        danger
      />
    </div>
  );
}
