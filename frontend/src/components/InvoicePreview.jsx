
import {
  FileText,
  BriefcaseBusiness,
  LayoutTemplate,
  Palette,
  Check,
} from "lucide-react";

import {
  formatCurrency,
  formatDate,
} from "./UI.jsx";

/* =========================================
   BILLBUDDY — INVOICE TEMPLATES
========================================= */

export const INVOICE_TEMPLATES = [
  {
    id: "classic",
    name: "Classic",
    description: "Traditional and print-friendly",
    icon: FileText,
    accent: "#24211e",
    background: "#ffffff",
    header: "#f0ede8",
    headerText: "#24211e",
  },
  {
    id: "executive",
    name: "Executive",
    description: "Formal and professional",
    icon: BriefcaseBusiness,
    accent: "#24211e",
    background: "#ffffff",
    header: "#24211e",
    headerText: "#f3ebdd",
  },
  {
    id: "modern",
    name: "Modern",
    description: "Clean and contemporary",
    icon: LayoutTemplate,
    accent: "#c76d3a",
    background: "#ffffff",
    header: "#c76d3a",
    headerText: "#24211e",
  },
  {
    id: "creative",
    name: "Creative",
    description: "Warm editorial styling",
    icon: Palette,
    accent: "#9a6546",
    background: "#ffffff",
    header: "#f3ebdd",
    headerText: "#24211e",
  },
];

/* =========================================
   TEMPLATE LOOKUP
========================================= */

function getTemplate(templateId) {
  return (
    INVOICE_TEMPLATES.find(
      (template) => template.id === templateId
    ) || INVOICE_TEMPLATES[0]
  );
}

/* =========================================
   SAFE NUMBER HANDLING
========================================= */

function safeNumber(value) {
  const number = Number(value);

  return Number.isFinite(number)
    ? Math.max(0, number)
    : 0;
}

/* =========================================
   PREVIEW CALCULATIONS

   Monetary values: integer paise
   Tax and discount rates: basis points

   1800 basis points = 18%
   1000 basis points = 10%
========================================= */

export function calculateInvoicePreview(
  invoice = {}
) {
  const sourceItems = Array.isArray(invoice.items)
    ? invoice.items
    : [];

  const items = sourceItems.map((item) => {
    const quantity = safeNumber(item.quantity);

    const unitPrice = Math.round(
      safeNumber(item.unitPrice)
    );

    const lineTotal = Math.round(
      quantity * unitPrice
    );

    return {
      ...item,
      quantity,
      unitPrice,
      lineTotal,
    };
  });

  const subtotal = items.reduce(
    (total, item) => total + item.lineTotal,
    0
  );

  const discountType =
    invoice.discountType || "none";

  const discountValue = Math.round(
    safeNumber(invoice.discountValue)
  );

  let discountAmount = 0;

  if (discountType === "percentage") {
    discountAmount = Math.round(
      (subtotal *
        Math.min(discountValue, 10000)) /
        10000
    );
  }

  if (discountType === "fixed") {
    discountAmount = discountValue;
  }

  discountAmount = Math.min(
    discountAmount,
    subtotal
  );

  const taxableAmount =
    subtotal - discountAmount;

  const taxRate = Math.min(
    Math.round(safeNumber(invoice.taxRate)),
    10000
  );

  const taxAmount = Math.round(
    (taxableAmount * taxRate) / 10000
  );

  const total = taxableAmount + taxAmount;

  const amountPaid = Math.round(
    safeNumber(invoice.amountPaid)
  );

  const balanceDue = Math.max(
    0,
    total - amountPaid
  );

  return {
    items,
    subtotal,
    discountAmount,
    taxableAmount,
    taxRate,
    taxAmount,
    total,
    amountPaid,
    balanceDue,
  };
}

/* =========================================
   TEMPLATE THUMBNAIL
========================================= */

