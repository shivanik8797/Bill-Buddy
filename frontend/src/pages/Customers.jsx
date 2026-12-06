
import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";

import { Link } from "react-router-dom";

import {
  Users,
  UserRound,
  UserPlus,
  Building2,
  Mail,
  Phone,
  MapPin,
  Plus,
  Pencil,
  Trash2,
  LayoutGrid,
  List,
  RefreshCw,
  ArrowUpRight,
  ReceiptText,
  CheckCircle2,
  Globe,
  Eye,
} from "lucide-react";

import { motion } from "motion/react";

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
  formatDate,
} from "../components/UI.jsx";

import {
  customerAPI,
  getErrorMessage,
} from "../api.js";

/* =========================================
   BILLBUDDY — CUSTOMER MANAGEMENT

   Theme: Dark Editorial
   Layout: Hybrid Table / Card
========================================= */

const PAGE_SIZE = 12;

const EMPTY_CUSTOMER = {
  name: "",
  businessName: "",
  email: "",
  phone: "",
  gstin: "",
  address: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
  notes: "",
};

const INDIAN_STATES = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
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

function extractCustomers(payload) {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (Array.isArray(payload?.customers)) {
    return payload.customers;
  }

  if (Array.isArray(payload?.items)) {
    return payload.items;
  }

  throw new Error(
    "The server returned invalid customer data."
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

function getCustomerName(customer) {
  return (
    customer?.name ||
    customer?.businessName ||
    "Unnamed customer"
  );
}

function getInitials(name) {
  return (
    String(name || "Customer")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) =>
        word.charAt(0).toUpperCase()
      )
      .join("") || "C"
  );
}

function getCustomerLocation(customer) {
  return [
    customer.city,
    customer.state,
    customer.country,
  ]
    .filter(Boolean)
    .join(", ");
}

function getFullAddress(customer) {
  return [
    customer.address,
    customer.city,
    customer.state,
    customer.postalCode,
    customer.country,
  ]
    .filter(Boolean)
    .join(", ");
}

function getSavedView() {
  try {
    const saved = localStorage.getItem(
      "billbuddy_customer_view"
    );

    return saved === "table"
      ? "table"
      : "grid";
  } catch {
    return "grid";
  }
}

function getAvatarColors(name) {
  const colors = [
    {
      background: "rgba(199,109,58,0.15)",
      color: "#e49a70",
    },
    {
      background: "rgba(139,182,154,0.15)",
      color: "#8bb69a",
    },
    {
      background: "rgba(146,177,204,0.15)",
      color: "#92b1cc",
    },
    {
      background: "rgba(215,191,166,0.15)",
      color: "#d7bfa6",
    },
    {
      background: "rgba(223,179,111,0.15)",
      color: "#dfb36f",
    },
  ];

  const index = Array.from(
    String(name || "")
  ).reduce(
    (sum, character) =>
      sum + character.charCodeAt(0),
    0
  );

  return colors[index % colors.length];
}

/* =========================================
   CUSTOMER VALIDATION
========================================= */

function validateCustomer(form) {
  const errors = {};

  const name = form.name.trim();

  const email = form.email.trim();

  const phone = form.phone.trim();

  const gstin = form.gstin
    .trim()
    .toUpperCase();

  if (!name) {
    errors.name =
      "Customer name is required.";
  } else if (name.length > 120) {
    errors.name =
      "Name cannot exceed 120 characters.";
  }

  if (
    form.businessName.trim().length > 150
  ) {
    errors.businessName =
      "Business name cannot exceed 150 characters.";
  }

  if (
    email &&
    (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        email
      )
    )
  ) {
    errors.email =
      "Enter a valid email address.";
  }

  if (phone) {
    const digits = phone.replace(
      /\D/g,
      ""
    );

    if (
      !/^\+?[\d\s().-]+$/.test(phone) ||
      digits.length < 7 ||
      digits.length > 15
    ) {
      errors.phone =
        "Enter a valid phone number.";
    }
  }

  if (
    gstin &&
    !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(
      gstin
    )
  ) {
    errors.gstin =
      "Enter a valid 15-character GSTIN format.";
  }

  if (form.address.length > 500) {
    errors.address =
      "Address cannot exceed 500 characters.";
  }

  if (form.city.length > 100) {
    errors.city =
      "City cannot exceed 100 characters.";
  }

  if (form.state.length > 100) {
    errors.state =
      "State cannot exceed 100 characters.";
  }

  if (
    form.country.trim().toLowerCase() ===
      "india" &&
    form.postalCode.trim() &&
    !/^[1-9]\d{5}$/.test(
      form.postalCode.trim()
    )
  ) {
    errors.postalCode =
      "Enter a valid six-digit Indian PIN code.";
  } else if (
    form.postalCode.length > 20
  ) {
    errors.postalCode =
      "Postal code cannot exceed 20 characters.";
  }

  if (!form.country.trim()) {
    errors.country =
      "Country is required.";
  } else if (
    form.country.length > 100
  ) {
    errors.country =
      "Country cannot exceed 100 characters.";
  }

  if (form.notes.length > 1000) {
    errors.notes =
      "Notes cannot exceed 1,000 characters.";
  }

  return errors;
}

