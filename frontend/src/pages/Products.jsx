
import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";

import {
  Package,
  BriefcaseBusiness,
  Plus,
  Pencil,
  Trash2,
  Search,
  LayoutGrid,
  List,
  RefreshCw,
  IndianRupee,
  ReceiptText,
  Tag,
  Eye,
  CheckCircle2,
  Boxes,
  Info,
} from "lucide-react";

import {
  motion,
  useReducedMotion,
} from "motion/react";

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
  ViewToggle,
  DataTable,
  Pagination,
  EmptyState,
  LoadingState,
  Alert,
  Modal,
  ConfirmDialog,
  formatCurrency,
  formatDate,
} from "../components/UI.jsx";

import {
  productAPI,
  getErrorMessage,
} from "../api.js";

/* =========================================
   BILLBUDDY — PRODUCTS & SERVICES

   Design: Dark Editorial
   Currency: INR
   Monetary values: Integer paise
   Tax rates: Basis points
========================================= */

const PAGE_SIZE = 12;

const EMPTY_PRODUCT = {
  name: "",
  type: "service",
  description: "",
  category: "",
  unit: "service",
  unitPrice: "",
  hsnSac: "",
  taxRateBps: "0",
};

const PRODUCT_TYPES = [
  {
    value: "product",
    label: "Product",
  },
  {
    value: "service",
    label: "Service",
  },
];

const UNIT_OPTIONS = [
  { value: "piece", label: "Piece" },
  { value: "unit", label: "Unit" },
  { value: "service", label: "Service" },
  { value: "hour", label: "Hour" },
  { value: "day", label: "Day" },
  { value: "month", label: "Month" },
  { value: "project", label: "Project" },
  { value: "session", label: "Session" },
  { value: "kg", label: "Kilogram" },
  { value: "gram", label: "Gram" },
  { value: "litre", label: "Litre" },
  { value: "metre", label: "Metre" },
  { value: "box", label: "Box" },
  { value: "pack", label: "Pack" },
  { value: "set", label: "Set" },
  { value: "other", label: "Other" },
];

const GST_OPTIONS = [
  { value: "0", label: "0%" },
  { value: "25", label: "0.25%" },
  { value: "150", label: "1.5%" },
  { value: "300", label: "3%" },
  { value: "500", label: "5%" },
  { value: "1200", label: "12%" },
  { value: "1800", label: "18%" },
  { value: "2800", label: "28%" },
  { value: "4000", label: "40%" },
];

const SORT_OPTIONS = [
  {
    value: "newest",
    label: "Newest first",
  },
  {
    value: "oldest",
    label: "Oldest first",
  },
  {
    value: "name_asc",
    label: "Name: A–Z",
  },
  {
    value: "name_desc",
    label: "Name: Z–A",
  },
  {
    value: "price_asc",
    label: "Price: Low to high",
  },
  {
    value: "price_desc",
    label: "Price: High to low",
  },
];