function TemplateThumbnail({ template }) {
  return (
    <div
      className="
        w-full aspect-[4/5]
        overflow-hidden rounded-sm
        border border-[#d7bfa6]
        bg-white p-2
      "
      aria-hidden="true"
    >
      <div
        className="p-2 mb-2 rounded-sm"
        style={{
          background: template.header,
          color: template.headerText,
        }}
      >
        <div className="text-[5px] uppercase tracking-wider">
          Business Name
        </div>

        <div className="font-editorial text-base leading-tight">
          Invoice
        </div>
      </div>

      <div className="space-y-1 mb-3">
        <div className="h-1 w-1/3 bg-[#b5a18d] rounded" />
        <div className="h-1 w-1/2 bg-[#e8ddcd] rounded" />
        <div className="h-1 w-2/5 bg-[#e8ddcd] rounded" />
      </div>

      <div
        className="h-3 rounded-sm mb-2"
        style={{
          background: template.accent,
        }}
      />

      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="
            flex items-center justify-between
            gap-2 py-1.5
            border-b border-[#e8ddcd]
          "
        >
          <div className="h-1 w-1/2 rounded bg-[#d7bfa6]" />
          <div className="h-1 w-1/5 rounded bg-[#b5a18d]" />
        </div>
      ))}

      <div className="flex justify-end mt-3">
        <div
          className="h-5 w-1/2 rounded-sm"
          style={{
            background: template.header,
          }}
        />
      </div>
    </div>
  );
}

/* =========================================
   TEMPLATE SELECTOR
========================================= */

