
import {
  useEffect,
  useId,
  useRef,
} from "react";

import { createPortal } from "react-dom";

import {
  X,
  Search,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  Info,
  AlertTriangle,
  Inbox,
  ChevronDown,
} from "lucide-react";

/* =========================================
   BILLBUDDY — REUSABLE UI COMPONENTS
   Theme: Editorial Minimalism
========================================= */

function cx(...classes) {
  return classes.filter(Boolean).join(" ");
}

/* =========================================
   BUTTON
========================================= */

export function Button({
  children,
  variant = "primary",
  icon: Icon,
  loading = false,
  disabled = false,
  className = "",
  type = "button",
  ...props
}) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={cx(
        "btn",
        `btn-${variant}`,
        className
      )}
    >
      {loading ? (
        <LoaderCircle
          size={17}
          className="animate-spin"
          aria-hidden="true"
        />
      ) : Icon ? (
        <Icon size={17} aria-hidden="true" />
      ) : null}

      {children}
    </button>
  );
}

/* =========================================
   ICON BUTTON
========================================= */

export function IconButton({
  icon: Icon,
  label,
  className = "",
  type = "button",
  ...props
}) {
  return (
    <button
      {...props}
      type={type}
      title={label}
      aria-label={label}
      className={cx("btn-icon", className)}
    >
      {Icon && (
        <Icon
          size={18}
          strokeWidth={1.7}
          aria-hidden="true"
        />
      )}
    </button>
  );
}

/* =========================================
   FORM FIELD WRAPPER
========================================= */

export function FormField({
  label,
  htmlFor,
  required = false,
  error,
  help,
  children,
  className = "",
  errorId,
  helpId,
}) {
  return (
    <div className={cx("form-group", className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="form-label"
        >
          {label}

          {required && (
            <span
              className="text-[var(--accent-text)] ml-1"
              aria-hidden="true"
            >
              *
            </span>
          )}
        </label>
      )}

      {children}

      {error ? (
        <p
          id={errorId}
          className="form-error"
          role="alert"
        >
          {error}
        </p>
      ) : help ? (
        <p id={helpId} className="form-help">
          {help}
        </p>
      ) : null}
    </div>
  );
}

/* =========================================
   INPUT
========================================= */

export function Input({
  label,
  id,
  error,
  help,
  required = false,
  className = "",
  wrapperClassName = "",
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <FormField
      label={label}
      htmlFor={inputId}
      required={required}
      error={error}
      help={help}
      errorId={`${inputId}-error`}
      helpId={`${inputId}-help`}
      className={wrapperClassName}
    >
      <input
        {...props}
        id={inputId}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error
            ? `${inputId}-error`
            : help
              ? `${inputId}-help`
              : undefined
        }
        className={cx(
          "form-input",
          error && "!border-[var(--danger)]",
          className
        )}
      />
    </FormField>
  );
}

/* =========================================
   SELECT
========================================= */

export function Select({
  label,
  id,
  options = [],
  placeholder = "Select an option",
  error,
  help,
  required = false,
  className = "",
  wrapperClassName = "",
  ...props
}) {
  const generatedId = useId();
  const selectId = id || generatedId;

  return (
    <FormField
      label={label}
      htmlFor={selectId}
      required={required}
      error={error}
      help={help}
      errorId={`${selectId}-error`}
      helpId={`${selectId}-help`}
      className={wrapperClassName}
    >
      <div className="relative">
        <select
          {...props}
          id={selectId}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error
              ? `${selectId}-error`
              : help
                ? `${selectId}-help`
                : undefined
          }
          className={cx(
            "form-select appearance-none pr-10",
            error && "!border-[var(--danger)]",
            className
          )}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}

          {options.map((option) => {
            const item =
              typeof option === "string"
                ? {
                    label: option,
                    value: option,
                  }
                : option;

            return (
              <option
                key={item.value}
                value={item.value}
                disabled={item.disabled}
              >
                {item.label}
              </option>
            );
          })}
        </select>

        <ChevronDown
          size={16}
          className="
            absolute right-3 top-1/2
            -translate-y-1/2
            text-muted pointer-events-none
          "
          aria-hidden="true"
        />
      </div>
    </FormField>
  );
}

/* =========================================
   TEXTAREA
========================================= */

export function Textarea({
  label,
  id,
  error,
  help,
  required = false,
  className = "",
  wrapperClassName = "",
  rows = 4,
  ...props
}) {
  const generatedId = useId();
  const textareaId = id || generatedId;

  return (
    <FormField
      label={label}
      htmlFor={textareaId}
      required={required}
      error={error}
      help={help}
      errorId={`${textareaId}-error`}
      helpId={`${textareaId}-help`}
      className={wrapperClassName}
    >
      <textarea
        {...props}
        id={textareaId}
        rows={rows}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error
            ? `${textareaId}-error`
            : help
              ? `${textareaId}-help`
              : undefined
        }
        className={cx(
          "form-textarea",
          error && "!border-[var(--danger)]",
          className
        )}
      />
    </FormField>
  );
}

