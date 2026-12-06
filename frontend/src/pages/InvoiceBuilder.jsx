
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
  Plus,
  Trash2,
  Save,
  Send,
  Eye,
  FileText,
  UserRound,
  Package,
  CalendarDays,
  IndianRupee,
  Check,
  AlertCircle,
  RefreshCw,
  Settings,
  LayoutTemplate,
  ReceiptText,
  Info,
  X,
} from "lucide-react";

import {
  Button,
  IconButton,
  Input,
  Select,
  Textarea,
  Panel,
  Alert,
  EmptyState,
  LoadingState,
  ConfirmDialog,
  formatCurrency,
} from "../components/UI.jsx";

import InvoicePreview from "../components/InvoicePreview.jsx";

import {
  businessAPI,
  customerAPI,
  productAPI,
  invoiceAPI,
  getErrorMessage,
} from "../api.js";

/* =========================================
   BILLBUDDY — INVOICE BUILDER

   Design: Split-screen Editorial
   Currency: INR
   Monetary storage: Integer paise
   Percentage storage: Basis points
========================================= */

const MAX_ITEMS = 100;

const MAX_UNIT_PRICE = 10000000000;

const TEMPLATES = [
  {
    id: "classic",
    name: "Classic",
    description: "Timeless and professional",
    accent: "#24211e",
    background: "#ffffff",
  },
  {
    id: "executive",
    name: "Executive",
    description: "Structured corporate styling",
    accent: "#26384a",
    background: "#ffffff",
  },
  {
    id: "modern",
    name: "Modern",
    description: "Clean contemporary layout",
    accent: "#426b65",
    background: "#ffffff",
  },
  {
    id: "creative",
    name: "Creative",
    description: "Distinctive editorial styling",
    accent: "#c76d3a",
    background: "#fffaf3",
  },
];

const UNIT_OPTIONS = [
  { value: "unit", label: "Unit" },
  { value: "piece", label: "Piece" },
  { value: "hour", label: "Hour" },
  { value: "day", label: "Day" },
  { value: "month", label: "Month" },
  { value: "project", label: "Project" },
  { value: "service", label: "Service" },
  { value: "kg", label: "Kilogram" },
  { value: "meter", label: "Meter" },
  { value: "set", label: "Set" },
];

const TAX_OPTIONS = [
  { value: "0", label: "0% — No tax" },
  { value: "0.25", label: "0.25%" },
  { value: "3", label: "3%" },
  { value: "5", label: "5%" },
  { value: "12", label: "12%" },
  { value: "18", label: "18%" },
  { value: "28", label: "28%" },
  { value: "40", label: "40%" },
];

const PAYMENT_TERMS = [
  { value: "0", label: "Due on receipt" },
  { value: "7", label: "Net 7 days" },
  { value: "14", label: "Net 14 days" },
  { value: "15", label: "Net 15 days" },
  { value: "30", label: "Net 30 days" },
  { value: "45", label: "Net 45 days" },
  { value: "60", label: "Net 60 days" },
  { value: "custom", label: "Custom due date" },
];

const TAX_MODES = [
  { value: "none", label: "No tax" },
  { value: "standard", label: "Standard tax" },
  { value: "intra_state", label: "GST — CGST + SGST" },
  { value: "inter_state", label: "GST — IGST" },
];

/* =========================================
   GENERAL HELPERS
========================================= */