export function TemplateSelector({
  value = "classic",
  onChange,
  disabled = false,
}) {
  return (
    <div>
      <div className="mb-4">
        <h3 className="font-editorial text-xl">
          Invoice template
        </h3>

        <p className="text-muted text-xs mt-1">
          Choose how your invoice will appear.
        </p>
      </div>

      <div
        className="
          grid grid-cols-2
          sm:grid-cols-4 gap-3
        "
        role="group"
        aria-label="Invoice template"
      >
        {INVOICE_TEMPLATES.map((template) => {
          const selected =
            value === template.id;

          return (
            <button
              key={template.id}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              aria-label={template.name}
              onClick={() =>
                onChange?.(template.id)
              }
              className={[
                "template-option",
                "relative rounded-lg p-2",
                "border text-left",
                "transition-all duration-200",
                selected
                  ? "selected border-[var(--terracotta)] bg-[var(--accent-soft)]"
                  : "border-[var(--border)] hover:border-[var(--border-light)]",
              ].join(" ")}
            >
              <TemplateThumbnail
                template={template}
              />

              {selected && (
                <span
                  className="
                    absolute top-1 right-1
                    flex items-center justify-center
                    w-5 h-5 rounded-full
                    bg-[var(--terracotta)]
                    text-[var(--charcoal)]
                  "
                >
                  <Check size={12} />
                </span>
              )}

              <p className="text-xs font-medium mt-2">
                {template.name}
              </p>

              {template.id === "classic" && (
                <p className="text-[10px] text-muted">
                  Default
                </p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* =========================================
   ADDRESS BLOCK
========================================= */

function AddressBlock({
  data = {},
  label,
  fallbackName,
}) {
  const name =
    data.businessName ||
    data.name ||
    fallbackName;

  const cityLine = [
    data.city,
    data.state,
    data.postalCode,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="min-w-0">
      {label && (
        <p
          className="
            text-[10px] uppercase
            tracking-[0.14em]
            text-[#82786f] mb-2
          "
        >
          {label}
        </p>
      )}

      <p className="font-semibold text-sm break-words">
        {name}
      </p>

      <div
        className="
          text-[11px] leading-relaxed
          text-[#6f665e]
          mt-1 break-words
        "
      >
        {data.address && (
          <p className="whitespace-pre-line">
            {data.address}
          </p>
        )}

        {cityLine && <p>{cityLine}</p>}

        {data.country && (
          <p>{data.country}</p>
        )}

        {data.email && (
          <p>{data.email}</p>
        )}

        {data.phone && (
          <p>{data.phone}</p>
        )}

        {data.gstin && (
          <p className="mt-1">
            GSTIN: {data.gstin}
          </p>
        )}
      </div>
    </div>
  );
}

/* =========================================
   INVOICE HEADER
========================================= */

function InvoiceHeader({
  invoice,
  business,
  template,
}) {
  const isExecutive =
    template.id === "executive";

  const isCreative =
    template.id === "creative";

  const hasBackground =
    isExecutive || isCreative;

  return (
    <header
      className="
        flex flex-wrap items-start
        justify-between gap-5 p-6
      "
      style={{
        background: hasBackground
          ? template.header
          : "transparent",

        color: hasBackground
          ? template.headerText
          : "#24211e",

        borderBottom:
          template.id === "modern"
            ? `3px solid ${template.accent}`
            : "1px solid #e8ddcd",
      }}
    >
      {/* BUSINESS IDENTITY */}

      <div className="min-w-0 flex-1">
        {business.logoUrl && (
          <img
            src={business.logoUrl}
            alt="Business logo"
            className="
              max-w-[110px] max-h-14
              object-contain object-left
              mb-3
            "
          />
        )}

        <p className="text-sm font-semibold break-words">
          {business.businessName ||
            business.name ||
            "Your Business"}
        </p>

        {business.tagline && (
          <p className="text-[10px] opacity-70 mt-1">
            {business.tagline}
          </p>
        )}
      </div>

      {/* INVOICE TITLE */}

      <div className="text-right">
        <h1
          className="
            font-editorial
            text-4xl leading-none
          "
          style={{
            color: isExecutive
              ? "#f3ebdd"
              : template.accent,
          }}
        >
          Invoice
        </h1>

        <p className="text-xs mt-2 opacity-75">
          {invoice.invoiceNumber ||
            "DRAFT"}
        </p>
      </div>
    </header>
  );
}

/* =========================================
   INVOICE METADATA
========================================= */

function InvoiceMetadata({ invoice }) {
  return (
    <div
      className="
        grid grid-cols-2 gap-4
        py-4 my-5
        border-y border-[#e8ddcd]
      "
    >
      <div>
        <p className="text-[10px] uppercase tracking-wider text-[#82786f]">
          Issue date
        </p>

        <p className="text-xs font-medium mt-1">
          {formatDate(invoice.issueDate)}
        </p>
      </div>

      <div className="text-right">
        <p className="text-[10px] uppercase tracking-wider text-[#82786f]">
          Due date
        </p>

        <p className="text-xs font-medium mt-1">
          {formatDate(invoice.dueDate)}
        </p>
      </div>

      {invoice.reference && (
        <div className="col-span-2">
          <p className="text-[10px] uppercase tracking-wider text-[#82786f]">
            Reference
          </p>

          <p className="text-xs mt-1 break-words">
            {invoice.reference}
          </p>
        </div>
      )}
    </div>
  );
}

/* =========================================
   INVOICE ITEMS TABLE
========================================= */

function InvoiceItems({
  items,
  template,
  currency,
}) {
  return (
    <table
      className="
        w-full border-collapse
        text-[11px] table-fixed
      "
    >
      <thead>
        <tr
          style={{
            background: template.header,
            color: template.headerText,
          }}
        >
          <th
            scope="col"
            className="w-[43%] p-2 text-left font-medium"
          >
            Description
          </th>

          <th
            scope="col"
            className="w-[13%] p-2 text-center font-medium"
          >
            Qty
          </th>

          <th
            scope="col"
            className="w-[22%] p-2 text-right font-medium"
          >
            Rate
          </th>

          <th
            scope="col"
            className="w-[22%] p-2 text-right font-medium"
          >
            Amount
          </th>
        </tr>
      </thead>

      <tbody>
        {items.length === 0 ? (
          <tr>
            <td
              colSpan={4}
              className="
                py-8 text-center
                text-[#82786f]
                border-b border-[#e8ddcd]
              "
            >
              No items added yet.
            </td>
          </tr>
        ) : (
          items.map((item, index) => (
            <tr
              key={item.id ?? index}
              className="border-b border-[#e8ddcd] align-top"
            >
              <td className="p-2.5 break-words">
                <p className="font-medium">
                  {item.name ||
                    "Item description"}
                </p>

                {item.description && (
                  <p
                    className="
                      text-[10px]
                      text-[#82786f]
                      mt-1 whitespace-pre-line
                    "
                  >
                    {item.description}
                  </p>
                )}

                {item.hsnCode && (
                  <p className="text-[9px] text-[#82786f] mt-1">
                    HSN/SAC: {item.hsnCode}
                  </p>
                )}
              </td>

              <td className="p-2.5 text-center break-words">
                {item.quantity}
              </td>

              <td className="p-2.5 text-right tabular-nums break-words">
                {formatCurrency(
                  item.unitPrice,
                  currency
                )}
              </td>

              <td className="p-2.5 text-right font-medium tabular-nums break-words">
                {formatCurrency(
                  item.lineTotal,
                  currency
                )}
              </td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}

/* =========================================
   TOTAL ROW
========================================= */

function TotalRow({
  label,
  value,
  currency,
  negative = false,
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <span className="text-[#82786f]">
        {label}
      </span>

      <span className="font-medium tabular-nums text-right">
        {negative && value > 0 ? "−" : ""}

        {formatCurrency(value, currency)}
      </span>
    </div>
  );
}

/* =========================================
   INVOICE TOTALS
========================================= */

function InvoiceTotals({
  totals,
  template,
  currency,
}) {
  return (
    <div className="flex justify-end mt-6">
      <div className="w-full max-w-[270px] text-xs">
        <TotalRow
          label="Subtotal"
          value={totals.subtotal}
          currency={currency}
        />

        {totals.discountAmount > 0 && (
          <TotalRow
            label="Discount"
            value={totals.discountAmount}
            currency={currency}
            negative
          />
        )}

        {totals.taxRate > 0 && (
          <TotalRow
            label={`Tax (${totals.taxRate / 100}%)`}
            value={totals.taxAmount}
            currency={currency}
          />
        )}

        {/* GRAND TOTAL */}

        <div
          className="
            flex items-center
            justify-between gap-3
            p-3 mt-3
          "
          style={{
            background: template.header,
            color: template.headerText,
          }}
        >
          <span className="font-medium">
            Total amount
          </span>

          <span className="text-lg font-semibold tabular-nums">
            {formatCurrency(
              totals.total,
              currency
            )}
          </span>
        </div>

        {/* PAYMENT INFORMATION */}

        {totals.amountPaid > 0 && (
          <div className="mt-3">
            <TotalRow
              label="Amount paid"
              value={totals.amountPaid}
              currency={currency}
              negative
            />

            <div
              className="
                flex justify-between gap-3
                border-t border-[#e8ddcd]
                pt-3 mt-2 font-semibold
              "
            >
              <span>Balance due</span>

              <span
                style={{
                  color: template.accent,
                }}
              >
                {formatCurrency(
                  totals.balanceDue,
                  currency
                )}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* =========================================
   PAYMENT DETAILS
========================================= */

function PaymentDetails({ business }) {
  const details = [
    ["Account holder", business.accountHolder],
    ["Bank name", business.bankName],
    ["Account number", business.accountNumber],
    ["IFSC", business.ifscCode],
    ["UPI ID", business.upiId],
  ].filter(([, value]) => Boolean(value));

  if (details.length === 0) {
    return null;
  }

  return (
    <section className="mt-7">
      <h3 className="text-xs font-semibold mb-2">
        Payment details
      </h3>

      <div
        className="
          grid grid-cols-1
          sm:grid-cols-2 gap-x-5 gap-y-2
          bg-[#f7f4ef] p-3
          text-[10px]
        "
      >
        {details.map(([label, value]) => (
          <div key={label}>
            <p className="text-[#82786f]">
              {label}
            </p>

            <p className="font-medium mt-0.5 break-words">
              {value}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* =========================================
   NOTES AND TERMS
========================================= */

function InvoiceNotes({ invoice }) {
  if (!invoice.notes && !invoice.terms) {
    return null;
  }

  return (
    <section className="mt-6 space-y-4">
      {invoice.notes && (
        <div>
          <h3 className="text-xs font-semibold mb-1">
            Notes
          </h3>

          <p className="text-[11px] text-[#6f665e] whitespace-pre-line break-words">
            {invoice.notes}
          </p>
        </div>
      )}

      {invoice.terms && (
        <div>
          <h3 className="text-xs font-semibold mb-1">
            Terms and conditions
          </h3>

          <p className="text-[11px] text-[#6f665e] whitespace-pre-line break-words">
            {invoice.terms}
          </p>
        </div>
      )}
    </section>
  );
}

/* =========================================
   MAIN INVOICE PREVIEW
========================================= */

export default function InvoicePreview({
  invoice = {},
  business = {},
  customer = {},
  template: selectedTemplate,
  showLabel = true,
  className = "",
}) {
  const template = getTemplate(
    selectedTemplate ||
      invoice.template ||
      "classic"
  );

  const currency =
    invoice.currency || "INR";

  // Issued invoices must use saved snapshots
  // instead of current customer/business data.

  const isDraft =
    !invoice.status ||
    invoice.status === "draft";

  const businessDetails = isDraft
    ? business
    : invoice.businessSnapshot || {};

  const customerDetails = isDraft
    ? customer
    : invoice.customerSnapshot || {};

  // Live calculation for draft invoices.

  const calculatedTotals =
    calculateInvoicePreview(invoice);

  // Use authoritative stored totals when
  // rendering issued invoices.

  const totals = isDraft
    ? calculatedTotals
    : {
        ...calculatedTotals,

        items: calculatedTotals.items.map(
          (item, index) => ({
            ...item,
            lineTotal:
              invoice.items?.[index]?.lineTotal ??
              item.lineTotal,
          })
        ),

        subtotal:
          invoice.subtotal ??
          calculatedTotals.subtotal,

        discountAmount:
          invoice.discountAmount ??
          calculatedTotals.discountAmount,

        taxAmount:
          invoice.taxAmount ??
          calculatedTotals.taxAmount,

        total:
          invoice.total ??
          calculatedTotals.total,

        amountPaid:
          invoice.amountPaid ??
          calculatedTotals.amountPaid,

        balanceDue:
          invoice.balanceDue ??
          Math.max(
            0,
            (invoice.total ??
              calculatedTotals.total) -
              (invoice.amountPaid ??
                calculatedTotals.amountPaid)
          ),
      };

  return (
    <div className={className}>
      {/* PREVIEW LABEL */}

      {showLabel && (
        <div
          className="
            flex items-center justify-between
            flex-wrap gap-2 mb-4
            print:hidden
          "
        >
          <div>
            <p className="eyebrow">
              Live preview
            </p>

            <p className="text-xs text-muted mt-1">
              {template.name} template
            </p>
          </div>

          {isDraft && (
            <span className="status-badge status-draft">
              Draft
            </span>
          )}
        </div>
      )}

      {/* INVOICE PAPER */}

      <article
        className={[
          "invoice-paper",
          `invoice-template-${template.id}`,
          "overflow-hidden",
        ].join(" ")}
        style={{
          background: template.background,
          color: "#24211e",

          "--invoice-accent":
            template.accent,

          "--invoice-header":
            template.header,

          borderLeft:
            template.id === "modern"
              ? `5px solid ${template.accent}`
              : undefined,
        }}
      >
        <InvoiceHeader
          invoice={invoice}
          business={businessDetails}
          template={template}
        />

        <div className="p-6">
          {/* BUSINESS AND CUSTOMER */}

          <div className="grid grid-cols-2 gap-5">
            <AddressBlock
              label="From"
              data={businessDetails}
              fallbackName="Your Business"
            />

            <AddressBlock
              label="Bill to"
              data={customerDetails}
              fallbackName="Customer Name"
            />
          </div>

          {/* DATES AND REFERENCE */}

          <InvoiceMetadata
            invoice={invoice}
          />

          {/* ITEMS */}

          <InvoiceItems
            items={totals.items}
            template={template}
            currency={currency}
          />

          {/* TOTALS */}

          <InvoiceTotals
            totals={totals}
            template={template}
            currency={currency}
          />

          {/* BANK AND UPI DETAILS */}

          <PaymentDetails
            business={businessDetails}
          />

          {/* NOTES AND TERMS */}

          <InvoiceNotes
            invoice={invoice}
          />

          {/* INVOICE FOOTER */}

          <footer
            className="
              mt-9 pt-4
              border-t border-[#e8ddcd]
              text-center
            "
          >
            <div
              className="w-8 h-[2px] mx-auto mb-3"
              style={{
                background: template.accent,
              }}
            />

            <p className="font-editorial text-lg">
              Thank you for your business.
            </p>
          </footer>
        </div>
      </article>
    </div>
  );
}