/* =========================================
   SEARCH INPUT
========================================= */

export function SearchInput({
  value = "",
  onChange,
  placeholder = "Search...",
  className = "",
  label = "Search",
}) {
  return (
    <div
      className={cx(
        "search-input",
        className
      )}
    >
      <Search size={17} aria-hidden="true" />

      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={label}
        onChange={(event) =>
          onChange?.(event.target.value)
        }
      />

      {value && (
        <button
          type="button"
          title="Clear search"
          aria-label="Clear search"
          onClick={() => onChange?.("")}
          className="
            text-muted
            hover:text-[var(--cream)]
            transition-colors
          "
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}

/* =========================================
   PANEL
========================================= */

export function Panel({
  children,
  title,
  description,
  action,
  className = "",
}) {
  return (
    <section className={cx("panel", className)}>
      {(title || description || action) && (
        <div
          className="
            flex items-start justify-between
            flex-wrap gap-4 mb-5
          "
        >
          <div>
            {title && (
              <h2 className="font-editorial text-2xl">
                {title}
              </h2>
            )}

            {description && (
              <p className="text-muted text-xs mt-1">
                {description}
              </p>
            )}
          </div>

          {action}
        </div>
      )}

      {children}
    </section>
  );
}

/* =========================================
   PAGE HEADER
========================================= */

export function PageHeader({
  title,
  description,
  eyebrow = "Your Workspace",
  action,
}) {
  return (
    <div className="page-header">
      <div>
        {eyebrow && (
          <p className="eyebrow mb-2">
            {eyebrow}
          </p>
        )}

        <h1 className="page-heading">
          {title}
        </h1>

        {description && (
          <p className="page-description">
            {description}
          </p>
        )}
      </div>

      {action && (
        <div className="flex items-center flex-wrap gap-3">
          {action}
        </div>
      )}
    </div>
  );
}

/* =========================================
   STATUS BADGE
========================================= */

const statusLabels = {
  paid: "Paid",
  partial: "Partial",
  unpaid: "Unpaid",
  overdue: "Overdue",
  draft: "Draft",
  issued: "Issued",
};

export function StatusBadge({
  status = "draft",
  className = "",
}) {
  const normalizedStatus = String(status)
    .trim()
    .toLowerCase();

  const aliases = {
    partially_paid: "partial",
    "partially paid": "partial",
  };

  const resolvedStatus =
    aliases[normalizedStatus] ||
    normalizedStatus;

  const knownStatus = Object.prototype.hasOwnProperty.call(
    statusLabels,
    resolvedStatus
  );

  const styleStatus = !knownStatus
    ? "draft"
    : resolvedStatus === "issued"
      ? "unpaid"
      : resolvedStatus;

  return (
    <span
      className={cx(
        "status-badge",
        `status-${styleStatus}`,
        className
      )}
    >
      {knownStatus
        ? statusLabels[resolvedStatus]
        : String(status)}
    </span>
  );
}

/* =========================================
   STAT CARD
========================================= */

export function StatCard({
  label,
  value,
  icon: Icon,
  description,
  trend,
  trendDirection = "neutral",
  className = "",
}) {
  const trendColors = {
    up: "text-[var(--success)]",
    down: "text-[var(--danger)]",
    neutral: "text-muted",
  };

  return (
    <div
      className={cx(
        "stat-card panel-hover",
        className
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="stat-label">
          {label}
        </span>

        {Icon && (
          <div className="stat-icon">
            <Icon
              size={20}
              strokeWidth={1.7}
              aria-hidden="true"
            />
          </div>
        )}
      </div>

      <div className="stat-value">
        {value}
      </div>

      {(description || trend) && (
        <div className="flex items-center flex-wrap gap-2 mt-3">
          {trend && (
            <span
              className={cx(
                "text-xs font-medium",
                trendColors[trendDirection] ||
                  trendColors.neutral
              )}
            >
              {trend}
            </span>
          )}

          {description && (
            <span className="text-muted text-xs">
              {description}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/* =========================================
   EMPTY STATE
========================================= */

export function EmptyState({
  icon: Icon = Inbox,
  title = "Nothing here yet",
  description,
  action,
  className = "",
}) {
  return (
    <div
      className={cx(
        "empty-state",
        className
      )}
    >
      <div className="empty-state-icon">
        <Icon
          size={28}
          strokeWidth={1.5}
          aria-hidden="true"
        />
      </div>

      <h3 className="font-editorial text-3xl text-[var(--cream)]">
        {title}
      </h3>

      {description && (
        <p className="max-w-sm text-sm text-muted">
          {description}
        </p>
      )}

      {action && (
        <div className="mt-2">
          {action}
        </div>
      )}
    </div>
  );
}

/* =========================================
   LOADING STATE
========================================= */

export function LoadingState({
  message = "Loading...",
  fullScreen = false,
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cx(
        "flex flex-col items-center justify-center gap-4",
        fullScreen ? "min-h-screen" : "py-20"
      )}
    >
      <div
        className="spinner"
        aria-hidden="true"
      />

      <p className="text-muted text-sm">
        {message}
      </p>
    </div>
  );
}

/* =========================================
   SKELETON LOADER
========================================= */

export function Skeleton({
  className = "",
  height = 20,
  width = "100%",
}) {
  return (
    <div
      className={cx("skeleton", className)}
      style={{
        height,
        width,
      }}
      aria-hidden="true"
    />
  );
}

/* =========================================
   ALERT MESSAGE
========================================= */

const alertVariants = {
  success: {
    icon: CheckCircle2,
    color: "var(--success)",
    background: "rgba(139, 182, 154, 0.08)",
  },

  error: {
    icon: AlertCircle,
    color: "var(--danger)",
    background: "rgba(225, 140, 133, 0.08)",
  },

  warning: {
    icon: AlertTriangle,
    color: "var(--warning)",
    background: "rgba(223, 179, 111, 0.08)",
  },

  info: {
    icon: Info,
    color: "var(--info)",
    background: "rgba(146, 177, 204, 0.08)",
  },
};

export function Alert({
  type = "info",
  title,
  children,
  onClose,
  className = "",
}) {
  const variant =
    alertVariants[type] ||
    alertVariants.info;

  const Icon = variant.icon;

  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={cx(
        "flex items-start gap-3 rounded-lg border p-4",
        className
      )}
      style={{
        color: variant.color,
        background: variant.background,
        borderColor: variant.color,
      }}
    >
      <Icon
        size={19}
        className="mt-0.5 shrink-0"
        aria-hidden="true"
      />

      <div className="flex-1 min-w-0">
        {title && (
          <p className="text-sm font-semibold mb-1">
            {title}
          </p>
        )}

        <div className="text-sm">
          {children}
        </div>
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss alert"
        >
          <X size={17} />
        </button>
      )}
    </div>
  );
}

/* =========================================
   ACCESSIBLE MODAL
========================================= */

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  closeOnBackdrop = true,
  closeOnEscape = true,
  dismissible = true,
}) {
  const titleId = useId();
  const descriptionId = useId();

  const panelRef = useRef(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  const sizes = {
    sm: "420px",
    md: "560px",
    lg: "760px",
    xl: "960px",
  };

  useEffect(() => {
    if (!open) return;

    const previousFocus =
      document.activeElement;

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const panel = panelRef.current;

    const focusableSelector = [
      "a[href]",
      "button:not([disabled])",
      "input:not([disabled]):not([type='hidden'])",
      "select:not([disabled])",
      "textarea:not([disabled])",
      "[tabindex]:not([tabindex='-1'])",
    ].join(",");

    function getFocusableElements() {
      return Array.from(
        panel?.querySelectorAll(
          focusableSelector
        ) || []
      ).filter(
        (element) =>
          element.getClientRects().length > 0
      );
    }

    const firstElement =
      getFocusableElements()[0];

    (firstElement || panel)?.focus();

    function handleKeyDown(event) {
      if (
        event.key === "Escape" &&
        closeOnEscape &&
        dismissible
      ) {
        event.preventDefault();
        closeRef.current?.();
        return;
      }

      if (event.key !== "Tab") return;

      const focusable =
        getFocusableElements();

      if (!focusable.length) {
        event.preventDefault();
        panel?.focus();
        return;
      }

      const first = focusable[0];
      const last =
        focusable[focusable.length - 1];

      const active = document.activeElement;

      if (!panel?.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }

      if (
        event.shiftKey &&
        (active === first || active === panel)
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (active === last || active === panel)
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      document.body.style.overflow =
        previousOverflow;

      document.removeEventListener(
        "keydown",
        handleKeyDown
      );

      if (previousFocus?.isConnected) {
        previousFocus.focus?.();
      }
    };
  }, [open, closeOnEscape, dismissible]);

  if (!open) return null;

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          closeOnBackdrop &&
          dismissible
        ) {
          onClose?.();
        }
      }}
    >
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={
          description
            ? descriptionId
            : undefined
        }
        tabIndex={-1}
        className="modal-panel"
        style={{
          maxWidth: sizes[size] || sizes.md,
        }}
      >
        {/* MODAL HEADER */}

        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h2
              id={titleId}
              className="font-editorial text-3xl"
            >
              {title}
            </h2>

            {description && (
              <p
                id={descriptionId}
                className="text-muted text-sm mt-2"
              >
                {description}
              </p>
            )}
          </div>

          {dismissible && (
            <IconButton
              icon={X}
              label="Close dialog"
              onClick={onClose}
            />
          )}
        </div>

        {/* MODAL CONTENT */}

        <div>
          {children}
        </div>

        {/* MODAL FOOTER */}

        {footer && (
          <div
            className="
              flex items-center justify-end
              flex-wrap gap-3 mt-6 pt-5
              border-t border-[var(--border)]
            "
          >
            {footer}
          </div>
        )}
      </section>
    </div>,
    document.body
  );
}

/* =========================================
   CONFIRMATION DIALOG
========================================= */

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = "Are you sure?",
  description =
    "This action cannot be undone.",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  loading = false,
  danger = true,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      closeOnBackdrop={!loading}
      closeOnEscape={!loading}
      dismissible={!loading}
      footer={
        <>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={loading}
          >
            {cancelLabel}
          </Button>

          <Button
            variant={
              danger ? "danger" : "primary"
            }
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {danger && (
        <div
          className="
            flex items-center gap-3 p-4
            rounded-lg
            bg-[rgba(225,140,133,0.08)]
            text-[var(--danger)]
          "
        >
          <AlertTriangle
            size={20}
            aria-hidden="true"
          />

          <p className="text-xs">
            Please review this action before
            continuing.
          </p>
        </div>
      )}
    </Modal>
  );
}

/* =========================================
   VIEW TOGGLE
========================================= */

export function ViewToggle({
  value,
  onChange,
  options = [],
}) {
  return (
    <div
      className="view-toggle"
      role="group"
      aria-label="Display mode"
    >
      {options.map((option) => {
        const Icon = option.icon;

        return (
          <button
            key={option.value}
            type="button"
            title={option.label}
            aria-label={option.label}
            aria-pressed={
              value === option.value
            }
            className={
              value === option.value
                ? "active"
                : ""
            }
            onClick={() =>
              onChange?.(option.value)
            }
          >
            {Icon ? (
              <Icon size={17} />
            ) : (
              option.label
            )}
          </button>
        );
      })}
    </div>
  );
}

/* =========================================
   DATA TABLE
========================================= */

export function DataTable({
  columns = [],
  rows = [],
  rowKey = "id",
  emptyMessage = "No records found.",
  className = "",
}) {
  return (
    <div
      className={cx(
        "table-container",
        className
      )}
    >
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                style={{
                  textAlign:
                    column.align || "left",
                }}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={
                  Math.max(columns.length, 1)
                }
              >
                <p className="text-center text-muted py-8">
                  {emptyMessage}
                </p>
              </td>
            </tr>
          ) : (
            rows.map((row, index) => (
              <tr
                key={
                  typeof rowKey === "function"
                    ? rowKey(row)
                    : row[rowKey] ?? index
                }
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    style={{
                      textAlign:
                        column.align || "left",
                    }}
                  >
                    {column.render
                      ? column.render(row)
                      : row[column.key] ?? "—"}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

/* =========================================
   PAGINATION
========================================= */

export function Pagination({
  page = 1,
  totalPages = 1,
  onChange,
}) {
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label="Pagination"
      className="
        flex items-center justify-between
        flex-wrap gap-3 mt-5
      "
    >
      <p className="text-muted text-xs">
        Page {page} of {totalPages}
      </p>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          disabled={page <= 1}
          onClick={() =>
            onChange?.(page - 1)
          }
        >
          Previous
        </Button>

        <Button
          variant="outline"
          disabled={page >= totalPages}
          onClick={() =>
            onChange?.(page + 1)
          }
        >
          Next
        </Button>
      </div>
    </nav>
  );
}

/* =========================================
   CURRENCY FORMATTER

   All monetary values are stored in paise.
   Example: 150000 paise = Rs. 1500.
========================================= */

export function formatCurrency(
  amount = 0,
  currency = "INR"
) {
  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount)) {
    return "—";
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numericAmount / 100);
}

/* =========================================
   DATE FORMATTER
========================================= */

export function formatDate(value) {
  if (!value) return "—";

  const dateOnly =
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value);

  const date = new Date(
    dateOnly ? `${value}T00:00:00Z` : value
  );

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(dateOnly ? { timeZone: "UTC" } : {}),
  }).format(date);
}