function prepareCustomerPayload(form) {
  return {
    name: form.name.trim(),

    businessName:
      form.businessName.trim(),

    email:
      form.email.trim().toLowerCase(),

    phone:
      form.phone.trim(),

    gstin:
      form.gstin.trim().toUpperCase(),

    address:
      form.address.trim(),

    city:
      form.city.trim(),

    state:
      form.state.trim(),

    postalCode:
      form.postalCode.trim(),

    country:
      form.country.trim(),

    notes:
      form.notes.trim(),
  };
}

function createFormValues(customer) {
  return Object.fromEntries(
    Object.entries(EMPTY_CUSTOMER).map(
      ([key, defaultValue]) => [
        key,
        String(
          customer?.[key] ??
            defaultValue
        ),
      ]
    )
  );
}

/* =========================================
   CUSTOMER DATA HOOK
========================================= */

function useCustomers() {
  const [customers, setCustomers] =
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
          await customerAPI.getAll();

        const records = extractCustomers(
          unwrapResponse(response)
        );

        if (
          requestId !== requestRef.current
        ) {
          return false;
        }

        setCustomers(records);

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
    customers,
    loading,
    refreshing,
    error,
    reload: load,
  };
}

/* =========================================
   CUSTOMER AVATAR
========================================= */

function CustomerAvatar({
  customer,
  size = "md",
}) {
  const name =
    getCustomerName(customer);

  const colors =
    getAvatarColors(name);

  const sizes = {
    sm: "w-9 h-9 text-xs",
    md: "w-12 h-12 text-sm",
    lg: "w-16 h-16 text-xl",
  };

  return (
    <div
      aria-hidden="true"
      className={[
        "rounded-xl shrink-0",
        "flex items-center justify-center",
        "font-semibold tracking-wide",
        sizes[size] || sizes.md,
      ].join(" ")}
      style={{
        background: colors.background,
        color: colors.color,
      }}
    >
      {getInitials(name)}
    </div>
  );
}

/* =========================================
   CUSTOMER STATISTICS
========================================= */

function CustomerStatistics({
  customers,
}) {
  const businesses = customers.filter(
    (customer) =>
      Boolean(
        customer.businessName?.trim()
      )
  ).length;

  const individuals =
    customers.length - businesses;

  const gstCustomers = customers.filter(
    (customer) =>
      Boolean(customer.gstin?.trim())
  ).length;

  return (
    <div className="
      grid grid-cols-1
      sm:grid-cols-2
      xl:grid-cols-4
      gap-4 mb-6
    ">
      <StatCard
        label="Total customers"
        value={customers.length}
        icon={Users}
        description="Saved customer records"
      />

      <StatCard
        label="Business customers"
        value={businesses}
        icon={Building2}
        description="Customers with business names"
      />

      <StatCard
        label="Individual customers"
        value={individuals}
        icon={UserRound}
        description="Personal billing contacts"
      />

      <StatCard
        label="GSTIN provided"
        value={gstCustomers}
        icon={ReceiptText}
        description="Customers with GST details"
      />
    </div>
  );
}

/* =========================================
   CUSTOMER CONTACT ROW
========================================= */

function ContactRow({
  icon: Icon,
  value,
}) {
  return (
    <div className="
      flex items-start gap-2.5
      text-xs text-secondary
      min-w-0
    ">
      <Icon
        size={15}
        strokeWidth={1.7}
        className="
          text-muted shrink-0 mt-0.5
        "
      />

      <span className="
        break-words min-w-0
        leading-relaxed
      ">
        {value || "Not provided"}
      </span>
    </div>
  );
}