const VIEW_OPTIONS = [
  {
    value: "grid",
    label: "Card view",
    icon: LayoutGrid,
  },
  {
    value: "table",
    label: "Table view",
    icon: List,
  },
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

function extractProducts(payload) {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (Array.isArray(payload?.products)) {
    return payload.products;
  }

  if (Array.isArray(payload?.items)) {
    return payload.items;
  }

  throw new Error(
    "The server returned invalid catalogue data."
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

function getTaxRate(product) {
  const rate = Number(
    product?.taxRateBps ?? 0
  );

  return (
    Number.isSafeInteger(rate) &&
    rate >= 0 &&
    rate <= 10000
  )
    ? rate
    : 0;
}

function formatTaxRate(rate) {
  return `${Number(rate || 0) / 100}%`;
}

function getUnitLabel(unit) {
  return (
    UNIT_OPTIONS.find(
      (option) => option.value === unit
    )?.label ||
    unit ||
    "Unit"
  );
}

function getProductType(product) {
  return product?.type === "product"
    ? "product"
    : "service";
}

function getSavedView() {
  try {
    return localStorage.getItem(
      "billbuddy_product_view"
    ) === "table"
      ? "table"
      : "grid";
  } catch {
    return "grid";
  }
}

function calculatePricePreview(
  unitPrice,
  taxRateBps
) {
  const price = getMoney(unitPrice);

  const rate = Number(taxRateBps);

  const validRate =
    Number.isSafeInteger(rate) &&
    rate >= 0 &&
    rate <= 10000
      ? rate
      : 0;

  const taxAmount = Math.round(
    (price * validRate) / 10000
  );

  return {
    price,
    taxAmount,
    total: price + taxAmount,
  };
}

/* =========================================
   FORM HELPERS
========================================= */

function createFormValues(product) {
  if (!product) {
    return { ...EMPTY_PRODUCT };
  }

  return {
    name: String(product.name ?? ""),

    type: getProductType(product),

    description: String(
      product.description ?? ""
    ),

    category: String(
      product.category ?? ""
    ),

    unit: String(
      product.unit ??
        (
          product.type === "product"
            ? "piece"
            : "service"
        )
    ),

    unitPrice: paiseToRupees(
      product.unitPrice
    ),

    hsnSac: String(
      product.hsnSac ??
        product.hsnCode ??
        ""
    ),

    taxRateBps: String(
      getTaxRate(product)
    ),
  };
}

function validateProduct(form) {
  const errors = {};

  if (!form.name.trim()) {
    errors.name =
      "Product or service name is required.";
  } else if (
    form.name.trim().length > 150
  ) {
    errors.name =
      "Name cannot exceed 150 characters.";
  }

  if (
    !PRODUCT_TYPES.some(
      (item) => item.value === form.type
    )
  ) {
    errors.type =
      "Select a valid item type.";
  }

  if (form.description.length > 1000) {
    errors.description =
      "Description cannot exceed 1,000 characters.";
  }

  if (form.category.length > 100) {
    errors.category =
      "Category cannot exceed 100 characters.";
  }

  if (
    !UNIT_OPTIONS.some(
      (item) => item.value === form.unit
    )
  ) {
    errors.unit =
      "Select a valid billing unit.";
  }

  const price = rupeesToPaise(
    form.unitPrice
  );

  if (price === null || price < 0) {
    errors.unitPrice =
      "Enter a valid non-negative price with up to two decimal places.";
  } else if (price > 100000000000) {
    errors.unitPrice =
      "The price exceeds the supported limit.";
  }

  const hsnSac = form.hsnSac.trim();

  if (
    hsnSac &&
    !/^(?:\d{4}|\d{6}|\d{8})$/.test(
      hsnSac
    )
  ) {
    errors.hsnSac =
      "Enter a 4, 6 or 8-digit HSN/SAC code.";
  }

  const taxRate = Number(
    form.taxRateBps
  );

  if (
    form.taxRateBps === "" ||
    !Number.isSafeInteger(taxRate) ||
    taxRate < 0 ||
    taxRate > 10000
  ) {
    errors.taxRateBps =
      "Select a valid tax rate.";
  }

  return errors;
}

function prepareProductPayload(form) {
  return {
    name: form.name.trim(),

    type: form.type,

    description:
      form.description.trim(),

    category:
      form.category.trim(),

    unit: form.unit,

    unitPrice:
      rupeesToPaise(form.unitPrice),

    hsnSac:
      form.hsnSac.trim(),

    taxRateBps:
      Number(form.taxRateBps),
  };
}

/* =========================================
   PRODUCTS DATA HOOK
========================================= */

function useProducts() {
  const [products, setProducts] =
    useState([]);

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
      }

      setError("");

      try {
        const response =
          await productAPI.getAll();

        const records = extractProducts(
          unwrapResponse(response)
        );

        if (
          requestId !== requestRef.current
        ) {
          return false;
        }

        setProducts(records);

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
    products,
    loading,
    refreshing,
    error,
    reload: load,
  };
}

/* =========================================
   PRODUCT ICON
========================================= */

function ProductIcon({
  product,
  size = "md",
}) {
  const isService =
    getProductType(product) === "service";

  const Icon = isService
    ? BriefcaseBusiness
    : Package;

  const sizes = {
    sm: {
      className: "w-9 h-9",
      icon: 17,
    },
    md: {
      className: "w-12 h-12",
      icon: 22,
    },
    lg: {
      className: "w-16 h-16",
      icon: 30,
    },
  };

  const selectedSize =
    sizes[size] || sizes.md;

  return (
    <div
      className={[
        "rounded-xl shrink-0",
        "flex items-center justify-center",
        selectedSize.className,
        isService
          ? "bg-[rgba(146,177,204,0.12)] text-[var(--info)]"
          : "bg-[var(--accent-soft)] text-[var(--accent-text)]",
      ].join(" ")}
    >
      <Icon
        size={selectedSize.icon}
        strokeWidth={1.7}
      />
    </div>
  );
}

/* =========================================
   PRODUCT TYPE LABEL
========================================= */

function ProductTypeBadge({ type }) {
  const isService = type === "service";

  const Icon = isService
    ? BriefcaseBusiness
    : Package;

  return (
    <span
      className={[
        "inline-flex items-center gap-1.5",
        "rounded-full px-2.5 py-1",
        "text-[10px] font-medium",
        isService
          ? "bg-[rgba(146,177,204,0.12)] text-[var(--info)]"
          : "bg-[var(--accent-soft)] text-[var(--accent-text)]",
      ].join(" ")}
    >
      <Icon size={12} />

      {isService ? "Service" : "Product"}
    </span>
  );
}

/* =========================================
   CATALOGUE STATISTICS
========================================= */

function ProductStatistics({ products }) {
  const productCount = products.filter(
    (product) =>
      getProductType(product) === "product"
  ).length;

  const serviceCount =
    products.length - productCount;

  const categories = new Set(
    products
      .map((product) =>
        String(product.category || "")
          .trim()
          .toLowerCase()
      )
      .filter(Boolean)
  ).size;

  return (
    <div className="
      grid grid-cols-1
      sm:grid-cols-2
      xl:grid-cols-4
      gap-4 mb-6
    ">
      <StatCard
        label="Catalogue items"
        value={products.length}
        icon={Boxes}
        description="Reusable billing items"
      />

      <StatCard
        label="Products"
        value={productCount}
        icon={Package}
        description="Product catalogue"
      />

      <StatCard
        label="Services"
        value={serviceCount}
        icon={BriefcaseBusiness}
        description="Professional services"
      />

      <StatCard
        label="Categories"
        value={categories}
        icon={Tag}
        description="Organized catalogue groups"
      />
    </div>
  );
}

/* =========================================
   PRODUCT GRID CARD
========================================= */

function ProductCard({
  product,
  onView,
  onEdit,
  onDelete,
  disabled,
}) {
  const reduceMotion =
    useReducedMotion();

  const taxRate = getTaxRate(product);

  return (
    <motion.article
      layout={!reduceMotion}
      initial={
        reduceMotion
          ? false
          : { opacity: 0, y: 8 }
      }
      animate={{
        opacity: 1,
        y: 0,
      }}
      transition={{
        duration: reduceMotion ? 0 : 0.2,
      }}
      className="
        management-card panel-hover
        flex flex-col min-w-0
      "
    >
      <div className="
        flex items-start
        justify-between gap-3
      ">
        <div className="
          flex items-center gap-3
          min-w-0
        ">
          <ProductIcon product={product} />

          <div className="min-w-0">
            <h3 className="
              text-sm font-semibold
              break-words
            ">
              {product.name}
            </h3>

            <p className="
              text-xs text-muted
              mt-1 break-words
            ">
              {
                product.category ||
                "Uncategorized"
              }
            </p>
          </div>
        </div>

        <IconButton
          icon={Eye}
          label="View item"
          disabled={disabled}
          onClick={() => onView(product)}
        />
      </div>

      <div className="
        flex flex-wrap gap-2 mt-4
      ">
        <ProductTypeBadge
          type={getProductType(product)}
        />

        <span className="
          rounded-full px-2.5 py-1
          text-[10px] font-medium
          border border-[var(--border)]
          text-secondary
        ">
          GST {formatTaxRate(taxRate)}
        </span>
      </div>

      <div className="mt-5 flex-1">
        <p className="
          text-xs text-muted
        ">
          Unit price
        </p>

        <div className="
          flex flex-wrap items-baseline
          gap-2 mt-2
        ">
          <span className="
            text-2xl font-semibold
            tabular-nums
            text-[var(--cream)]
          ">
            {formatCurrency(
              getMoney(product.unitPrice)
            )}
          </span>

          <span className="
            text-xs text-muted
          ">
            / {
              getUnitLabel(product.unit)
                .toLowerCase()
            }
          </span>
        </div>

        <p className="
          text-[10px] text-muted mt-1
        ">
          Excluding tax
        </p>

        {product.description && (
          <p className="
            text-xs text-secondary
            leading-relaxed mt-4
            line-clamp-3 break-words
          ">
            {product.description}
          </p>
        )}

        {(product.hsnSac ||
          product.hsnCode) && (
          <div className="
            flex items-center gap-2
            text-xs text-muted mt-4
          ">
            <ReceiptText size={14} />

            HSN/SAC: {
              product.hsnSac ||
              product.hsnCode
            }
          </div>
        )}
      </div>

      <div className="
        border-t border-[var(--border)]
        mt-5 pt-4
        flex items-center
        justify-between gap-2
      ">
        <span className="
          text-[10px] text-muted
        ">
          Added {
            formatDate(product.createdAt)
          }
        </span>

        <div className="
          flex items-center gap-1
        ">
          <IconButton
            icon={Pencil}
            label="Edit item"
            disabled={disabled}
            onClick={() => onEdit(product)}
          />

          <IconButton
            icon={Trash2}
            label="Delete item"
            disabled={disabled}
            className="
              hover:text-[var(--danger)]
            "
            onClick={() => onDelete(product)}
          />
        </div>
      </div>
    </motion.article>
  );
}

/* =========================================
   PRODUCT TABLE
========================================= */

function ProductTable({
  products,
  onView,
  onEdit,
  onDelete,
  disabled,
}) {
  const columns = [
    {
      key: "name",
      label: "Item name",

      render: (product) => (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onView(product)}
          className="
            flex items-center gap-3
            text-left min-w-[180px]
          "
        >
          <ProductIcon
            product={product}
            size="sm"
          />

          <div className="min-w-0">
            <p className="
              text-sm font-medium
              hover:text-[var(--accent-text)]
            ">
              {product.name}
            </p>

            <p className="
              text-xs text-muted mt-1
            ">
              {
                product.category ||
                "Uncategorized"
              }
            </p>
          </div>
        </button>
      ),
    },

    {
      key: "type",
      label: "Type",

      render: (product) => (
        <ProductTypeBadge
          type={getProductType(product)}
        />
      ),
    },

    {
      key: "unitPrice",
      label: "Unit price",
      align: "right",

      render: (product) => (
        <div>
          <p className="
            font-medium tabular-nums
            whitespace-nowrap
          ">
            {formatCurrency(
              getMoney(product.unitPrice)
            )}
          </p>

          <p className="
            text-[10px] text-muted mt-1
          ">
            Per {
              getUnitLabel(product.unit)
                .toLowerCase()
            }
          </p>
        </div>
      ),
    },

    {
      key: "taxRateBps",
      label: "GST",
      align: "right",

      render: (product) =>
        formatTaxRate(
          getTaxRate(product)
        ),
    },

    {
      key: "hsnSac",
      label: "HSN/SAC",

      render: (product) => (
        <span className="
          text-xs font-mono
          text-secondary
        ">
          {
            product.hsnSac ||
            product.hsnCode ||
            "—"
          }
        </span>
      ),
    },

    {
      key: "actions",
      label: "Actions",
      align: "right",

      render: (product) => (
        <div className="
          flex justify-end
          items-center gap-1
        ">
          <IconButton
            icon={Eye}
            label="View item"
            disabled={disabled}
            onClick={() => onView(product)}
          />

          <IconButton
            icon={Pencil}
            label="Edit item"
            disabled={disabled}
            onClick={() => onEdit(product)}
          />

          <IconButton
            icon={Trash2}
            label="Delete item"
            disabled={disabled}
            className="
              hover:text-[var(--danger)]
            "
            onClick={() => onDelete(product)}
          />
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={products}
      rowKey="id"
      emptyMessage="No catalogue items found."
    />
  );
}

/* =========================================
   FORM SECTION HEADING
========================================= */

function SectionHeading({
  icon: Icon,
  title,
  description,
}) {
  return (
    <div className="
      flex items-start gap-3 mb-4
    ">
      <div className="
        w-9 h-9 rounded-lg
        flex items-center justify-center
        bg-[var(--accent-soft)]
        text-[var(--accent-text)]
        shrink-0
      ">
        <Icon
          size={17}
          strokeWidth={1.7}
        />
      </div>

      <div>
        <h3 className="
          font-editorial text-xl
        ">
          {title}
        </h3>

        {description && (
          <p className="
            text-xs text-muted mt-1
          ">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

/* =========================================
   PRICE PREVIEW
========================================= */

function PricePreview({
  unitPrice,
  taxRateBps,
}) {
  const {
    price,
    taxAmount,
    total,
  } = calculatePricePreview(
    unitPrice,
    taxRateBps
  );

  return (
    <div className="
      p-5 rounded-xl
      border border-[var(--border)]
      bg-[var(--bg-primary)]
    ">
      <p className="eyebrow mb-4">
        Price preview
      </p>

      <div className="space-y-3">
        <div className="
          flex justify-between
          items-center gap-3
        ">
          <span className="
            text-xs text-muted
          ">
            Base unit price
          </span>

          <span className="
            text-sm tabular-nums
          ">
            {formatCurrency(price)}
          </span>
        </div>

        <div className="
          flex justify-between
          items-center gap-3
        ">
          <span className="
            text-xs text-muted
          ">
            GST ({
              formatTaxRate(taxRateBps)
            })
          </span>

          <span className="
            text-sm tabular-nums
          ">
            {formatCurrency(taxAmount)}
          </span>
        </div>

        <div className="
          border-t border-[var(--border)]
          pt-4 mt-4
          flex justify-between
          items-center gap-3
        ">
          <span className="
            text-sm font-medium
          ">
            Price including tax
          </span>

          <span className="
            text-xl font-semibold
            tabular-nums
            text-[var(--accent-text)]
          ">
            {formatCurrency(total)}
          </span>
        </div>
      </div>

      <p className="
        text-[10px] text-muted
        leading-relaxed mt-4
      ">
        Illustrative calculation for one
        unit. Final invoice totals depend
        on quantity, discounts and applicable
        tax treatment.
      </p>
    </div>
  );
}

/* =========================================
   CREATE / EDIT PRODUCT MODAL
========================================= */

function ProductFormModal({
  open,
  product,
  categories,
  onClose,
  onSubmit,
  loading,
}) {
  const isEditing =
    product?.id != null;

  const [form, setForm] = useState(
    createFormValues(product)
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
        createFormValues(product)
      );

      setErrors({});
      setServerError("");
    }
  }, [open, product]);

  const taxOptions = useMemo(() => {
    const options = [...GST_OPTIONS];

    if (
      !options.some(
        (option) =>
          option.value === form.taxRateBps
      )
    ) {
      options.push({
        value: form.taxRateBps,
        label: formatTaxRate(
          form.taxRateBps
        ),
      });
    }

    return options.sort(
      (a, b) =>
        Number(a.value) - Number(b.value)
    );
  }, [form.taxRateBps]);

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

  function updateType(type) {
    setForm((previous) => ({
      ...previous,

      type,

      unit:
        type === "product"
          ? "piece"
          : "service",
    }));

    setErrors((previous) => ({
      ...previous,
      type: undefined,
      unit: undefined,
    }));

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
      validateProduct(form);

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
        prepareProductPayload(form)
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
      title={
        isEditing
          ? "Edit catalogue item"
          : "Add product or service"
      }
      description={
        isEditing
          ? "Update reusable billing information."
          : "Create an item to reuse in future invoices."
      }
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
            form="product-form"
            icon={
              isEditing
                ? CheckCircle2
                : Plus
            }
            loading={loading}
          >
            {
              isEditing
                ? "Save changes"
                : "Add to catalogue"
            }
          </Button>
        </div>
      }
    >
      <form
        id="product-form"
        onSubmit={handleSubmit}
        className="space-y-6"
        noValidate
      >
        {serverError && (
          <Alert
            type="error"
            title="Unable to save item"
          >
            {serverError}
          </Alert>
        )}

        {/* ITEM TYPE */}

        <section>
          <SectionHeading
            icon={Boxes}
            title="Item type"
            description="Choose what you are selling"
          />

          <div className="
            grid grid-cols-2 gap-3
          ">
            {PRODUCT_TYPES.map(
              (option) => {
                const Icon =
                  option.value === "product"
                    ? Package
                    : BriefcaseBusiness;

                const selected =
                  form.type === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={loading}
                    aria-pressed={selected}
                    onClick={() =>
                      updateType(option.value)
                    }
                    className={[
                      "rounded-xl p-4",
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
                        size={23}
                        strokeWidth={1.7}
                        className={
                          selected
                            ? "text-[var(--accent-text)]"
                            : "text-muted"
                        }
                      />

                      {selected && (
                        <CheckCircle2
                          size={17}
                          className="
                            text-[var(--accent-text)]
                          "
                        />
                      )}
                    </div>

                    <p className="
                      text-sm font-medium
                      mt-3
                    ">
                      {option.label}
                    </p>

                    <p className="
                      text-[10px] text-muted
                      mt-1
                    ">
                      {
                        option.value === "product"
                          ? "Physical or digital goods"
                          : "Professional work"
                      }
                    </p>
                  </button>
                );
              }
            )}
          </div>

          {errors.type && (
            <p className="form-error mt-2">
              {errors.type}
            </p>
          )}
        </section>

        {/* BASIC INFORMATION */}

        <section className="
          border-t border-[var(--border)]
          pt-6
        ">
          <SectionHeading
            icon={Tag}
            title="Item information"
            description="Name, category and description"
          />

          <div className="space-y-4">
            <Input
              label="Item name"
              placeholder={
                form.type === "service"
                  ? "e.g. Website development"
                  : "e.g. Wireless keyboard"
              }
              maxLength={150}
              required
              {...fieldProps("name")}
            />

            <div className="form-grid">
              <Input
                label="Category"
                placeholder="e.g. Web development"
                maxLength={100}
                list="product-category-options"
                {...fieldProps("category")}
              />

              <datalist
                id="product-category-options"
              >
                {categories.map((category) => (
                  <option
                    key={category}
                    value={category}
                  />
                ))}
              </datalist>

              <Select
                label="Billing unit"
                options={UNIT_OPTIONS}
                required
                {...fieldProps("unit")}
              />
            </div>

            <Textarea
              label="Description"
              placeholder="Describe this product or service for your invoices"
              rows={4}
              maxLength={1000}
              {...fieldProps("description")}
            />
          </div>
        </section>

        {/* PRICING */}

        <section className="
          border-t border-[var(--border)]
          pt-6
        ">
          <SectionHeading
            icon={IndianRupee}
            title="Pricing"
            description="Set the default price before tax"
          />

          <Input
            label="Unit price (₹)"
            type="number"
            min="0"
            max="1000000000"
            step="0.01"
            inputMode="decimal"
            placeholder="0.00"
            required
            help="Enter the price excluding GST."
            {...fieldProps("unitPrice")}
          />
        </section>

        {/* TAX INFORMATION */}

        <section className="
          border-t border-[var(--border)]
          pt-6
        ">
          <SectionHeading
            icon={ReceiptText}
            title="Tax information"
            description="Default tax details for this catalogue item"
          />

          <div className="form-grid">
            <Input
              label={
                form.type === "product"
                  ? "HSN code"
                  : "SAC code"
              }
              placeholder={
                form.type === "product"
                  ? "e.g. 8471"
                  : "e.g. 998314"
              }
              inputMode="numeric"
              maxLength={8}
              help="Optional classification code."
              value={form.hsnSac}
              disabled={loading}
              error={errors.hsnSac}
              onChange={(event) =>
                updateField(
                  "hsnSac",
                  event.target.value
                    .replace(/\D/g, "")
                    .slice(0, 8)
                )
              }
            />

            <Select
              label="GST rate"
              options={taxOptions}
              required
              {...fieldProps("taxRateBps")}
            />
          </div>
        </section>

        <PricePreview
          unitPrice={
            rupeesToPaise(form.unitPrice) ??
            0
          }
          taxRateBps={
            Number(form.taxRateBps)
          }
        />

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
            Catalogue prices and tax rates
            are defaults for new invoices.
            Updating this item will not change
            previously issued invoices.
            Verify the applicable HSN/SAC
            classification and GST rate
            before issuing an invoice.
          </p>
        </div>
      </form>
    </Modal>
  );
}

/* =========================================
   PRODUCT DETAILS MODAL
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
        text-sm text-secondary
        mt-2 break-words
        whitespace-pre-wrap
      ">
        {value || "Not provided"}
      </p>
    </div>
  );
}

function ProductDetailsModal({
  product,
  open,
  onClose,
  onEdit,
  disabled,
}) {
  if (!product) {
    return null;
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Catalogue item"
      description="Product or service information"
      size="lg"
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

          <Button
            icon={Pencil}
            disabled={disabled}
            onClick={() => onEdit(product)}
          >
            Edit item
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="
          flex items-start gap-4
          p-5 rounded-xl
          border border-[var(--border)]
          bg-[var(--bg-primary)]
        ">
          <ProductIcon
            product={product}
            size="lg"
          />

          <div className="min-w-0">
            <h2 className="
              font-editorial text-3xl
              break-words
            ">
              {product.name}
            </h2>

            <p className="
              text-sm text-muted mt-1
              break-words
            ">
              {
                product.category ||
                "Uncategorized"
              }
            </p>

            <div className="mt-3">
              <ProductTypeBadge
                type={getProductType(product)}
              />
            </div>
          </div>
        </div>

        <div className="
          grid grid-cols-1
          sm:grid-cols-2 gap-5
        ">
          <DetailField
            label="Unit price"
            value={
              formatCurrency(
                getMoney(product.unitPrice)
              )
            }
          />

          <DetailField
            label="Billing unit"
            value={
              getUnitLabel(product.unit)
            }
          />

          <DetailField
            label="GST rate"
            value={
              formatTaxRate(
                getTaxRate(product)
              )
            }
          />

          <DetailField
            label="HSN/SAC"
            value={
              product.hsnSac ||
              product.hsnCode
            }
          />

          <DetailField
            label="Category"
            value={product.category}
          />

          <DetailField
            label="Created on"
            value={
              formatDate(product.createdAt)
            }
          />
        </div>

        {product.description && (
          <section className="
            border-t border-[var(--border)]
            pt-5
          ">
            <SectionHeading
              icon={Tag}
              title="Description"
            />

            <p className="
              text-sm text-secondary
              leading-relaxed
              whitespace-pre-wrap
              break-words
            ">
              {product.description}
            </p>
          </section>
        )}

        <PricePreview
          unitPrice={
            getMoney(product.unitPrice)
          }
          taxRateBps={
            getTaxRate(product)
          }
        />

        <p className="
          text-xs text-muted
        ">
          Last updated: {
            formatDate(product.updatedAt)
          }
        </p>
      </div>
    </Modal>
  );
}

/* =========================================
   MAIN PRODUCTS PAGE
========================================= */

export default function Products() {
  const {
    products,
    loading,
    refreshing,
    error,
    reload,
  } = useProducts();

  const [search, setSearch] =
    useState("");

  const [sort, setSort] =
    useState("newest");

  const [filter, setFilter] =
    useState("all");

  const [categoryFilter, setCategoryFilter] =
    useState("");

  const [view, setView] =
    useState(getSavedView);

  const [page, setPage] =
    useState(1);

  const [formOpen, setFormOpen] =
    useState(false);

  const [editingProduct, setEditingProduct] =
    useState(null);

  const [viewingProduct, setViewingProduct] =
    useState(null);

  const [deletingProduct, setDeletingProduct] =
    useState(null);

  const [action, setAction] =
    useState("");

  const [notification, setNotification] =
    useState(null);

  const actionLockRef =
    useRef(false);

  const mountedRef =
    useRef(true);

  const busy =
    Boolean(action) || refreshing;

  /* =========================================
     PAGE LIFECYCLE
  ========================================= */

  useEffect(() => {
    mountedRef.current = true;

    const previousTitle =
      document.title;

    document.title =
      "Products & Services — BillBuddy";

    return () => {
      mountedRef.current = false;

      document.title =
        previousTitle;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        "billbuddy_product_view",
        view
      );
    } catch {
      // Layout preference is optional.
    }
  }, [view]);

  /* =========================================
     CATEGORY OPTIONS
  ========================================= */

  const categories = useMemo(() => {
    const unique = new Map();

    products.forEach((product) => {
      const category = String(
        product.category || ""
      ).trim();

      if (category) {
        unique.set(
          category.toLowerCase(),
          category
        );
      }
    });

    return [...unique.values()].sort(
      (a, b) => a.localeCompare(b)
    );
  }, [products]);

  useEffect(() => {
    if (
      categoryFilter &&
      !categories.some(
        (category) =>
          category.toLowerCase() ===
          categoryFilter.toLowerCase()
      )
    ) {
      setCategoryFilter("");
    }
  }, [categories, categoryFilter]);

  /* =========================================
     SEARCH, FILTER AND SORT
  ========================================= */

  const filteredProducts = useMemo(() => {
    const query =
      search.trim().toLowerCase();

    const result = products.filter(
      (product) => {
        if (
          filter !== "all" &&
          getProductType(product) !== filter
        ) {
          return false;
        }

        if (
          categoryFilter &&
          String(product.category || "")
            .trim()
            .toLowerCase() !==
            categoryFilter.toLowerCase()
        ) {
          return false;
        }

        if (!query) {
          return true;
        }

        const searchableText = [
          product.name,
          product.description,
          product.category,
          product.type,
          product.unit,
          product.hsnSac,
          product.hsnCode,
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
        case "name_asc":
          return String(a.name || "")
            .localeCompare(
              String(b.name || "")
            );

        case "name_desc":
          return String(b.name || "")
            .localeCompare(
              String(a.name || "")
            );

        case "price_asc":
          return (
            getMoney(a.unitPrice) -
            getMoney(b.unitPrice)
          );

        case "price_desc":
          return (
            getMoney(b.unitPrice) -
            getMoney(a.unitPrice)
          );

        case "oldest":
          return (
            (Date.parse(a.createdAt) || 0) -
            (Date.parse(b.createdAt) || 0)
          );

        default:
          return (
            (Date.parse(b.createdAt) || 0) -
            (Date.parse(a.createdAt) || 0)
          );
      }
    });

    return result;
  }, [
    products,
    search,
    filter,
    categoryFilter,
    sort,
  ]);

  /* =========================================
     PAGINATION
  ========================================= */

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredProducts.length /
        PAGE_SIZE
    )
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const startIndex =
    (currentPage - 1) * PAGE_SIZE;

  const visibleProducts =
    filteredProducts.slice(
      startIndex,
      startIndex + PAGE_SIZE
    );

  useEffect(() => {
    setPage(1);
  }, [
    search,
    filter,
    categoryFilter,
    sort,
  ]);

  useEffect(() => {
    setPage((previous) =>
      Math.min(previous, totalPages)
    );
  }, [totalPages]);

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

  /* =========================================
     MODAL HANDLERS
  ========================================= */

  function openCreateModal() {
    if (busy || error) {
      return;
    }

    setEditingProduct(null);
    setFormOpen(true);
  }

  function openEditModal(product) {
    if (busy || error) {
      return;
    }

    setViewingProduct(null);
    setEditingProduct(product);
    setFormOpen(true);
  }

  function closeFormModal() {
    if (action === "save") {
      return;
    }

    setFormOpen(false);
    setEditingProduct(null);
  }

  function resetFilters() {
    setSearch("");
    setFilter("all");
    setCategoryFilter("");
    setSort("newest");
    setPage(1);
  }

  /* =========================================
     CREATE / UPDATE PRODUCT
  ========================================= */

  async function handleSaveProduct(payload) {
    if (!beginAction("save")) {
      throw new Error(
        "Another operation is in progress."
      );
    }

    const isEditing =
      editingProduct?.id != null;

    try {
      try {
        const response = isEditing
          ? await productAPI.update(
              editingProduct.id,
              payload
            )
          : await productAPI.create(
              payload
            );

        unwrapResponse(response);

      } catch (requestError) {
        if (
          !requestError?.response ||
          requestError.response.status >= 500
        ) {
          if (mountedRef.current) {
            setFormOpen(false);
            setEditingProduct(null);
          }

          await reload({
            silent: true,
          });

          if (mountedRef.current) {
            setNotification({
              type: "warning",

              title: "Save result uncertain",

              message:
                "The request may have reached the server. Check the catalogue before submitting again.",
            });
          }

          return;
        }

        throw requestError;
      }

      if (!mountedRef.current) {
        return;
      }

      setFormOpen(false);
      setEditingProduct(null);

      const refreshed = await reload({
        silent: true,
      });

      if (!mountedRef.current) {
        return;
      }

      if (!isEditing) {
        resetFilters();
      }

      setNotification({
        type: refreshed
          ? "success"
          : "warning",

        title: isEditing
          ? "Item updated"
          : "Item added",

        message: refreshed
          ? `${payload.name} has been ${
              isEditing
                ? "updated"
                : "added to your catalogue"
            } successfully.`
          : "The item was saved, but the catalogue could not refresh.",
      });

    } finally {
      endAction();
    }
  }

  /* =========================================
     DELETE PRODUCT
  ========================================= */

  async function handleDeleteProduct() {
    if (
      !deletingProduct ||
      !beginAction("delete")
    ) {
      return;
    }

    const product = deletingProduct;

    try {
      const response =
        await productAPI.delete(
          product.id
        );

      unwrapResponse(response);

      if (!mountedRef.current) {
        return;
      }

      setDeletingProduct(null);

      const refreshed = await reload({
        silent: true,
      });

      if (!mountedRef.current) {
        return;
      }

      setNotification({
        type: refreshed
          ? "success"
          : "warning",

        title: "Item deleted",

        message: refreshed
          ? `${product.name} has been removed from your catalogue.`
          : "The item was deleted, but the catalogue could not refresh.",
      });

    } catch (requestError) {
      if (!mountedRef.current) {
        return;
      }

      setDeletingProduct(null);

      const status =
        requestError?.response?.status;

      if (status === 409) {
        setNotification({
          type: "warning",

          title: "Item cannot be deleted",

          message:
            "This item is linked to existing records and cannot currently be removed.",
        });

      } else if (
        !requestError?.response ||
        status >= 500
      ) {
        await reload({
          silent: true,
        });

        if (mountedRef.current) {
          setNotification({
            type: "warning",

            title: "Deletion result uncertain",

            message:
              "Check the refreshed catalogue before attempting deletion again.",
          });
        }

      } else {
        setNotification({
          type: "error",

          title: "Unable to delete item",

          message:
            getError(requestError),
        });
      }

    } finally {
      endAction();
    }
  }

  /* =========================================
     LOADING STATE
  ========================================= */

  if (loading) {
    return (
      <LoadingState
        message="Loading your catalogue..."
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
        eyebrow="Your Catalogue"
        title="Products & Services."
        description="Organize what you sell and create invoices without entering the same details repeatedly."
        action={
          <Button
            icon={Plus}
            disabled={busy || Boolean(error)}
            onClick={openCreateModal}
          >
            Add item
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
            title="Unable to refresh catalogue"
          >
            {error}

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

      <ProductStatistics
        products={products}
      />

      {/* CATALOGUE PANEL */}

      <Panel>
        <div className="
          flex flex-wrap items-start
          justify-between gap-3 mb-5
        ">
          <div>
            <h2 className="
              font-editorial text-3xl
            ">
              Item catalogue
            </h2>

            <p className="
              text-xs text-muted mt-2
            ">
              {filteredProducts.length}
              {" "}of{" "}
              {products.length}
              {" "}items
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

        {/* SEARCH AND SORT */}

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
              placeholder="Search items, categories, HSN/SAC..."
              label="Search catalogue"
            />
          </div>

          <select
            aria-label="Filter by category"
            className="
              form-select
              !w-auto min-w-[145px]
            "
            value={categoryFilter}
            onChange={(event) =>
              setCategoryFilter(
                event.target.value
              )
            }
          >
            <option value="">
              All categories
            </option>

            {categories.map((category) => (
              <option
                key={category}
                value={category}
              >
                {category}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort catalogue"
            className="
              form-select
              !w-auto min-w-[145px]
            "
            value={sort}
            onChange={(event) =>
              setSort(event.target.value)
            }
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

          <ViewToggle
            value={view}
            onChange={setView}
            options={VIEW_OPTIONS}
          />
        </div>

        {/* TYPE FILTERS */}

        <div className="
          flex flex-wrap items-center
          gap-2 mb-6
        ">
          {[
            {
              value: "all",
              label: "All items",
            },
            {
              value: "product",
              label: "Products",
            },
            {
              value: "service",
              label: "Services",
            },
          ].map((option) => {
            const active =
              filter === option.value;

            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  setFilter(option.value)
                }
                className={[
                  "rounded-full px-3.5 py-2",
                  "text-xs font-medium",
                  "border transition-colors",
                  active
                    ? "bg-[var(--accent-soft)] border-[var(--terracotta)] text-[var(--accent-text)]"
                    : "border-[var(--border)] text-muted hover:text-[var(--cream)]",
                ].join(" ")}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        {/* EMPTY STATES */}

        {products.length === 0 ? (
          <EmptyState
            icon={Package}
            title={
              error
                ? "Catalogue unavailable"
                : "Build your item catalogue"
            }
            description={
              error
                ? "Refresh to retrieve your saved products and services."
                : "Add your first product or service to reuse its pricing and tax details in future invoices."
            }
            action={
              error ? (
                <Button
                  icon={RefreshCw}
                  disabled={busy}
                  onClick={() => reload()}
                >
                  Try again
                </Button>
              ) : (
                <Button
                  icon={Plus}
                  onClick={openCreateModal}
                >
                  Add first item
                </Button>
              )
            }
          />
        ) : filteredProducts.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No matching items"
            description="Try another search term or change your filters."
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
            {/* GRID VIEW */}

            {view === "grid" ? (
              <div className="
                grid grid-cols-1
                md:grid-cols-2
                2xl:grid-cols-3
                gap-4
              ">
                {visibleProducts.map(
                  (product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      disabled={
                        busy || Boolean(error)
                      }
                      onView={
                        setViewingProduct
                      }
                      onEdit={
                        openEditModal
                      }
                      onDelete={
                        setDeletingProduct
                      }
                    />
                  )
                )}
              </div>
            ) : (
              <ProductTable
                products={visibleProducts}
                disabled={
                  busy || Boolean(error)
                }
                onView={
                  setViewingProduct
                }
                onEdit={
                  openEditModal
                }
                onDelete={
                  setDeletingProduct
                }
              />
            )}

            {/* PAGINATION */}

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
                    filteredProducts.length
                  )
                }
                {" "}of{" "}
                {filteredProducts.length}
                {" "}items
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

      {/* CATALOGUE INFORMATION */}

      <div className="
        mt-5 p-4 rounded-lg
        border border-[var(--border)]
        bg-[var(--bg-secondary)]
        flex items-start gap-3
      ">
        <Info
          size={18}
          className="
            text-[var(--accent-text)]
            shrink-0
          "
        />

        <div>
          <p className="
            text-xs font-medium
          ">
            Faster invoice creation
          </p>

          <p className="
            text-xs text-muted
            leading-relaxed mt-1
          ">
            Select catalogue items directly
            from the invoice builder to
            populate their descriptions,
            unit prices and default tax rates.
            Catalogue changes do not modify
            previously issued invoices.
          </p>
        </div>
      </div>

      {/* CREATE / EDIT MODAL */}

      <ProductFormModal
        open={formOpen}
        product={editingProduct}
        categories={categories}
        onClose={closeFormModal}
        onSubmit={handleSaveProduct}
        loading={action === "save"}
      />

      {/* DETAILS MODAL */}

      <ProductDetailsModal
        open={Boolean(viewingProduct)}
        product={viewingProduct}
        onClose={() =>
          setViewingProduct(null)
        }
        onEdit={openEditModal}
        disabled={busy || Boolean(error)}
      />

      {/* DELETE CONFIRMATION */}

      <ConfirmDialog
        open={Boolean(deletingProduct)}
        onClose={() => {
          if (action !== "delete") {
            setDeletingProduct(null);
          }
        }}
        onConfirm={handleDeleteProduct}
        title="Delete catalogue item?"
        description={`Remove ${
          deletingProduct?.name ||
          "this item"
        } from your catalogue? Previously issued invoices must retain their original billing information. This action cannot be undone.`}
        confirmLabel="Delete item"
        cancelLabel="Keep item"
        loading={action === "delete"}
        danger
      />
    </div>
  );
}