function createLocalId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}`;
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

function addDays(dateString, days) {
  const date = new Date(
    `${dateString}T12:00:00`
  );

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  date.setDate(
    date.getDate() + Number(days)
  );

  return getLocalDate(date);
}

function normalizeDate(value) {
  if (!value) {
    return "";
  }

  return String(value).slice(0, 10);
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(
    `${value}T00:00:00Z`
  );

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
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

function extractList(payload, keys = []) {
  if (Array.isArray(payload)) {
    return payload;
  }

  for (const key of keys) {
    if (Array.isArray(payload?.[key])) {
      return payload[key];
    }
  }

  throw new Error(
    "The server returned an invalid list."
  );
}

function extractInvoice(payload) {
  const invoice = payload?.invoice ?? payload;

  if (!invoice || invoice.id == null) {
    throw new Error(
      "The server did not return a valid invoice."
    );
  }

  return invoice;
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

function getCustomerName(customer) {
  return (
    customer?.name ||
    customer?.businessName ||
    "Unnamed customer"
  );
}

function getBusinessName(business) {
  return (
    business?.businessName ||
    business?.name ||
    ""
  );
}

/* =========================================
   MONEY AND PERCENTAGE CONVERSIONS
========================================= */

function decimalToInteger(
  value,
  decimalPlaces = 2
) {
  const text = String(value ?? "").trim();

  const pattern = new RegExp(
    `^\\d+(?:\\.\\d{0,${decimalPlaces}})?$`
  );

  if (!pattern.test(text)) {
    return null;
  }

  const [whole, fraction = ""] =
    text.split(".");

  const scale = 10 ** decimalPlaces;

  const result =
    Number(whole) * scale +
    Number(
      fraction.padEnd(decimalPlaces, "0")
    );

  return Number.isSafeInteger(result)
    ? result
    : null;
}

function rupeesToPaise(value) {
  return decimalToInteger(value, 2);
}

function percentToBasisPoints(value) {
  return decimalToInteger(value, 2);
}

function quantityToScaledInteger(value) {
  return decimalToInteger(value, 3);
}

function paiseToRupees(value) {
  const number = Number(value ?? 0);

  if (!Number.isSafeInteger(number)) {
    return "0.00";
  }

  return (number / 100).toFixed(2);
}

function basisPointsToPercent(value) {
  const number = Number(value ?? 0);

  return String(
    Number((number / 100).toFixed(2))
  );
}

function roundRatio(numerator, denominator) {
  const n = BigInt(numerator);
  const d = BigInt(denominator);

  const result = Number(
    (n + d / 2n) / d
  );

  if (!Number.isSafeInteger(result)) {
    throw new Error(
      "Invoice amount exceeds the supported limit."
    );
  }

  return result;
}

/* =========================================
   DEFAULT FORM DATA
========================================= */

function createEmptyItem() {
  return {
    localId: createLocalId(),
    productId: "",
    name: "",
    description: "",
    hsnSac: "",
    quantity: "1",
    unit: "unit",
    unitPrice: "0.00",
    discountRate: "0",
    taxRate: "0",
  };
}

function createInitialForm() {
  const today = getLocalDate();

  return {
    customerId: "",
    issueDate: today,
    dueDate: addDays(today, 14),
    paymentTerm: "14",
    currency: "INR",
    template: "classic",
    taxMode: "none",
    placeOfSupply: "",
    purchaseOrderNumber: "",
    notes: "",
    terms: "",
    items: [createEmptyItem()],
  };
}

/* =========================================
   EXISTING DRAFT NORMALIZATION
========================================= */

function normalizeDraft(invoice) {
  const issueDate =
    normalizeDate(invoice.issueDate) ||
    getLocalDate();

  const template = TEMPLATES.some(
    (item) => item.id === invoice.template
  )
    ? invoice.template
    : "classic";

  const taxMode = TAX_MODES.some(
    (item) => item.value === invoice.taxMode
  )
    ? invoice.taxMode
    : "none";

  const items = Array.isArray(invoice.items)
    ? invoice.items.map((item) => ({
        localId: createLocalId(),

        productId:
          item.productId == null
            ? ""
            : String(item.productId),

        name:
          item.name ||
          item.productName ||
          "",

        description:
          item.description || "",

        hsnSac:
          item.hsnSac || "",

        quantity:
          String(item.quantity ?? 1),

        unit:
          item.unit || "unit",

        unitPrice:
          paiseToRupees(item.unitPrice),

        discountRate:
          basisPointsToPercent(
            item.discountRateBps ?? 0
          ),

        taxRate:
          basisPointsToPercent(
            item.taxRateBps ?? 0
          ),
      }))
    : [];

  return {
    customerId:
      invoice.customerId == null
        ? ""
        : String(invoice.customerId),

    issueDate,

    dueDate:
      normalizeDate(invoice.dueDate) ||
      addDays(issueDate, 14),

    paymentTerm: "custom",

    currency: "INR",

    template,

    taxMode,

    placeOfSupply:
      invoice.placeOfSupply || "",

    purchaseOrderNumber:
      invoice.purchaseOrderNumber || "",

    notes:
      invoice.notes || "",

    terms:
      invoice.terms || "",

    items:
      items.length > 0
        ? items
        : [createEmptyItem()],
  };
}

/* =========================================
   INVOICE CALCULATION ENGINE

   1. Quantity × unit price
   2. Apply line discount
   3. Calculate tax on discounted amount
   4. Calculate final line total

   All monetary results are integer paise.
========================================= */

function calculateLine(item, taxMode) {
  const quantityScaled =
    quantityToScaledInteger(item.quantity) ?? 0;

  const unitPrice =
    rupeesToPaise(item.unitPrice) ?? 0;

  const discountRateBps = Math.min(
    10000,
    percentToBasisPoints(
      item.discountRate
    ) ?? 0
  );

  const taxRateBps =
    taxMode === "none"
      ? 0
      : Math.min(
          10000,
          percentToBasisPoints(
            item.taxRate
          ) ?? 0
        );

  const subtotal = roundRatio(
    BigInt(quantityScaled) *
      BigInt(unitPrice),
    1000
  );

  const discountAmount = roundRatio(
    BigInt(subtotal) *
      BigInt(discountRateBps),
    10000
  );

  const taxableAmount =
    subtotal - discountAmount;

  const taxAmount = roundRatio(
    BigInt(taxableAmount) *
      BigInt(taxRateBps),
    10000
  );

  const total =
    taxableAmount + taxAmount;

  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  if (taxMode === "intra_state") {
    cgstAmount = Math.floor(
      taxAmount / 2
    );

    sgstAmount =
      taxAmount - cgstAmount;
  }

  if (taxMode === "inter_state") {
    igstAmount = taxAmount;
  }

  return {
    quantity: quantityScaled / 1000,
    unitPrice,
    discountRateBps,
    taxRateBps,
    subtotal,
    discountAmount,
    taxableAmount,
    taxAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    total,
    lineTotal: total,
  };
}

function calculateInvoice(items, taxMode) {
  const calculatedItems = items.map(
    (item) => ({
      ...item,
      ...calculateLine(item, taxMode),
    })
  );

  const totals = calculatedItems.reduce(
    (result, item) => {
      result.subtotal += item.subtotal;

      result.discountTotal +=
        item.discountAmount;

      result.taxableAmount +=
        item.taxableAmount;

      result.taxTotal +=
        item.taxAmount;

      result.cgstTotal +=
        item.cgstAmount;

      result.sgstTotal +=
        item.sgstAmount;

      result.igstTotal +=
        item.igstAmount;

      result.total += item.total;

      return result;
    },
    {
      subtotal: 0,
      discountTotal: 0,
      taxableAmount: 0,
      taxTotal: 0,
      cgstTotal: 0,
      sgstTotal: 0,
      igstTotal: 0,
      total: 0,
    }
  );

  if (
    Object.values(totals).some(
      (value) =>
        !Number.isSafeInteger(value)
    )
  ) {
    throw new Error(
      "Invoice total exceeds the supported limit."
    );
  }

  return {
    items: calculatedItems,
    ...totals,
  };
}

/* =========================================
   FORM VALIDATION
========================================= */

function validateInvoice(
  form,
  business,
  customers,
  issuing = false
) {
  const errors = {};

  const customerExists = customers.some(
    (customer) =>
      String(customer.id) ===
      String(form.customerId)
  );

  if (!form.customerId) {
    errors.customerId =
      "Please select a customer.";
  } else if (!customerExists) {
    errors.customerId =
      "The selected customer is unavailable.";
  }

  if (!isValidDate(form.issueDate)) {
    errors.issueDate =
      "Enter a valid issue date.";
  }

  if (!isValidDate(form.dueDate)) {
    errors.dueDate =
      "Enter a valid due date.";
  } else if (
    isValidDate(form.issueDate) &&
    form.dueDate < form.issueDate
  ) {
    errors.dueDate =
      "Due date cannot precede issue date.";
  }

  if (
    !TEMPLATES.some(
      (template) =>
        template.id === form.template
    )
  ) {
    errors.template =
      "Select a valid invoice template.";
  }

  if (
    !TAX_MODES.some(
      (mode) =>
        mode.value === form.taxMode
    )
  ) {
    errors.taxMode =
      "Select a valid tax mode.";
  }

  const gstEnabled =
    form.taxMode === "intra_state" ||
    form.taxMode === "inter_state";

  if (issuing) {
    if (!getBusinessName(business).trim()) {
      errors.business =
        "Complete your business profile before issuing an invoice.";
    }

    if (gstEnabled) {
      const gstin = String(
        business?.gstin || ""
      )
        .trim()
        .toUpperCase();

      if (
        !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(
          gstin
        )
      ) {
        errors.business =
          "Enter a valid GSTIN in your business profile.";
      }

      if (!form.placeOfSupply.trim()) {
        errors.placeOfSupply =
          "Place of supply is required for GST invoices.";
      }
    }
  }

  if (
    form.items.length === 0 ||
    form.items.length > MAX_ITEMS
  ) {
    errors.items =
      `An invoice must contain between 1 and ${MAX_ITEMS} items.`;
  }

  form.items.forEach((item, index) => {
    const prefix = `items.${index}`;

    if (!item.name.trim()) {
      errors[`${prefix}.name`] =
        "Item name is required.";
    } else if (item.name.length > 200) {
      errors[`${prefix}.name`] =
        "Item name cannot exceed 200 characters.";
    }

    const quantity =
      quantityToScaledInteger(
        item.quantity
      );

    if (
      quantity === null ||
      quantity <= 0 ||
      quantity > 100000000
    ) {
      errors[`${prefix}.quantity`] =
        "Enter a quantity between 0.001 and 100,000.";
    }

    const unitPrice =
      rupeesToPaise(item.unitPrice);

    if (
      unitPrice === null ||
      unitPrice < 0 ||
      unitPrice > MAX_UNIT_PRICE
    ) {
      errors[`${prefix}.unitPrice`] =
        "Enter a valid unit price with up to two decimal places.";
    }

    const discount =
      percentToBasisPoints(
        item.discountRate
      );

    if (
      discount === null ||
      discount > 10000
    ) {
      errors[`${prefix}.discountRate`] =
        "Discount must be between 0% and 100%.";
    }

    if (form.taxMode !== "none") {
      const tax =
        percentToBasisPoints(
          item.taxRate
        );

      if (
        tax === null ||
        tax > 10000
      ) {
        errors[`${prefix}.taxRate`] =
          "Enter a valid tax percentage.";
      }
    }

    if (
      issuing &&
      gstEnabled &&
      !item.hsnSac.trim()
    ) {
      errors[`${prefix}.hsnSac`] =
        "Enter the applicable HSN or SAC code.";
    }

    if (item.description.length > 1000) {
      errors[`${prefix}.description`] =
        "Description cannot exceed 1,000 characters.";
    }
  });

  if (form.notes.length > 2000) {
    errors.notes =
      "Notes cannot exceed 2,000 characters.";
  }

  if (form.terms.length > 2000) {
    errors.terms =
      "Payment terms cannot exceed 2,000 characters.";
  }

  if (Object.keys(errors).length === 0) {
    try {
      const totals = calculateInvoice(
        form.items,
        form.taxMode
      );

      if (issuing && totals.total <= 0) {
        errors.total =
          "The invoice total must be greater than zero.";
      }
    } catch (error) {
      errors.total = error.message;
    }
  }

  return errors;
}

/* =========================================
   BACKEND PAYLOAD BUILDER

   Server must independently calculate
   and validate all financial totals.
========================================= */

function buildInvoicePayload(form) {
  return {
    customerId: Number(form.customerId),

    issueDate: form.issueDate,

    dueDate: form.dueDate,

    currency: "INR",

    template: form.template,

    taxMode: form.taxMode,

    placeOfSupply:
      form.placeOfSupply.trim(),

    purchaseOrderNumber:
      form.purchaseOrderNumber.trim(),

    notes:
      form.notes.trim(),

    terms:
      form.terms.trim(),

    items: form.items.map(
      (item, index) => ({
        productId: item.productId
          ? Number(item.productId)
          : null,

        name: item.name.trim(),

        description:
          item.description.trim(),

        hsnSac:
          item.hsnSac.trim(),

        quantity:
          quantityToScaledInteger(
            item.quantity
          ) / 1000,

        unit: item.unit,

        unitPrice:
          rupeesToPaise(
            item.unitPrice
          ),

        discountRateBps:
          percentToBasisPoints(
            item.discountRate
          ),

        taxRateBps:
          form.taxMode === "none"
            ? 0
            : percentToBasisPoints(
                item.taxRate
              ),

        position: index,
      })
    ),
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
      flex flex-wrap
      items-start
      justify-between
      gap-3 mb-5
    ">
      <div className="flex items-start gap-3">
        {Icon && (
          <div className="
            w-10 h-10
            rounded-lg
            flex items-center
            justify-center
            bg-[var(--accent-soft)]
            text-[var(--accent-text)]
            shrink-0
          ">
            <Icon size={19} strokeWidth={1.7} />
          </div>
        )}

        <div>
          <h2 className="font-editorial text-2xl">
            {title}
          </h2>

          {description && (
            <p className="text-xs text-muted mt-1">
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
   BUSINESS PROFILE SUMMARY
========================================= */

function BusinessSummary({
  business,
  error,
}) {
  const name = getBusinessName(business);

  return (
    <Panel>
      <SectionHeading
        icon={ReceiptText}
        title="Your business"
        description="Invoice sender information"
        action={
          <Link
            to="/dashboard/settings"
            className="
              btn btn-secondary
              text-xs
            "
          >
            <Settings size={15} />
            Edit profile
          </Link>
        }
      />

      {error && (
        <Alert
          type="error"
          title="Business profile incomplete"
        >
          {error}
        </Alert>
      )}

      {name ? (
        <div className="
          rounded-lg
          border border-[var(--border)]
          bg-[var(--bg-primary)]
          p-4
        ">
          <p className="text-sm font-semibold">
            {name}
          </p>

          {business.email && (
            <p className="text-xs text-secondary mt-2">
              {business.email}
            </p>
          )}

          {business.phone && (
            <p className="text-xs text-secondary mt-1">
              {business.phone}
            </p>
          )}

          {business.address && (
            <p className="
              text-xs text-muted
              whitespace-pre-line mt-2
            ">
              {business.address}
            </p>
          )}

          {business.gstin && (
            <p className="text-xs text-muted mt-2">
              GSTIN: {business.gstin}
            </p>
          )}
        </div>
      ) : (
        <Alert type="warning">
          Your business profile is incomplete.
          Complete it before issuing an invoice.
        </Alert>
      )}
    </Panel>
  );
}

/* =========================================
   CUSTOMER SELECTION
========================================= */

function CustomerSection({
  customers,
  selectedCustomer,
  form,
  errors,
  onChange,
  disabled,
}) {
  const options = customers.map(
    (customer) => ({
      value: String(customer.id),

      label: [
        getCustomerName(customer),
        customer.email,
      ]
        .filter(Boolean)
        .join(" — "),
    })
  );

  return (
    <Panel>
      <SectionHeading
        icon={UserRound}
        title="Bill to"
        description="Choose the invoice recipient"
        action={
          <Link
            to="/dashboard/customers"
            className="btn btn-secondary text-xs"
          >
            <Plus size={15} />
            Manage customers
          </Link>
        }
      />

      {customers.length === 0 ? (
        <EmptyState
          icon={UserRound}
          title="No customers available"
          description="Add a customer before creating your invoice."
          action={
            <Link
              to="/dashboard/customers"
              className="btn btn-primary"
            >
              <Plus size={16} />
              Add customer
            </Link>
          }
        />
      ) : (
        <>
          <Select
            label="Customer"
            value={form.customerId}
            options={options}
            placeholder="Select a customer"
            required
            disabled={disabled}
            error={errors.customerId}
            onChange={(event) =>
              onChange(
                "customerId",
                event.target.value
              )
            }
          />

          {selectedCustomer && (
            <div className="
              mt-4 p-4 rounded-lg
              border border-[var(--border)]
              bg-[var(--bg-primary)]
            ">
              <div className="flex items-start gap-3">
                <div className="
                  w-10 h-10 rounded-lg
                  flex items-center
                  justify-center
                  bg-[var(--accent-soft)]
                  text-[var(--accent-text)]
                ">
                  <UserRound size={19} />
                </div>

                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {getCustomerName(
                      selectedCustomer
                    )}
                  </p>

                  {selectedCustomer.email && (
                    <p className="text-xs text-secondary mt-1 break-all">
                      {selectedCustomer.email}
                    </p>
                  )}

                  {selectedCustomer.phone && (
                    <p className="text-xs text-secondary mt-1">
                      {selectedCustomer.phone}
                    </p>
                  )}

                  {selectedCustomer.address && (
                    <p className="text-xs text-muted mt-2 whitespace-pre-line">
                      {selectedCustomer.address}
                    </p>
                  )}

                  {selectedCustomer.gstin && (
                    <p className="text-xs text-muted mt-2">
                      GSTIN: {selectedCustomer.gstin}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </Panel>
  );
}

/* =========================================
   INVOICE INFORMATION
========================================= */

function InvoiceInformation({
  form,
  errors,
  onChange,
  onIssueDateChange,
  onPaymentTermChange,
  disabled,
}) {
  return (
    <Panel>
      <SectionHeading
        icon={CalendarDays}
        title="Invoice information"
        description="Set invoice dates and payment schedule"
      />

      <div className="form-grid">
        <Input
          label="Issue date"
          type="date"
          value={form.issueDate}
          required
          disabled={disabled}
          error={errors.issueDate}
          onChange={(event) =>
            onIssueDateChange(
              event.target.value
            )
          }
        />

        <Input
          label="Due date"
          type="date"
          min={form.issueDate || undefined}
          value={form.dueDate}
          required
          disabled={disabled}
          error={errors.dueDate}
          onChange={(event) => {
            onChange(
              "dueDate",
              event.target.value
            );

            onChange(
              "paymentTerm",
              "custom"
            );
          }}
        />

        <Select
          label="Payment schedule"
          value={form.paymentTerm}
          options={PAYMENT_TERMS}
          disabled={disabled}
          onChange={(event) =>
            onPaymentTermChange(
              event.target.value
            )
          }
        />

        <Input
          label="Currency"
          value="INR — Indian Rupee"
          readOnly
          disabled
        />
      </div>

      <div className="mt-4">
        <Input
          label="Purchase order reference"
          placeholder="Optional PO number"
          value={form.purchaseOrderNumber}
          maxLength={100}
          disabled={disabled}
          onChange={(event) =>
            onChange(
              "purchaseOrderNumber",
              event.target.value
            )
          }
        />
      </div>

      <div className="
        mt-4 p-3 rounded-lg
        bg-[var(--bg-primary)]
        border border-[var(--border)]
        flex items-start gap-2
      ">
        <Info
          size={16}
          className="
            text-[var(--accent-text)]
            shrink-0 mt-0.5
          "
        />

        <p className="text-xs text-muted leading-relaxed">
          Your official invoice number will
          be generated automatically when
          the invoice is issued.
        </p>
      </div>
    </Panel>
  );
}

/* =========================================
   TAX SETTINGS
========================================= */

function TaxSettings({
  form,
  business,
  errors,
  onChange,
  disabled,
}) {
  const gstEnabled =
    form.taxMode === "intra_state" ||
    form.taxMode === "inter_state";

  return (
    <Panel>
      <SectionHeading
        icon={IndianRupee}
        title="Tax settings"
        description="Configure applicable invoice taxes"
      />

      <Select
        label="Tax treatment"
        options={TAX_MODES}
        value={form.taxMode}
        disabled={disabled}
        error={errors.taxMode}
        onChange={(event) =>
          onChange(
            "taxMode",
            event.target.value
          )
        }
      />

      {gstEnabled && (
        <div className="space-y-4 mt-4">
          <Input
            label="Business GSTIN"
            value={business?.gstin || ""}
            placeholder="Set GSTIN in business settings"
            readOnly
          />

          <Input
            label="Place of supply"
            value={form.placeOfSupply}
            placeholder="Enter applicable state and state code"
            maxLength={100}
            disabled={disabled}
            error={errors.placeOfSupply}
            required
            onChange={(event) =>
              onChange(
                "placeOfSupply",
                event.target.value
              )
            }
          />

          {!business?.gstin && (
            <Alert type="warning">
              Add your GSTIN in business
              settings before issuing a GST invoice.
            </Alert>
          )}

          <p className="text-xs text-muted leading-relaxed">
            {form.taxMode === "intra_state"
              ? "Applicable GST will be divided into CGST and SGST."
              : "Applicable GST will be displayed as IGST."}
            {" "}Verify the correct tax treatment
            and rate for your transaction.
          </p>
        </div>
      )}
    </Panel>
  );
}

/* =========================================
   INDIVIDUAL INVOICE LINE ITEM
========================================= */

function LineItem({
  item,
  index,
  products,
  taxMode,
  errors,
  onChange,
  onProductSelect,
  onRemove,
  canRemove,
  disabled,
}) {
  const prefix = `items.${index}`;

  const gstEnabled =
    taxMode === "intra_state" ||
    taxMode === "inter_state";

  const productOptions = products.map(
    (product) => ({
      value: String(product.id),

      label: [
        product.name || "Unnamed product",
        formatCurrency(
          product.unitPrice ??
          product.price ??
          0
        ),
      ].join(" — "),
    })
  );

  const taxOptions = TAX_OPTIONS.some(
    (option) =>
      option.value === item.taxRate
  )
    ? TAX_OPTIONS
    : [
        ...TAX_OPTIONS,
        {
          value: item.taxRate,
          label: `${item.taxRate}%`,
        },
      ];

  let calculated = null;

  try {
    calculated = calculateLine(
      item,
      taxMode
    );
  } catch {
    calculated = null;
  }

  function update(field, value) {
    onChange(
      item.localId,
      field,
      value
    );
  }

  return (
    <article className="
      rounded-xl
      border border-[var(--border)]
      bg-[var(--bg-primary)]
      p-4
      space-y-4
    ">
      {/* ITEM HEADER */}

      <div className="
        flex items-center
        justify-between gap-3
      ">
        <div className="flex items-center gap-2">
          <span className="
            w-7 h-7 rounded-md
            flex items-center
            justify-center
            bg-[var(--accent-soft)]
            text-[var(--accent-text)]
            text-xs font-semibold
          ">
            {String(index + 1).padStart(2, "0")}
          </span>

          <p className="text-sm font-medium">
            Line item {index + 1}
          </p>
        </div>

        <IconButton
          icon={Trash2}
          label={`Remove line item ${index + 1}`}
          disabled={disabled || !canRemove}
          onClick={() =>
            onRemove(item.localId)
          }
          className="hover:!text-[var(--danger)]"
        />
      </div>

      {/* PRODUCT CATALOGUE */}

      {products.length > 0 && (
        <Select
          label="Select from catalogue"
          value={item.productId}
          options={productOptions}
          placeholder="Custom item"
          disabled={disabled}
          onChange={(event) =>
            onProductSelect(
              item.localId,
              event.target.value
            )
          }
        />
      )}

      {/* ITEM NAME */}

      <Input
        label="Item or service name"
        value={item.name}
        placeholder="e.g. Website development"
        maxLength={200}
        required
        disabled={disabled}
        error={errors[`${prefix}.name`]}
        onChange={(event) =>
          update(
            "name",
            event.target.value
          )
        }
      />

      {/* DESCRIPTION */}

      <Textarea
        label="Description"
        value={item.description}
        placeholder="Optional item description"
        rows={2}
        maxLength={1000}
        disabled={disabled}
        error={
          errors[`${prefix}.description`]
        }
        onChange={(event) =>
          update(
            "description",
            event.target.value
          )
        }
      />

      {/* QUANTITY AND UNIT */}

      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Quantity"
          type="number"
          min="0.001"
          max="100000"
          step="0.001"
          value={item.quantity}
          required
          disabled={disabled}
          error={
            errors[`${prefix}.quantity`]
          }
          onChange={(event) =>
            update(
              "quantity",
              event.target.value
            )
          }
        />

        <Select
          label="Unit"
          options={UNIT_OPTIONS}
          value={item.unit}
          disabled={disabled}
          onChange={(event) =>
            update(
              "unit",
              event.target.value
            )
          }
        />
      </div>

      {/* PRICE AND DISCOUNT */}

      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Unit price (₹)"
          type="number"
          min="0"
          step="0.01"
          value={item.unitPrice}
          required
          disabled={disabled}
          error={
            errors[`${prefix}.unitPrice`]
          }
          onChange={(event) =>
            update(
              "unitPrice",
              event.target.value
            )
          }
        />

        <Input
          label="Discount (%)"
          type="number"
          min="0"
          max="100"
          step="0.01"
          value={item.discountRate}
          disabled={disabled}
          error={
            errors[`${prefix}.discountRate`]
          }
          onChange={(event) =>
            update(
              "discountRate",
              event.target.value
            )
          }
        />
      </div>

      {/* TAX RATE */}

      {taxMode !== "none" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label="Tax rate"
            value={item.taxRate}
            options={taxOptions}
            disabled={disabled}
            error={
              errors[`${prefix}.taxRate`]
            }
            onChange={(event) =>
              update(
                "taxRate",
                event.target.value
              )
            }
          />

          {gstEnabled && (
            <Input
              label="HSN / SAC"
              value={item.hsnSac}
              placeholder="Applicable code"
              maxLength={20}
              disabled={disabled}
              error={
                errors[`${prefix}.hsnSac`]
              }
              onChange={(event) =>
                update(
                  "hsnSac",
                  event.target.value
                )
              }
            />
          )}
        </div>
      )}

      {/* LINE TOTAL */}

      <div className="
        border-t border-[var(--border)]
        pt-4 space-y-2
      ">
        <div className="flex justify-between gap-3">
          <span className="text-xs text-muted">
            Subtotal
          </span>

          <span className="text-xs tabular-nums">
            {calculated
              ? formatCurrency(
                  calculated.subtotal
                )
              : "—"}
          </span>
        </div>

        {calculated?.discountAmount > 0 && (
          <div className="flex justify-between gap-3">
            <span className="text-xs text-muted">
              Discount
            </span>

            <span className="text-xs tabular-nums text-[var(--success)]">
              −{formatCurrency(
                calculated.discountAmount
              )}
            </span>
          </div>
        )}

        {calculated?.taxAmount > 0 && (
          <div className="flex justify-between gap-3">
            <span className="text-xs text-muted">
              Tax
            </span>

            <span className="text-xs tabular-nums">
              {formatCurrency(
                calculated.taxAmount
              )}
            </span>
          </div>
        )}

        <div className="
          flex items-center
          justify-between gap-3
          pt-2
        ">
          <span className="text-xs font-medium">
            Line total
          </span>

          <span className="
            text-lg font-semibold
            tabular-nums
            text-[var(--accent-text)]
          ">
            {calculated
              ? formatCurrency(
                  calculated.total
                )
              : "Invalid amount"}
          </span>
        </div>
      </div>
    </article>
  );
}

/* =========================================
   INVOICE ITEMS SECTION
========================================= */

function InvoiceItems({
  form,
  products,
  errors,
  onItemChange,
  onProductSelect,
  onAddItem,
  onRemoveItem,
  disabled,
}) {
  return (
    <Panel>
      <SectionHeading
        icon={Package}
        title="Line items"
        description="Add products and services"
        action={
          <Button
            variant="secondary"
            icon={Plus}
            disabled={
              disabled ||
              form.items.length >= MAX_ITEMS
            }
            onClick={onAddItem}
          >
            Add item
          </Button>
        }
      />

      {errors.items && (
        <Alert type="error">
          {errors.items}
        </Alert>
      )}

      <div className="space-y-4">
        {form.items.map((item, index) => (
          <LineItem
            key={item.localId}
            item={item}
            index={index}
            products={products}
            taxMode={form.taxMode}
            errors={errors}
            onChange={onItemChange}
            onProductSelect={onProductSelect}
            onRemove={onRemoveItem}
            canRemove={form.items.length > 1}
            disabled={disabled}
          />
        ))}
      </div>

      <button
        type="button"
        disabled={
          disabled ||
          form.items.length >= MAX_ITEMS
        }
        onClick={onAddItem}
        className="
          w-full mt-4
          flex items-center
          justify-center gap-2
          rounded-lg
          border border-dashed
          border-[var(--border-light)]
          p-4 text-xs
          text-[var(--accent-text)]
          hover:bg-[var(--accent-soft)]
          transition-colors
          disabled:opacity-50
        "
      >
        <Plus size={17} />
        Add another line item
      </button>

      <p className="text-[11px] text-muted mt-3">
        {form.items.length} of {MAX_ITEMS}
        {" "}available line items
      </p>
    </Panel>
  );
}

/* =========================================
   INVOICE TOTALS
========================================= */

function TotalRow({
  label,
  value,
  negative = false,
  highlight = false,
}) {
  return (
    <div className="
      flex items-center
      justify-between gap-3
    ">
      <span className="text-xs text-secondary">
        {label}
      </span>

      <span className={[
        "text-sm tabular-nums font-medium",
        highlight
          ? "text-[var(--success)]"
          : "",
      ].join(" ")}>
        {negative && value > 0 ? "−" : ""}
        {formatCurrency(value)}
      </span>
    </div>
  );
}

function InvoiceTotals({
  totals,
  taxMode,
  error,
}) {
  if (!totals) {
    return (
      <Panel>
        <Alert type="error">
          Unable to calculate invoice totals.
          Check your line item amounts.
        </Alert>
      </Panel>
    );
  }

  return (
    <Panel>
      <SectionHeading
        icon={IndianRupee}
        title="Invoice summary"
        description="Automatically calculated totals"
      />

      <div className="space-y-3">
        <TotalRow
          label="Subtotal"
          value={totals.subtotal}
        />

        <TotalRow
          label="Total discount"
          value={totals.discountTotal}
          negative
          highlight
        />

        <TotalRow
          label="Taxable amount"
          value={totals.taxableAmount}
        />

        {taxMode === "intra_state" ? (
          <>
            <TotalRow
              label="CGST"
              value={totals.cgstTotal}
            />

            <TotalRow
              label="SGST"
              value={totals.sgstTotal}
            />
          </>
        ) : taxMode === "inter_state" ? (
          <TotalRow
            label="IGST"
            value={totals.igstTotal}
          />
        ) : (
          <TotalRow
            label="Total tax"
            value={totals.taxTotal}
          />
        )}
      </div>

      <div className="
        mt-5 p-4 rounded-lg
        bg-[var(--accent-soft)]
        border border-[var(--border-light)]
      ">
        <p className="text-xs text-muted">
          Grand total
        </p>

        <p className="
          text-3xl font-semibold
          text-[var(--cream)]
          tabular-nums
          tracking-tight mt-2
          break-words
        ">
          {formatCurrency(totals.total)}
        </p>

        <p className="text-[11px] text-muted mt-2">
          Indian Rupees (INR)
        </p>
      </div>

      {error && (
        <div className="mt-4">
          <Alert type="error">
            {error}
          </Alert>
        </div>
      )}
    </Panel>
  );
}

/* =========================================
   TEMPLATE THUMBNAIL
========================================= */

function TemplateThumbnail({ template }) {
  return (
    <div
      aria-hidden="true"
      className="
        aspect-[3/4]
        rounded-md
        overflow-hidden
        border border-black/10
        p-2.5
      "
      style={{
        background: template.background,
      }}
    >
      <div
        className="h-2 w-1/2 rounded-[1px]"
        style={{
          background: template.accent,
        }}
      />

      <div className="h-[3px] w-1/3 bg-black/15 mt-2" />

      <div
        className="h-[2px] w-full mt-3"
        style={{
          background: template.accent,
        }}
      />

      <div className="flex justify-between mt-3 gap-3">
        <div className="space-y-1 w-1/2">
          <div className="h-[3px] bg-black/25 w-3/4" />
          <div className="h-[2px] bg-black/10 w-full" />
          <div className="h-[2px] bg-black/10 w-2/3" />
        </div>

        <div className="space-y-1 w-1/3">
          <div className="h-[3px] bg-black/25 w-full" />
          <div className="h-[2px] bg-black/10 w-full" />
        </div>
      </div>

      <div
        className="h-2 mt-4"
        style={{
          background: template.accent,
          opacity: 0.85,
        }}
      />

      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="
            flex justify-between
            gap-2 py-2
            border-b border-black/10
          "
        >
          <div className="h-[3px] w-1/2 bg-black/15" />
          <div className="h-[3px] w-1/4 bg-black/15" />
        </div>
      ))}

      <div
        className="h-4 w-1/2 ml-auto mt-3"
        style={{
          background: template.accent,
          opacity: 0.2,
        }}
      />
    </div>
  );
}

/* =========================================
   TEMPLATE SELECTOR
========================================= */

function TemplateSelector({
  selected,
  onChange,
  disabled,
}) {
  return (
    <Panel>
      <SectionHeading
        icon={LayoutTemplate}
        title="Invoice template"
        description="Choose how your invoice will look"
      />

      <div
        role="group"
        aria-label="Invoice template"
        className="grid grid-cols-2 gap-3"
      >
        {TEMPLATES.map((template) => {
          const active =
            selected === template.id;

          return (
            <button
              key={template.id}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() =>
                onChange(template.id)
              }
              className={[
                "relative text-left",
                "template-option",
                "rounded-lg border p-3",
                "transition-colors",
                active
                  ? "selected border-[var(--terracotta)] bg-[var(--accent-soft)]"
                  : "border-[var(--border)] bg-[var(--bg-primary)] hover:border-[var(--border-light)]",
              ].join(" ")}
            >
              <TemplateThumbnail
                template={template}
              />

              {active && (
                <span className="
                  absolute top-2 right-2
                  w-6 h-6 rounded-full
                  bg-[var(--terracotta)]
                  text-[var(--charcoal)]
                  flex items-center
                  justify-center
                ">
                  <Check size={15} />
                </span>
              )}

              <div className="mt-3">
                <p className="text-sm font-medium">
                  {template.name}
                </p>

                <p className="
                  text-[10px]
                  text-muted mt-1
                  leading-relaxed
                ">
                  {template.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </Panel>
  );
}

/* =========================================
   NOTES AND TERMS
========================================= */

function NotesSection({
  form,
  errors,
  onChange,
  disabled,
}) {
  return (
    <Panel>
      <SectionHeading
        icon={FileText}
        title="Notes & terms"
        description="Add additional customer information"
      />

      <div className="space-y-4">
        <Textarea
          label="Customer notes"
          placeholder="Thank you for your business..."
          value={form.notes}
          rows={4}
          maxLength={2000}
          disabled={disabled}
          error={errors.notes}
          onChange={(event) =>
            onChange(
              "notes",
              event.target.value
            )
          }
        />

        <Textarea
          label="Payment terms and instructions"
          placeholder="Payment instructions, bank details or agreed terms..."
          value={form.terms}
          rows={4}
          maxLength={2000}
          disabled={disabled}
          error={errors.terms}
          onChange={(event) =>
            onChange(
              "terms",
              event.target.value
            )
          }
        />
      </div>
    </Panel>
  );
}

/* =========================================
   LIVE INVOICE PREVIEW
========================================= */

function LivePreview({
  invoice,
  business,
  customer,
  template,
}) {
  return (
    <div className="
      invoice-preview-panel
      min-w-0
      xl:sticky xl:top-5
      self-start
    ">
      <div className="
        flex flex-wrap
        items-center
        justify-between gap-3
        mb-4
      ">
        <div className="flex items-center gap-2">
          <span className="
            w-2 h-2 rounded-full
            bg-[var(--success)]
          " />

          <span className="
            text-[11px]
            uppercase tracking-[0.18em]
            text-secondary
          ">
            Live preview
          </span>
        </div>

        <span className="text-xs text-muted">
          {TEMPLATES.find(
            (item) => item.id === template
          )?.name || "Classic"}
          {" "}· A4
        </span>
      </div>

      <div className="
        rounded-xl
        bg-[var(--bg-tertiary)]
        border border-[var(--border)]
        p-3 sm:p-5
        overflow-x-auto
      ">
        <InvoicePreview
          invoice={invoice}
          business={business}
          customer={customer}
          template={template}
        />
      </div>

      <div className="
        flex items-start gap-2
        mt-4
      ">
        <Info
          size={15}
          className="text-muted shrink-0"
        />

        <p className="
          text-[11px]
          text-muted leading-relaxed
        ">
          This preview updates automatically
          as you edit the invoice. The official
          PDF is generated by the server after
          the invoice is issued.
        </p>
      </div>
    </div>
  );
}

/* =========================================
   BUILDER DATA LOADING
========================================= */

function useBuilderData(invoiceId) {
  const [data, setData] = useState(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestRef.current;

    setLoading(true);
    setError("");
    setData(null);

    try {
      const requests = [
        businessAPI.get(),

        customerAPI.getAll({
          all: true,
        }),

        productAPI.getAll({
          all: true,
        }),
      ];

      if (invoiceId) {
        requests.push(
          invoiceAPI.getById(invoiceId)
        );
      }

      const responses =
        await Promise.all(requests);

      if (
        requestId !== requestRef.current
      ) {
        return;
      }

      const businessPayload =
        unwrapResponse(responses[0]);

      const customerPayload =
        unwrapResponse(responses[1]);

      const productPayload =
        unwrapResponse(responses[2]);

      const business =
        businessPayload?.business ??
        businessPayload ??
        {};

      const customers = extractList(
        customerPayload,
        ["customers", "items"]
      );

      const products = extractList(
        productPayload,
        ["products", "items"]
      );

      const invoice = invoiceId
        ? extractInvoice(
            unwrapResponse(responses[3])
          )
        : null;

      setData({
        business,
        customers,
        products,
        invoice,
      });

    } catch (requestError) {
      if (
        requestId === requestRef.current
      ) {
        setError(
          getError(requestError)
        );
      }

    } finally {
      if (
        requestId === requestRef.current
      ) {
        setLoading(false);
      }
    }
  }, [invoiceId]);

  useEffect(() => {
    load();

    return () => {
      requestRef.current += 1;
    };
  }, [load]);

  return {
    data,
    loading,
    error,
    reload: load,
  };
}

/* =========================================
   MAIN INVOICE BUILDER WORKSPACE
========================================= */

function InvoiceBuilderWorkspace({
  business,
  customers,
  products,
  existingInvoice,
}) {
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState(() =>
    existingInvoice
      ? normalizeDraft(existingInvoice)
      : createInitialForm()
  );

  const [draftId, setDraftId] = useState(
    existingInvoice?.id ?? null
  );

  const [errors, setErrors] =
    useState({});

  const [notification, setNotification] =
    useState(null);

  const [saving, setSaving] =
    useState(false);

  const [issuing, setIssuing] =
    useState(false);

  const [issueDialog, setIssueDialog] =
    useState(false);

  const [leaveDialog, setLeaveDialog] =
    useState(false);

  const [mobileView, setMobileView] =
    useState("editor");

  const [dirty, setDirty] =
    useState(false);

  const [savedAt, setSavedAt] =
    useState(null);

  const actionLockRef = useRef(false);

  const draftIdRef = useRef(
    existingInvoice?.id ?? null
  );

  const mountedRef = useRef(true);

  const formRef = useRef(null);

  const busy = saving || issuing;

  /* =========================================
     PAGE LIFECYCLE
  ========================================= */

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const previousTitle = document.title;

    document.title = draftId
      ? "Edit invoice — BillBuddy"
      : "Create invoice — BillBuddy";

    return () => {
      document.title = previousTitle;
    };
  }, [draftId]);

  /* DUPLICATION NOTIFICATION */

  useEffect(() => {
    if (location.state?.duplicated) {
      setNotification({
        type: "success",
        title: "Invoice duplicated",
        message:
          "A new draft has been created. Review its details before issuing.",
      });
    }
  }, [location.state]);

  /* UNSAVED CHANGES WARNING */

  useEffect(() => {
    function handleBeforeUnload(event) {
      if (!dirty) {
        return;
      }

      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener(
      "beforeunload",
      handleBeforeUnload
    );

    return () => {
      window.removeEventListener(
        "beforeunload",
        handleBeforeUnload
      );
    };
  }, [dirty]);

  /* =========================================
     SELECTED CUSTOMER
  ========================================= */

  const selectedCustomer = useMemo(
    () =>
      customers.find(
        (customer) =>
          String(customer.id) ===
          String(form.customerId)
      ) || null,
    [customers, form.customerId]
  );

  /* =========================================
     LIVE CALCULATIONS
  ========================================= */

  const totals = useMemo(() => {
    try {
      return calculateInvoice(
        form.items,
        form.taxMode
      );
    } catch {
      return null;
    }
  }, [form.items, form.taxMode]);

  /* =========================================
     PREVIEW DATA
  ========================================= */

  const previewInvoice = useMemo(
    () => ({
      id: draftId,

      invoiceNumber: "",

      status: "draft",

      paymentStatus: "unpaid",

      customerId: form.customerId,

      customerName:
        selectedCustomer
          ? getCustomerName(selectedCustomer)
          : "",

      customerSnapshot:
        selectedCustomer || {},

      businessSnapshot:
        business || {},

      issueDate: form.issueDate,

      dueDate: form.dueDate,

      currency: "INR",

      template: form.template,

      taxMode: form.taxMode,

      placeOfSupply: form.placeOfSupply,

      purchaseOrderNumber:
        form.purchaseOrderNumber,

      notes: form.notes,

      terms: form.terms,

      items: totals?.items || [],

      subtotal: totals?.subtotal ?? 0,

      discountTotal:
        totals?.discountTotal ?? 0,

      taxableAmount:
        totals?.taxableAmount ?? 0,

      taxTotal:
        totals?.taxTotal ?? 0,

      cgstTotal:
        totals?.cgstTotal ?? 0,

      sgstTotal:
        totals?.sgstTotal ?? 0,

      igstTotal:
        totals?.igstTotal ?? 0,

      total: totals?.total ?? 0,

      amountPaid: 0,

      balanceDue: totals?.total ?? 0,

      totals: totals
        ? {
            subtotal: totals.subtotal,
            discountTotal: totals.discountTotal,
            taxableAmount: totals.taxableAmount,
            taxTotal: totals.taxTotal,
            cgstTotal: totals.cgstTotal,
            sgstTotal: totals.sgstTotal,
            igstTotal: totals.igstTotal,
            total: totals.total,
          }
        : null,
    }),
    [
      draftId,
      form,
      selectedCustomer,
      business,
      totals,
    ]
  );

  /* =========================================
     FORM UPDATE HANDLERS
  ========================================= */

  function markChanged() {
    setDirty(true);
  }

  function clearFieldError(field) {
    setErrors((previous) => {
      if (!previous[field]) {
        return previous;
      }

      const next = { ...previous };

      delete next[field];

      return next;
    });
  }

  function handleFieldChange(field, value) {
    if (actionLockRef.current) {
      return;
    }

    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    clearFieldError(field);
    markChanged();
  }

  function handleIssueDateChange(value) {
    if (actionLockRef.current) {
      return;
    }

    setForm((previous) => ({
      ...previous,

      issueDate: value,

      dueDate:
        previous.paymentTerm === "custom"
          ? previous.dueDate
          : addDays(
              value,
              previous.paymentTerm
            ),
    }));

    clearFieldError("issueDate");
    clearFieldError("dueDate");

    markChanged();
  }

  function handlePaymentTermChange(value) {
    if (actionLockRef.current) {
      return;
    }

    setForm((previous) => ({
      ...previous,

      paymentTerm: value,

      dueDate:
        value === "custom"
          ? previous.dueDate
          : addDays(
              previous.issueDate,
              value
            ),
    }));

    clearFieldError("dueDate");
    markChanged();
  }

  /* =========================================
     LINE ITEM UPDATE
  ========================================= */

  function handleItemChange(
    localId,
    field,
    value
  ) {
    if (actionLockRef.current) {
      return;
    }

    setForm((previous) => ({
      ...previous,

      items: previous.items.map(
        (item) =>
          item.localId === localId
            ? {
                ...item,
                [field]: value,
              }
            : item
      ),
    }));

    const index = form.items.findIndex(
      (item) =>
        item.localId === localId
    );

    clearFieldError(
      `items.${index}.${field}`
    );

    clearFieldError("total");
    markChanged();
  }

  /* =========================================
     PRODUCT SELECTION

     Copies catalogue values into the
     editable invoice line.
========================================= */

  function handleProductSelect(
    localId,
    productId
  ) {
    if (actionLockRef.current) {
      return;
    }

    if (!productId) {
      handleItemChange(
        localId,
        "productId",
        ""
      );

      return;
    }

    const product = products.find(
      (record) =>
        String(record.id) ===
        String(productId)
    );

    if (!product) {
      return;
    }

    setForm((previous) => ({
      ...previous,

      items: previous.items.map(
        (item) =>
          item.localId === localId
            ? {
                ...item,

                productId:
                  String(product.id),

                name:
                  product.name || "",

                description:
                  product.description || "",

                hsnSac:
                  product.hsnSac || "",

                unit:
                  product.unit || "unit",

                unitPrice:
                  paiseToRupees(
                    product.unitPrice ??
                    product.price ??
                    0
                  ),

                taxRate:
                  basisPointsToPercent(
                    product.taxRateBps ?? 0
                  ),
              }
            : item
      ),
    }));

    setErrors((previous) => {
      const next = { ...previous };

      const index = form.items.findIndex(
        (item) =>
          item.localId === localId
      );

      Object.keys(next).forEach((key) => {
        if (
          key.startsWith(`items.${index}.`)
        ) {
          delete next[key];
        }
      });

      return next;
    });

    markChanged();
  }

  /* =========================================
     ADD AND REMOVE ITEMS
  ========================================= */

  function handleAddItem() {
    if (actionLockRef.current) {
      return;
    }

    setForm((previous) => {
      if (
        previous.items.length >= MAX_ITEMS
      ) {
        return previous;
      }

      return {
        ...previous,

        items: [
          ...previous.items,
          createEmptyItem(),
        ],
      };
    });

    markChanged();
  }

  function handleRemoveItem(localId) {
    if (actionLockRef.current) {
      return;
    }

    setForm((previous) => {
      if (previous.items.length <= 1) {
        return previous;
      }

      return {
        ...previous,

        items: previous.items.filter(
          (item) =>
            item.localId !== localId
        ),
      };
    });

    setErrors((previous) => {
      const next = { ...previous };

      Object.keys(next).forEach((key) => {
        if (key.startsWith("items.")) {
          delete next[key];
        }
      });

      return next;
    });

    markChanged();
  }

  /* =========================================
     VALIDATE FORM
  ========================================= */

  function runValidation(forIssue = false) {
    const validationErrors =
      validateInvoice(
        form,
        business,
        customers,
        forIssue
      );

    setErrors(validationErrors);

    if (
      Object.keys(validationErrors).length > 0
    ) {
      setMobileView("editor");

      setNotification({
        type: "error",
        title: "Please review your invoice",
        message:
          "Correct the highlighted fields before continuing.",
      });

      formRef.current?.scrollIntoView({
        behavior: "auto",
        block: "start",
      });

      return false;
    }

    return true;
  }

  /* =========================================
     CREATE OR UPDATE DRAFT
  ========================================= */

  async function persistDraft() {
    const payload =
      buildInvoicePayload(form);

    const currentId =
      draftIdRef.current;

    const response = currentId
      ? await invoiceAPI.update(
          currentId,
          payload
        )
      : await invoiceAPI.create(payload);

    const savedInvoice = extractInvoice(
      unwrapResponse(response)
    );

    if (
      String(savedInvoice.status)
        .toLowerCase() !== "draft"
    ) {
      throw new Error(
        "The server did not return a draft invoice."
      );
    }

    draftIdRef.current =
      savedInvoice.id;

    if (mountedRef.current) {
      setDraftId(savedInvoice.id);
      setDirty(false);
      setSavedAt(new Date());
    }

    return savedInvoice;
  }

  /* =========================================
     SAVE DRAFT
  ========================================= */

  async function handleSaveDraft() {
    if (actionLockRef.current) {
      return;
    }

    if (!runValidation(false)) {
      return;
    }

    actionLockRef.current = true;

    setSaving(true);
    setNotification(null);

    try {
      const savedInvoice =
        await persistDraft();

      if (!mountedRef.current) {
        return;
      }

      setNotification({
        type: "success",
        title: "Draft saved",
        message:
          "Your invoice has been saved successfully.",
      });

      /*
        Navigate new drafts to their edit URL.
        This allows safe browser refreshes.
      */

      if (!existingInvoice) {
        navigate(
          `/dashboard/invoices/${savedInvoice.id}/edit`,
          {
            replace: true,
          }
        );
      }

    } catch (saveError) {
      if (!mountedRef.current) {
        return;
      }

      setNotification({
        type: "error",
        title: "Unable to save draft",
        message: getError(saveError),
      });

    } finally {
      actionLockRef.current = false;

      if (mountedRef.current) {
        setSaving(false);
      }
    }
  }

  /* =========================================
     OPEN ISSUE CONFIRMATION
  ========================================= */

  function handleIssueRequest() {
    if (actionLockRef.current) {
      return;
    }

    if (!runValidation(true)) {
      return;
    }

    setIssueDialog(true);
  }

  /* =========================================
     ISSUE INVOICE

     Step 1: Persist latest draft.
     Step 2: Issue using server endpoint.
     Step 3: Navigate to official invoice.
========================================= */

  async function handleConfirmIssue() {
    if (actionLockRef.current) {
      return;
    }

    if (!runValidation(true)) {
      setIssueDialog(false);
      return;
    }

    actionLockRef.current = true;

    setIssuing(true);
    setNotification(null);

    try {
      const savedInvoice =
        await persistDraft();

      const response =
        await invoiceAPI.issue(
          savedInvoice.id
        );

      const issuedInvoice = extractInvoice(
        unwrapResponse(response)
      );

      if (
        String(issuedInvoice.status)
          .toLowerCase() !== "issued" ||
        !issuedInvoice.invoiceNumber
      ) {
        throw new Error(
          "The server did not confirm that the invoice was issued."
        );
      }

      if (!mountedRef.current) {
        return;
      }

      setDirty(false);
      setIssueDialog(false);

      navigate(
        `/dashboard/invoices/${issuedInvoice.id}`,
        {
          replace: true,

          state: {
            issued: true,

            invoiceNumber:
              issuedInvoice.invoiceNumber,
          },
        }
      );

    } catch (issueError) {
      if (!mountedRef.current) {
        return;
      }

      setIssueDialog(false);

      /*
        Recheck server state because a request
        can succeed even if its response fails.
      */

      if (draftIdRef.current) {
        try {
          const response =
            await invoiceAPI.getById(
              draftIdRef.current
            );

          const currentInvoice =
            extractInvoice(
              unwrapResponse(response)
            );

          if (!mountedRef.current) {
            return;
          }

          if (
            String(currentInvoice.status)
              .toLowerCase() === "issued" &&
            currentInvoice.invoiceNumber
          ) {
            setDirty(false);

            navigate(
              `/dashboard/invoices/${currentInvoice.id}`,
              {
                replace: true,

                state: {
                  issued: true,

                  invoiceNumber:
                    currentInvoice.invoiceNumber,
                },
              }
            );

            return;
          }
        } catch {
          // Preserve original issue error.
        }
      }

      if (!mountedRef.current) {
        return;
      }

      setNotification({
        type: "error",
        title: "Unable to confirm invoice issuance",

        message: [
          getError(issueError),

          draftIdRef.current
            ? "Your draft has been saved. Check its current status before retrying."
            : "Check your invoice list before creating another invoice.",
        ].join(" "),
      });

    } finally {
      actionLockRef.current = false;

      if (mountedRef.current) {
        setIssuing(false);
      }
    }
  }

  /* =========================================
     EXIT BUILDER
  ========================================= */

  function handleBack() {
    if (busy) {
      return;
    }

    if (dirty) {
      setLeaveDialog(true);
      return;
    }

    navigate("/dashboard/invoices");
  }

  function handleConfirmLeave() {
    setLeaveDialog(false);
    setDirty(false);

    navigate("/dashboard/invoices");
  }

  /* =========================================
     RENDER WORKSPACE
  ========================================= */

  return (
    <div
      ref={formRef}
      className="w-full min-w-0 pb-8"
    >
      {/* BACK NAVIGATION */}

      <button
        type="button"
        onClick={handleBack}
        disabled={busy}
        className="
          inline-flex items-center gap-2
          text-xs text-muted
          hover:text-[var(--accent-text)]
          transition-colors
          mb-5
        "
      >
        <ArrowLeft size={16} />

        Back to invoices
      </button>

      {/* PAGE HEADER */}

      <div className="
        flex flex-col
        xl:flex-row
        xl:items-end
        justify-between gap-5
        mb-6
      ">
        <div>
          <p className="eyebrow mb-3">
            Billing workspace
          </p>

          <h1 className="page-heading">
            {draftId
              ? "Edit invoice"
              : "Create invoice"}

            <span className="text-accent">
              .
            </span>
          </h1>

          <p className="page-description mt-2">
            Build, customize and issue
            professional invoices.
          </p>

          <div className="
            flex items-center gap-2
            text-[11px] text-muted mt-3
          ">
            <span
              className="w-2 h-2 rounded-full"
              style={{
                background: dirty
                  ? "var(--warning)"
                  : "var(--success)",
              }}
            />

            {dirty
              ? "Unsaved changes"
              : savedAt
                ? `Saved at ${savedAt.toLocaleTimeString(
                    "en-IN",
                    {
                      hour: "2-digit",
                      minute: "2-digit",
                    }
                  )}`
                : draftId
                  ? "Saved draft"
                  : "New invoice"}
          </div>
        </div>

        {/* HEADER ACTIONS */}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            icon={Save}
            loading={saving}
            disabled={busy}
            onClick={handleSaveDraft}
          >
            Save draft
          </Button>

          <Button
            variant="primary"
            icon={Send}
            loading={issuing}
            disabled={busy}
            onClick={handleIssueRequest}
          >
            Issue invoice
          </Button>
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

      {/* MOBILE EDITOR / PREVIEW SWITCH */}

      <div className="
        xl:hidden
        flex gap-2 mb-5
        rounded-lg
        border border-[var(--border)]
        bg-[var(--bg-secondary)]
        p-1.5
      ">
        <button
          type="button"
          aria-pressed={mobileView === "editor"}
          onClick={() =>
            setMobileView("editor")
          }
          className={[
            "flex-1 flex items-center justify-center",
            "gap-2 py-3 rounded-md text-xs",
            mobileView === "editor"
              ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
              : "text-muted",
          ].join(" ")}
        >
          <FileText size={16} />
          Invoice editor
        </button>

        <button
          type="button"
          aria-pressed={mobileView === "preview"}
          onClick={() =>
            setMobileView("preview")
          }
          className={[
            "flex-1 flex items-center justify-center",
            "gap-2 py-3 rounded-md text-xs",
            mobileView === "preview"
              ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
              : "text-muted",
          ].join(" ")}
        >
          <Eye size={16} />
          Live preview
        </button>
      </div>

      {/* SPLIT-SCREEN WORKSPACE */}

      <div className="
        grid grid-cols-1
        xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]
        items-start gap-6
      ">
        {/* LEFT: INVOICE EDITOR */}

        <div className={[
          "min-w-0 space-y-5",
          mobileView === "editor"
            ? "block"
            : "hidden xl:block",
        ].join(" ")}>

          <BusinessSummary
            business={business}
            error={errors.business}
          />

          <CustomerSection
            customers={customers}
            selectedCustomer={selectedCustomer}
            form={form}
            errors={errors}
            onChange={handleFieldChange}
            disabled={busy}
          />

          <InvoiceInformation
            form={form}
            errors={errors}
            onChange={handleFieldChange}
            onIssueDateChange={
              handleIssueDateChange
            }
            onPaymentTermChange={
              handlePaymentTermChange
            }
            disabled={busy}
          />

          <TaxSettings
            form={form}
            business={business}
            errors={errors}
            onChange={handleFieldChange}
            disabled={busy}
          />

          <InvoiceItems
            form={form}
            products={products}
            errors={errors}
            onItemChange={handleItemChange}
            onProductSelect={
              handleProductSelect
            }
            onAddItem={handleAddItem}
            onRemoveItem={handleRemoveItem}
            disabled={busy}
          />

          <InvoiceTotals
            totals={totals}
            taxMode={form.taxMode}
            error={errors.total}
          />

          <TemplateSelector
            selected={form.template}
            onChange={(value) =>
              handleFieldChange(
                "template",
                value
              )
            }
            disabled={busy}
          />

          <NotesSection
            form={form}
            errors={errors}
            onChange={handleFieldChange}
            disabled={busy}
          />

          {/* BOTTOM ACTIONS */}

          <Panel>
            <div className="
              flex flex-wrap
              items-center
              justify-between gap-4
            ">
              <div>
                <p className="text-xs text-muted">
                  Invoice total
                </p>

                <p className="
                  text-2xl font-semibold
                  tabular-nums mt-1
                ">
                  {totals
                    ? formatCurrency(
                        totals.total
                      )
                    : "—"}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  icon={Save}
                  loading={saving}
                  disabled={busy}
                  onClick={handleSaveDraft}
                >
                  Save draft
                </Button>

                <Button
                  icon={Send}
                  loading={issuing}
                  disabled={busy}
                  onClick={handleIssueRequest}
                >
                  Issue invoice
                </Button>
              </div>
            </div>
          </Panel>
        </div>

        {/* RIGHT: LIVE PREVIEW */}

        <div className={[
          "min-w-0 self-start",
          "xl:sticky xl:top-5",
          mobileView === "preview"
            ? "block"
            : "hidden xl:block",
        ].join(" ")}>
          <LivePreview
            invoice={previewInvoice}
            business={business}
            customer={selectedCustomer || {}}
            template={form.template}
          />
        </div>
      </div>

      {/* ISSUE CONFIRMATION */}

      <ConfirmDialog
        open={issueDialog}
        onClose={() => {
          if (!issuing) {
            setIssueDialog(false);
          }
        }}
        onConfirm={handleConfirmIssue}
        title="Issue this invoice?"
        description={`This will create an official invoice for ${
          selectedCustomer
            ? getCustomerName(selectedCustomer)
            : "your customer"
        } with a total of ${
          totals
            ? formatCurrency(totals.total)
            : "—"
        }. Once issued, its billing details cannot be edited or deleted.`}
        confirmLabel="Issue invoice"
        cancelLabel="Keep editing"
        loading={issuing}
        danger={false}
      />

      {/* UNSAVED CHANGES CONFIRMATION */}

      <ConfirmDialog
        open={leaveDialog}
        onClose={() =>
          setLeaveDialog(false)
        }
        onConfirm={handleConfirmLeave}
        title="Discard unsaved changes?"
        description="Your changes since the last save will be lost if you leave this page."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        danger
      />
    </div>
  );
}

/* =========================================
   MAIN PAGE ENTRY POINT
========================================= */

export default function InvoiceBuilder() {
  const { id } = useParams();

  const {
    data,
    loading,
    error,
    reload,
  } = useBuilderData(id);

  /* LOADING */

  if (loading) {
    return (
      <LoadingState
        message={
          id
            ? "Loading invoice draft..."
            : "Preparing invoice builder..."
        }
      />
    );
  }

  /* API FAILURE */

  if (error || !data) {
    return (
      <Panel>
        <EmptyState
          icon={AlertCircle}
          title="Unable to open invoice builder"
          description={
            error ||
            "Required invoice data is unavailable."
          }
          action={
            <div className="flex flex-wrap gap-3">
              <Button
                icon={RefreshCw}
                onClick={reload}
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

  /* PROTECT ISSUED INVOICES */

  if (
    data.invoice &&
    String(data.invoice.status)
      .toLowerCase() !== "draft"
  ) {
    return (
      <Panel>
        <EmptyState
          icon={FileText}
          title="This invoice cannot be edited"
          description="Issued invoices are permanent billing records. You can view or duplicate the invoice instead."
          action={
            <Link
              to={`/dashboard/invoices/${data.invoice.id}`}
              className="btn btn-primary"
            >
              <Eye size={17} />
              View invoice
            </Link>
          }
        />
      </Panel>
    );
  }

  /* INVOICE BUILDER */

  return (
    <InvoiceBuilderWorkspace
      key={id || "new-invoice"}
      business={data.business}
      customers={data.customers}
      products={data.products}
      existingInvoice={data.invoice}
    />
  );
}