/* =========================================
   CUSTOMER GRID CARD
========================================= */

function CustomerCard({
  customer,
  onView,
  onEdit,
  onDelete,
  disabled,
}) {
  return (
    <motion.article
      layout
      initial={{
        opacity: 0,
        y: 8,
      }}
      animate={{
        opacity: 1,
        y: 0,
      }}
      transition={{
        duration: 0.2,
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
          <CustomerAvatar
            customer={customer}
          />

          <div className="min-w-0">
            <h3 className="
              text-sm font-semibold
              break-words
            ">
              {getCustomerName(customer)}
            </h3>

            <p className="
              text-xs text-muted
              mt-1 break-words
            ">
              {
                customer.businessName ||
                "Individual customer"
              }
            </p>
          </div>
        </div>

        <IconButton
          icon={ArrowUpRight}
          label="View customer"
          disabled={disabled}
          onClick={() =>
            onView(customer)
          }
        />
      </div>

      <div className="
        flex flex-wrap gap-2 mt-4
      ">
        <span className="
          inline-flex items-center gap-1.5
          rounded-full px-2.5 py-1
          text-[10px] font-medium
          border border-[var(--border-light)]
          text-secondary
        ">
          {customer.businessName ? (
            <Building2 size={12} />
          ) : (
            <UserRound size={12} />
          )}

          {
            customer.businessName
              ? "Business"
              : "Individual"
          }
        </span>

        {customer.gstin && (
          <span className="
            inline-flex items-center gap-1
            rounded-full px-2.5 py-1
            text-[10px] font-medium
            bg-[rgba(139,182,154,0.10)]
            text-[var(--success)]
          ">
            <ReceiptText size={12} />

            GSTIN
          </span>
        )}
      </div>

      <div className="
        space-y-3 mt-5 mb-5
        flex-1
      ">
        <ContactRow
          icon={Mail}
          value={customer.email}
        />

        <ContactRow
          icon={Phone}
          value={customer.phone}
        />

        <ContactRow
          icon={MapPin}
          value={
            getCustomerLocation(customer)
          }
        />

        {customer.gstin && (
          <ContactRow
            icon={ReceiptText}
            value={customer.gstin}
          />
        )}
      </div>

      <div className="
        border-t border-[var(--border)]
        pt-4
        flex items-center
        justify-between gap-2
      ">
        <span className="
          text-[10px] text-muted
        ">
          Added {
            formatDate(customer.createdAt)
          }
        </span>

        <div className="
          flex items-center gap-1
        ">
          <IconButton
            icon={Pencil}
            label="Edit customer"
            disabled={disabled}
            onClick={() =>
              onEdit(customer)
            }
          />

          <IconButton
            icon={Trash2}
            label="Delete customer"
            disabled={disabled}
            className="
              hover:text-[var(--danger)]
            "
            onClick={() =>
              onDelete(customer)
            }
          />
        </div>
      </div>
    </motion.article>
  );
}

/* =========================================
   CUSTOMER TABLE
========================================= */

function CustomerTable({
  customers,
  onView,
  onEdit,
  onDelete,
  disabled,
}) {
  const columns = [
    {
      key: "name",
      label: "Customer",

      render: (customer) => (
        <button
          type="button"
          disabled={disabled}
          onClick={() =>
            onView(customer)
          }
          className="
            flex items-center gap-3
            text-left min-w-[180px]
          "
        >
          <CustomerAvatar
            customer={customer}
            size="sm"
          />

          <div className="min-w-0">
            <p className="
              text-sm font-medium
              hover:text-[var(--accent-text)]
            ">
              {getCustomerName(customer)}
            </p>

            <p className="
              text-xs text-muted mt-1
            ">
              {
                customer.businessName ||
                "Individual"
              }
            </p>
          </div>
        </button>
      ),
    },

    {
      key: "contact",
      label: "Contact details",

      render: (customer) => (
        <div className="min-w-[150px]">
          <p className="
            text-xs text-secondary
            break-all
          ">
            {customer.email || "—"}
          </p>

          <p className="
            text-xs text-muted mt-1
          ">
            {customer.phone || "—"}
          </p>
        </div>
      ),
    },

    {
      key: "location",
      label: "Location",

      render: (customer) => (
        <span className="
          text-xs text-secondary
        ">
          {
            getCustomerLocation(customer) ||
            "—"
          }
        </span>
      ),
    },

    {
      key: "gstin",
      label: "GSTIN",

      render: (customer) => (
        <span className="
          text-xs font-mono
          text-secondary
        ">
          {customer.gstin || "—"}
        </span>
      ),
    },

    {
      key: "createdAt",
      label: "Added",

      render: (customer) =>
        formatDate(customer.createdAt),
    },

    {
      key: "actions",
      label: "Actions",
      align: "right",

      render: (customer) => (
        <div className="
          flex justify-end
          items-center gap-1
        ">
          <IconButton
            icon={Eye}
            label="View customer"
            disabled={disabled}
            onClick={() =>
              onView(customer)
            }
          />

          <IconButton
            icon={Pencil}
            label="Edit customer"
            disabled={disabled}
            onClick={() =>
              onEdit(customer)
            }
          />

          <IconButton
            icon={Trash2}
            label="Delete customer"
            disabled={disabled}
            className="
              hover:text-[var(--danger)]
            "
            onClick={() =>
              onDelete(customer)
            }
          />
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={customers}
      rowKey="id"
      emptyMessage="No customers found."
    />
  );
}

/* =========================================
   FORM SECTION HEADING
========================================= */

function FormSectionHeading({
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
   CREATE / EDIT CUSTOMER MODAL
========================================= */

function CustomerFormModal({
  open,
  customer,
  onClose,
  onSubmit,
  loading,
}) {
  const isEditing =
    Boolean(customer?.id != null);

  const [form, setForm] = useState(
    createFormValues(customer)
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
        createFormValues(customer)
      );

      setErrors({});
      setServerError("");
    }
  }, [open, customer]);

  const isIndia =
    form.country.trim().toLowerCase() ===
    "india";

  const stateOptions = useMemo(() => {
    const states = [...INDIAN_STATES];

    if (
      form.state &&
      !states.includes(form.state)
    ) {
      states.push(form.state);
    }

    return states.map((state) => ({
      value: state,
      label: state,
    }));
  }, [form.state]);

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
      validateCustomer(form);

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
        prepareCustomerPayload(form)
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
          ? "Edit customer"
          : "Add new customer"
      }
      description={
        isEditing
          ? "Update customer contact and billing information."
          : "Create a reusable customer profile for future invoices."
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
            form="customer-form"
            icon={
              isEditing
                ? CheckCircle2
                : UserPlus
            }
            loading={loading}
          >
            {
              isEditing
                ? "Save changes"
                : "Add customer"
            }
          </Button>
        </div>
      }
    >
      <form
        id="customer-form"
        onSubmit={handleSubmit}
        className="space-y-6"
        noValidate
      >
        {serverError && (
          <Alert
            type="error"
            title="Unable to save customer"
          >
            {serverError}
          </Alert>
        )}

        {/* CONTACT INFORMATION */}

        <section>
          <FormSectionHeading
            icon={UserRound}
            title="Contact information"
            description="Basic customer identity and contact details"
          />

          <div className="form-grid">
            <Input
              label="Customer name"
              placeholder="e.g. Aarav Sharma"
              maxLength={120}
              autoComplete="name"
              required
              {...fieldProps("name")}
            />

            <Input
              label="Business name"
              placeholder="e.g. Studio North"
              maxLength={150}
              autoComplete="organization"
              {...fieldProps("businessName")}
            />

            <Input
              label="Email address"
              type="email"
              placeholder="customer@example.com"
              maxLength={254}
              autoComplete="email"
              {...fieldProps("email")}
            />

            <Input
              label="Phone number"
              type="tel"
              placeholder="+91 98765 43210"
              maxLength={30}
              autoComplete="tel"
              {...fieldProps("phone")}
            />
          </div>
        </section>

        {/* BILLING ADDRESS */}

        <section className="
          border-t border-[var(--border)]
          pt-6
        ">
          <FormSectionHeading
            icon={MapPin}
            title="Billing address"
            description="Address displayed on customer invoices"
          />

          <div className="space-y-4">
            <Textarea
              label="Street address"
              placeholder="House number, building, street and locality"
              rows={3}
              maxLength={500}
              {...fieldProps("address")}
            />

            <div className="form-grid">
              <Input
                label="City"
                placeholder="e.g. Noida"
                maxLength={100}
                {...fieldProps("city")}
              />

              {isIndia ? (
                <Select
                  label="State / Union Territory"
                  options={stateOptions}
                  placeholder="Select state"
                  {...fieldProps("state")}
                />
              ) : (
                <Input
                  label="State / Province"
                  placeholder="State or province"
                  maxLength={100}
                  {...fieldProps("state")}
                />
              )}

              <Input
                label={
                  isIndia
                    ? "PIN code"
                    : "Postal code"
                }
                placeholder={
                  isIndia
                    ? "201301"
                    : "Postal code"
                }
                inputMode={
                  isIndia
                    ? "numeric"
                    : "text"
                }
                maxLength={
                  isIndia ? 6 : 20
                }
                {...fieldProps("postalCode")}
              />

              <Input
                label="Country"
                placeholder="India"
                maxLength={100}
                required
                {...fieldProps("country")}
              />
            </div>
          </div>
        </section>

        {/* TAX INFORMATION */}

        <section className="
          border-t border-[var(--border)]
          pt-6
        ">
          <FormSectionHeading
            icon={ReceiptText}
            title="Tax information"
            description="Optional GST details for business billing"
          />

          <Input
            label="GSTIN"
            placeholder="15-character GSTIN"
            value={form.gstin}
            maxLength={15}
            disabled={loading}
            error={errors.gstin}
            autoCapitalize="characters"
            spellCheck={false}
            help="Leave empty if GSTIN is not applicable."
            onChange={(event) =>
              updateField(
                "gstin",
                event.target.value
                  .toUpperCase()
                  .replace(/\s/g, "")
              )
            }
          />
        </section>

        {/* INTERNAL NOTES */}

        <section className="
          border-t border-[var(--border)]
          pt-6
        ">
          <FormSectionHeading
            icon={Pencil}
            title="Internal notes"
            description="Additional information for your reference"
          />

          <Textarea
            label="Notes"
            placeholder="Preferred contact method, billing instructions or other details"
            rows={4}
            maxLength={1000}
            {...fieldProps("notes")}
          />

          <p className="
            text-[10px] text-muted
            text-right mt-2
          ">
            {form.notes.length}/1000
          </p>
        </section>

        <div className="
          flex items-start gap-3
          p-4 rounded-lg
          border border-[var(--border)]
          bg-[var(--bg-primary)]
        ">
          <ReceiptText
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
            Customer details can be reused
            when creating invoices. Updating
            a customer does not change the
            billing information preserved in
            previously issued invoices.
          </p>
        </div>
      </form>
    </Modal>
  );
}

/* =========================================
   CUSTOMER DETAILS MODAL
========================================= */

function DetailField({
  label,
  value,
  icon: Icon,
}) {
  return (
    <div className="min-w-0">
      <div className="
        flex items-center gap-2
        text-[11px] uppercase
        tracking-wider text-muted
      ">
        {Icon && <Icon size={13} />}

        {label}
      </div>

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

function CustomerDetailsModal({
  customer,
  open,
  onClose,
  onEdit,
  disabled,
}) {
  if (!customer) {
    return null;
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Customer profile"
      description="Contact and billing information"
      size="lg"
      footer={
        <div className="
          flex flex-wrap
          justify-end gap-2 w-full
        ">
          <Button
            variant="secondary"
            disabled={disabled}
            onClick={() =>
              onEdit(customer)
            }
            icon={Pencil}
          >
            Edit profile
          </Button>

          <Link
            to={
              `/dashboard/invoices/new?customerId=${
                encodeURIComponent(
                  customer.id
                )
              }`
            }
            state={{
              customerId: customer.id,
            }}
            className="btn btn-primary"
          >
            <Plus size={17} />

            Create invoice
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="
          flex items-center gap-4
          p-5 rounded-xl
          border border-[var(--border)]
          bg-[var(--bg-primary)]
        ">
          <CustomerAvatar
            customer={customer}
            size="lg"
          />

          <div className="min-w-0">
            <h2 className="
              font-editorial text-3xl
              break-words
            ">
              {getCustomerName(customer)}
            </h2>

            <p className="
              text-sm text-muted
              mt-1 break-words
            ">
              {
                customer.businessName ||
                "Individual customer"
              }
            </p>

            <p className="
              text-xs text-muted mt-2
            ">
              Customer since {
                formatDate(
                  customer.createdAt
                )
              }
            </p>
          </div>
        </div>

        <section>
          <FormSectionHeading
            icon={UserRound}
            title="Contact details"
          />

          <div className="
            grid grid-cols-1
            sm:grid-cols-2 gap-5
          ">
            <DetailField
              label="Full name"
              value={customer.name}
              icon={UserRound}
            />

            <DetailField
              label="Business name"
              value={customer.businessName}
              icon={Building2}
            />

            <DetailField
              label="Email address"
              value={customer.email}
              icon={Mail}
            />

            <DetailField
              label="Phone number"
              value={customer.phone}
              icon={Phone}
            />
          </div>
        </section>

        <section className="
          border-t border-[var(--border)]
          pt-6
        ">
          <FormSectionHeading
            icon={MapPin}
            title="Billing information"
          />

          <div className="space-y-5">
            <DetailField
              label="Billing address"
              value={
                getFullAddress(customer)
              }
              icon={MapPin}
            />

            <div className="
              grid grid-cols-1
              sm:grid-cols-2 gap-5
            ">
              <DetailField
                label="Country"
                value={customer.country}
                icon={Globe}
              />

              <DetailField
                label="GSTIN"
                value={customer.gstin}
                icon={ReceiptText}
              />
            </div>
          </div>
        </section>

        {customer.notes && (
          <section className="
            border-t border-[var(--border)]
            pt-6
          ">
            <FormSectionHeading
              icon={Pencil}
              title="Internal notes"
            />

            <p className="
              text-sm text-secondary
              leading-relaxed
              whitespace-pre-wrap
              break-words
            ">
              {customer.notes}
            </p>
          </section>
        )}

        <div className="
          grid grid-cols-2 gap-4
          border-t border-[var(--border)]
          pt-5
        ">
          <DetailField
            label="Created on"
            value={
              formatDate(customer.createdAt)
            }
          />

          <DetailField
            label="Last updated"
            value={
              formatDate(customer.updatedAt)
            }
          />
        </div>
      </div>
    </Modal>
  );
}

/* =========================================
   MAIN CUSTOMERS PAGE
========================================= */

export default function Customers() {
  const {
    customers,
    loading,
    refreshing,
    error,
    reload,
  } = useCustomers();

  const [search, setSearch] =
    useState("");

  const [sort, setSort] =
    useState("newest");

  const [filter, setFilter] =
    useState("all");

  const [view, setView] =
    useState(getSavedView);

  const [page, setPage] =
    useState(1);

  const [formOpen, setFormOpen] =
    useState(false);

  const [editingCustomer, setEditingCustomer] =
    useState(null);

  const [viewingCustomer, setViewingCustomer] =
    useState(null);

  const [deletingCustomer, setDeletingCustomer] =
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
      "Customers — BillBuddy";

    return () => {
      mountedRef.current = false;

      document.title =
        previousTitle;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        "billbuddy_customer_view",
        view
      );
    } catch {
      // View preference is optional.
    }
  }, [view]);

  /* =========================================
     FILTERING AND SORTING
  ========================================= */

  const filteredCustomers = useMemo(() => {
    const query = search
      .trim()
      .toLowerCase();

    let result = customers.filter(
      (customer) => {
        if (
          filter === "business" &&
          !customer.businessName?.trim()
        ) {
          return false;
        }

        if (
          filter === "individual" &&
          customer.businessName?.trim()
        ) {
          return false;
        }

        if (
          filter === "gst" &&
          !customer.gstin?.trim()
        ) {
          return false;
        }

        if (!query) {
          return true;
        }

        const searchableText = [
          customer.name,
          customer.businessName,
          customer.email,
          customer.phone,
          customer.gstin,
          customer.address,
          customer.city,
          customer.state,
          customer.postalCode,
          customer.country,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        return searchableText.includes(
          query
        );
      }
    );

    result = [...result];

    result.sort((a, b) => {
      switch (sort) {
        case "name_asc":
          return getCustomerName(a)
            .localeCompare(
              getCustomerName(b)
            );

        case "name_desc":
          return getCustomerName(b)
            .localeCompare(
              getCustomerName(a)
            );

        case "oldest":
          return (
            (
              Date.parse(a.createdAt) ||
              0
            ) -
            (
              Date.parse(b.createdAt) ||
              0
            )
          );

        default:
          return (
            (
              Date.parse(b.createdAt) ||
              0
            ) -
            (
              Date.parse(a.createdAt) ||
              0
            )
          );
      }
    });

    return result;
  }, [
    customers,
    search,
    filter,
    sort,
  ]);

  /* =========================================
     PAGINATION
  ========================================= */

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredCustomers.length /
        PAGE_SIZE
    )
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const startIndex =
    (currentPage - 1) * PAGE_SIZE;

  const visibleCustomers =
    filteredCustomers.slice(
      startIndex,
      startIndex + PAGE_SIZE
    );

  useEffect(() => {
    setPage(1);
  }, [search, filter, sort]);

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
    if (busy) {
      return;
    }

    setEditingCustomer(null);
    setFormOpen(true);
  }

  function openEditModal(customer) {
    if (busy) {
      return;
    }

    setViewingCustomer(null);

    setEditingCustomer(customer);

    setFormOpen(true);
  }

  function closeFormModal() {
    if (action === "save") {
      return;
    }

    setFormOpen(false);
    setEditingCustomer(null);
  }

  function resetFilters() {
    setSearch("");
    setFilter("all");
    setSort("newest");
    setPage(1);
  }

  /* =========================================
     CREATE / UPDATE CUSTOMER
  ========================================= */

  async function handleSaveCustomer(payload) {
    if (!beginAction("save")) {
      throw new Error(
        "Another operation is in progress."
      );
    }

    const isEditing =
      editingCustomer?.id != null;

    try {
      let response;

      try {
        response = isEditing
          ? await customerAPI.update(
              editingCustomer.id,
              payload
            )
          : await customerAPI.create(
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
            setEditingCustomer(null);
          }

          await reload({
            silent: true,
          });

          if (mountedRef.current) {
            setNotification({
              type: "warning",

              title: "Save result uncertain",

              message:
                "The request may have reached the server. Check the customer list before submitting again.",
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
      setEditingCustomer(null);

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
          ? "Customer updated"
          : "Customer added",

        message: refreshed
          ? `${payload.name} has been ${
              isEditing
                ? "updated"
                : "added to your customers"
            } successfully.`
          : "The customer was saved, but the list could not refresh. Please refresh the page.",
      });

    } finally {
      endAction();
    }
  }

  /* =========================================
     DELETE CUSTOMER
  ========================================= */

  async function handleDeleteCustomer() {
    if (
      !deletingCustomer ||
      !beginAction("delete")
    ) {
      return;
    }

    const customer =
      deletingCustomer;

    try {
      const response =
        await customerAPI.delete(
          customer.id
        );

      unwrapResponse(response);

      if (!mountedRef.current) {
        return;
      }

      setDeletingCustomer(null);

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

        title: "Customer deleted",

        message: refreshed
          ? `${getCustomerName(customer)} has been removed from your customer list.`
          : "The customer was deleted, but the list could not refresh.",
      });

    } catch (requestError) {
      if (!mountedRef.current) {
        return;
      }

      setDeletingCustomer(null);

      const status =
        requestError?.response?.status;

      if (status === 409) {
        setNotification({
          type: "warning",

          title: "Customer cannot be deleted",

          message:
            "This customer is linked to existing records. Resolve the linked records before attempting deletion.",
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
              "Check the refreshed customer list before attempting deletion again.",
          });
        }

      } else {
        setNotification({
          type: "error",

          title: "Unable to delete customer",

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
        message="Loading your customers..."
      />
    );
  }

  /* =========================================
     PAGE RENDER
  ========================================= */

  return (
    <div className="
      w-full min-w-0 pb-8
      animate-fade-in
    ">
      {/* PAGE HEADER */}

      <PageHeader
        eyebrow="Relationships"
        title="Customers."
        description="Manage your billing contacts and build lasting business relationships."
        action={
          <Button
            icon={UserPlus}
            disabled={busy}
            onClick={openCreateModal}
          >
            Add customer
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
            title="Unable to refresh customers"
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

      <CustomerStatistics
        customers={customers}
      />

      {/* CUSTOMER MANAGEMENT */}

      <Panel>
        <div className="
          flex flex-wrap items-start
          justify-between gap-3 mb-5
        ">
          <div>
            <h2 className="
              font-editorial text-3xl
            ">
              Customer directory
            </h2>

            <p className="
              text-xs text-muted mt-2
            ">
              {
                filteredCustomers.length
              } of {customers.length}
              {" "}customers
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

        {/* SEARCH AND SORT TOOLBAR */}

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
              placeholder="Search name, email, phone, GSTIN..."
              label="Search customers"
            />
          </div>

          <select
            aria-label="Sort customers"
            className="
              form-select
              !w-auto min-w-[145px]
            "
            value={sort}
            onChange={(event) =>
              setSort(event.target.value)
            }
          >
            {SORT_OPTIONS.map(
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

          <ViewToggle
            value={view}
            onChange={setView}
            options={VIEW_OPTIONS}
          />
        </div>

        {/* CUSTOMER FILTERS */}

        <div className="
          flex flex-wrap items-center
          gap-2 mb-6
        ">
          {[
            {
              value: "all",
              label: "All customers",
            },
            {
              value: "business",
              label: "Businesses",
            },
            {
              value: "individual",
              label: "Individuals",
            },
            {
              value: "gst",
              label: "GSTIN provided",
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

        {customers.length === 0 ? (
          <EmptyState
            icon={Users}
            title={
              error
                ? "Customers unavailable"
                : "Your customer list starts here"
            }
            description={
              error
                ? "Refresh the directory to retrieve your saved customer records."
                : "Add your first customer to save their billing information and create invoices faster."
            }
            action={
              error ? (
                <Button
                  icon={RefreshCw}
                  disabled={busy}
                  onClick={() =>
                    reload()
                  }
                >
                  Try again
                </Button>
              ) : (
                <Button
                  icon={UserPlus}
                  onClick={openCreateModal}
                >
                  Add first customer
                </Button>
              )
            }
          />
        ) : filteredCustomers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No matching customers"
            description="Try a different search term or reset your filters."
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
                {visibleCustomers.map(
                  (customer) => (
                    <CustomerCard
                      key={customer.id}
                      customer={customer}
                      disabled={
                        busy || Boolean(error)
                      }
                      onView={
                        setViewingCustomer
                      }
                      onEdit={
                        openEditModal
                      }
                      onDelete={
                        setDeletingCustomer
                      }
                    />
                  )
                )}
              </div>
            ) : (
              <CustomerTable
                customers={visibleCustomers}
                disabled={
                  busy || Boolean(error)
                }
                onView={
                  setViewingCustomer
                }
                onEdit={
                  openEditModal
                }
                onDelete={
                  setDeletingCustomer
                }
              />
            )}

            {/* PAGINATION */}

            <div className="
              flex flex-wrap
              items-center justify-between
              gap-4 mt-6 pt-5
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
                    filteredCustomers.length
                  )
                }
                {" "}of{" "}
                {filteredCustomers.length}
                {" "}customers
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

      {/* CREATE / EDIT MODAL */}

      <CustomerFormModal
        open={formOpen}
        customer={editingCustomer}
        onClose={closeFormModal}
        onSubmit={handleSaveCustomer}
        loading={action === "save"}
      />

      {/* CUSTOMER PROFILE MODAL */}

      <CustomerDetailsModal
        open={Boolean(viewingCustomer)}
        customer={viewingCustomer}
        onClose={() =>
          setViewingCustomer(null)
        }
        onEdit={openEditModal}
        disabled={busy}
      />

      {/* DELETE CONFIRMATION */}

      <ConfirmDialog
        open={Boolean(deletingCustomer)}
        onClose={() => {
          if (action !== "delete") {
            setDeletingCustomer(null);
          }
        }}
        onConfirm={handleDeleteCustomer}
        title="Delete customer?"
        description={`Remove ${
          deletingCustomer
            ? getCustomerName(
                deletingCustomer
              )
            : "this customer"
        } from your customer directory? Customers linked to existing invoices may not be eligible for deletion. This action cannot be undone.`}
        confirmLabel="Delete customer"
        cancelLabel="Keep customer"
        loading={action === "delete"}
        danger
      />
    </div>
  );
}
