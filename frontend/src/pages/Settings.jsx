
import {
  useState,
  useEffect,
  useRef,
} from "react";

import {
  Building2,
  UserRound,
  MapPin,
  Landmark,
  ReceiptText,
  ShieldCheck,
  Save,
  Upload,
  Trash2,
  ImagePlus,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Info,
  RefreshCw,
  CheckCircle2,
  Settings as SettingsIcon,
} from "lucide-react";

import {
  Button,
  Input,
  Select,
  Textarea,
  Panel,
  PageHeader,
  Alert,
  LoadingState,
} from "../components/UI.jsx";

import {
  TemplateSelector,
} from "../components/InvoicePreview.jsx";

import {
  businessAPI,
  authAPI,
  authStorage,
  getErrorMessage,
} from "../api.js";

/* =========================================
   BILLBUDDY — SETTINGS

   Theme: Dark Editorial
   Currency: INR
========================================= */

const TABS = [
  {
    id: "business",
    label: "Business profile",
    icon: Building2,
    description: "Business identity and contact details",
  },
  {
    id: "banking",
    label: "Banking & payments",
    icon: Landmark,
    description: "Bank account and payment information",
  },
  {
    id: "invoices",
    label: "Invoice preferences",
    icon: ReceiptText,
    description: "Default invoice settings and templates",
  },
  {
    id: "account",
    label: "Account & security",
    icon: ShieldCheck,
    description: "Personal information and password",
  },
];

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

const PAYMENT_TERMS = [
  { value: "0", label: "Due on receipt" },
  { value: "7", label: "Net 7 days" },
  { value: "15", label: "Net 15 days" },
  { value: "30", label: "Net 30 days" },
  { value: "45", label: "Net 45 days" },
  { value: "60", label: "Net 60 days" },
  { value: "90", label: "Net 90 days" },
];

const TEMPLATE_IDS = [
  "classic",
  "executive",
  "modern",
  "creative",
];

const DEFAULT_BUSINESS = {
  businessName: "",
  tagline: "",
  logoUrl: "",
  email: "",
  phone: "",
  website: "",
  address: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
  gstin: "",
  pan: "",

  accountHolder: "",
  bankName: "",
  accountNumber: "",
  ifscCode: "",
  upiId: "",

  invoicePrefix: "INV",
  defaultTemplate: "classic",
  defaultPaymentTerms: 30,
  defaultTaxRate: 0,
  defaultNotes: "",
  defaultTerms: "",
};

const BUSINESS_FIELDS = [
  "businessName",
  "tagline",
  "logoUrl",
  "email",
  "phone",
  "website",
  "address",
  "city",
  "state",
  "postalCode",
  "country",
  "gstin",
  "pan",
];

const BANKING_FIELDS = [
  "accountHolder",
  "bankName",
  "accountNumber",
  "ifscCode",
  "upiId",
];

const INVOICE_FIELDS = [
  "invoicePrefix",
  "defaultTemplate",
  "defaultPaymentTerms",
  "defaultTaxRate",
  "defaultNotes",
  "defaultTerms",
];

const MAX_LOGO_SIZE = 1024 * 1024;

/* =========================================
   RESPONSE AND VALIDATION HELPERS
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

function normalizeBusiness(payload) {
  const business =
    payload?.business ?? payload;

  if (
    !business ||
    typeof business !== "object" ||
    Array.isArray(business)
  ) {
    throw new Error(
      "Invalid business profile response."
    );
  }

  const normalized = {
    ...DEFAULT_BUSINESS,
  };

  for (
    const key of Object.keys(DEFAULT_BUSINESS)
  ) {
    if (business[key] != null) {
      normalized[key] = business[key];
    }
  }

  normalized.businessName =
    business.businessName ||
    business.name ||
    "";

  normalized.defaultPaymentTerms =
    Number(
      normalized.defaultPaymentTerms
    );

  normalized.defaultTaxRate =
    Number(normalized.defaultTaxRate);

  if (
    !TEMPLATE_IDS.includes(
      normalized.defaultTemplate
    )
  ) {
    normalized.defaultTemplate =
      "classic";
  }

  return normalized;
}

function pickFields(object, fields) {
  return Object.fromEntries(
    fields.map((field) => [
      field,
      object[field],
    ])
  );
}

function hasChanges(
  current,
  original,
  fields
) {
  return fields.some(
    (field) =>
      current[field] !== original[field]
  );
}

function trimFields(object) {
  return Object.fromEntries(
    Object.entries(object).map(
      ([key, value]) => [
        key,
        typeof value === "string"
          ? value.trim()
          : value,
      ]
    )
  );
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    value
  );
}

function validWebsite(value) {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" ||
      url.protocol === "http:"
    );
  } catch {
    return false;
  }
}

function validateBusiness(form) {
  const errors = {};

  if (
    !form.businessName.trim() ||
    form.businessName.trim().length < 2
  ) {
    errors.businessName =
      "Enter a valid business name.";
  }

  if (form.businessName.length > 120) {
    errors.businessName =
      "Business name cannot exceed 120 characters.";
  }

  if (form.tagline.length > 150) {
    errors.tagline =
      "Tagline cannot exceed 150 characters.";
  }

  if (
    form.email &&
    !validEmail(form.email.trim())
  ) {
    errors.email =
      "Enter a valid email address.";
  }

  if (
    form.phone &&
    !/^[+\d\s()-]{7,20}$/.test(
      form.phone
    )
  ) {
    errors.phone =
      "Enter a valid phone number.";
  }

  if (
    form.website &&
    !validWebsite(form.website.trim())
  ) {
    errors.website =
      "Enter a complete HTTP or HTTPS URL.";
  }

  if (
    form.postalCode &&
    !/^\d{6}$/.test(
      form.postalCode.trim()
    )
  ) {
    errors.postalCode =
      "Enter a valid six-digit PIN code.";
  }

  if (
    form.gstin &&
    !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(
      form.gstin.trim().toUpperCase()
    )
  ) {
    errors.gstin =
      "Enter a correctly formatted 15-character GSTIN.";
  }

  if (
    form.pan &&
    !/^[A-Z]{5}\d{4}[A-Z]$/.test(
      form.pan.trim().toUpperCase()
    )
  ) {
    errors.pan =
      "Enter a correctly formatted PAN.";
  }

  if (form.address.length > 500) {
    errors.address =
      "Address cannot exceed 500 characters.";
  }

  return errors;
}

function validateBanking(form) {
  const errors = {};

  const hasBankDetails = [
    form.accountHolder,
    form.bankName,
    form.accountNumber,
    form.ifscCode,
  ].some(
    (value) => value.trim()
  );

  if (hasBankDetails) {
    if (!form.accountHolder.trim()) {
      errors.accountHolder =
        "Enter the account holder name.";
    }

    if (!form.bankName.trim()) {
      errors.bankName =
        "Enter the bank name.";
    }

    if (
      !/^\d{6,20}$/.test(
        form.accountNumber.trim()
      )
    ) {
      errors.accountNumber =
        "Enter a valid bank account number.";
    }

    if (
      !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(
        form.ifscCode.trim().toUpperCase()
      )
    ) {
      errors.ifscCode =
        "Enter a correctly formatted IFSC code.";
    }
  }

  if (
    form.upiId &&
    !/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(
      form.upiId.trim()
    )
  ) {
    errors.upiId =
      "Enter a valid UPI ID.";
  }

  return errors;
}

function validateInvoicePreferences(form) {
  const errors = {};

  if (
    !/^[A-Z0-9-]{1,12}$/.test(
      form.invoicePrefix
        .trim()
        .toUpperCase()
    )
  ) {
    errors.invoicePrefix =
      "Use 1–12 letters, numbers or hyphens.";
  }

  if (
    !TEMPLATE_IDS.includes(
      form.defaultTemplate
    )
  ) {
    errors.defaultTemplate =
      "Select a valid invoice template.";
  }

  if (
    !PAYMENT_TERMS.some(
      (option) =>
        Number(option.value) ===
        Number(form.defaultPaymentTerms)
    )
  ) {
    errors.defaultPaymentTerms =
      "Select valid payment terms.";
  }

  if (
    !Number.isInteger(
      form.defaultTaxRate
    ) ||
    form.defaultTaxRate < 0 ||
    form.defaultTaxRate > 10000
  ) {
    errors.defaultTaxRate =
      "Enter a tax rate between 0% and 100%.";
  }

  if (form.defaultNotes.length > 1000) {
    errors.defaultNotes =
      "Notes cannot exceed 1000 characters.";
  }

  if (form.defaultTerms.length > 2000) {
    errors.defaultTerms =
      "Terms cannot exceed 2000 characters.";
  }

  return errors;
}

function validatePassword(form) {
  const errors = {};

  if (!form.currentPassword) {
    errors.currentPassword =
      "Enter your current password.";
  }

  if (
    form.newPassword.length < 8 ||
    !/[A-Z]/.test(form.newPassword) ||
    !/[a-z]/.test(form.newPassword) ||
    !/\d/.test(form.newPassword)
  ) {
    errors.newPassword =
      "Use at least 8 characters, including uppercase, lowercase and a number.";
  }

  if (
    new TextEncoder().encode(
      form.newPassword
    ).length > 72
  ) {
    errors.newPassword =
      "Password cannot exceed 72 UTF-8 bytes.";
  }

  if (
    form.newPassword &&
    form.newPassword ===
      form.currentPassword
  ) {
    errors.newPassword =
      "Choose a password different from your current password.";
  }

  if (
    form.confirmPassword !==
    form.newPassword
  ) {
    errors.confirmPassword =
      "Passwords do not match.";
  }

  return errors;
}

/* =========================================
   SETTINGS DATA HOOK
========================================= */

function useSettingsData() {
  const [business, setBusiness] =
    useState({ ...DEFAULT_BUSINESS });

  const [original, setOriginal] =
    useState({ ...DEFAULT_BUSINESS });

  const [user, setUser] =
    useState(
      authStorage.getUser() || null
    );

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [accountError, setAccountError] =
    useState("");

  const requestRef = useRef(0);

  async function load() {
    const requestId =
      ++requestRef.current;

    setLoading(true);
    setError("");
    setAccountError("");

    try {
      const results =
        await Promise.allSettled([
          businessAPI.get(),
          authAPI.getMe(),
        ]);

      if (
        requestId !== requestRef.current
      ) {
        return;
      }

      const [
        businessResult,
        userResult,
      ] = results;

      if (
        businessResult.status ===
        "fulfilled"
      ) {
        try {
          const normalized =
            normalizeBusiness(
              unwrapResponse(
                businessResult.value
              )
            );

          setBusiness(normalized);
          setOriginal(normalized);

        } catch (requestError) {
          setError(
            getError(requestError)
          );
        }
      } else {
        setError(
          getError(
            businessResult.reason
          )
        );
      }

      if (
        userResult.status ===
        "fulfilled"
      ) {
        try {
          const payload =
            unwrapResponse(
              userResult.value
            );

          const account =
            payload?.user ?? payload;

          if (
            !account ||
            typeof account !== "object" ||
            !account.email
          ) {
            throw new Error(
              "Invalid account information."
            );
          }

          setUser(account);
          authStorage.setUser(account);

        } catch (requestError) {
          setAccountError(
            getError(requestError)
          );
        }
      } else {
        setAccountError(
          getError(userResult.reason)
        );
      }

    } finally {
      if (
        requestId === requestRef.current
      ) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    load();

    return () => {
      requestRef.current += 1;
    };
  }, []);

  function updateField(field, value) {
    setBusiness((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function restoreFields(fields) {
    setBusiness((previous) => ({
      ...previous,
      ...pickFields(original, fields),
    }));
  }

  function applySavedBusiness(
    saved,
    fields
  ) {
    const savedFields =
      pickFields(saved, fields);

    setOriginal((previous) => ({
      ...previous,
      ...savedFields,
    }));

    setBusiness((previous) => ({
      ...previous,
      ...savedFields,
    }));
  }

  return {
    business,
    original,
    user,
    loading,
    error,
    accountError,
    load,
    updateField,
    restoreFields,
    applySavedBusiness,
  };
}

/* =========================================
   SETTINGS NAVIGATION
========================================= */

function SettingsNavigation({
  activeTab,
  onChange,
  dirtyTabs,
  disabled,
}) {
  return (
    <nav
      aria-label="Settings sections"
      className="
        flex flex-col gap-2
      "
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;

        const active =
          activeTab === tab.id;

        return (
          <button
            key={tab.id}
            type="button"
            disabled={disabled}
            aria-current={
              active ? "page" : undefined
            }
            onClick={() =>
              onChange(tab.id)
            }
            className={[
              "flex items-start gap-3",
              "w-full p-4 rounded-lg",
              "border text-left",
              "transition-colors",
              active
                ? "bg-[var(--accent-soft)] border-[var(--terracotta)]"
                : "bg-[var(--bg-secondary)] border-[var(--border)] hover:border-[var(--border-light)]",
            ].join(" ")}
          >
            <Icon
              size={20}
              strokeWidth={1.7}
              className={
                active
                  ? "text-[var(--accent-text)] shrink-0"
                  : "text-muted shrink-0"
              }
            />

            <div className="min-w-0 flex-1">
              <div className="
                flex items-center
                justify-between gap-2
              ">
                <p className="
                  text-sm font-medium
                ">
                  {tab.label}
                </p>

                {dirtyTabs[tab.id] && (
                  <span
                    title="Unsaved changes"
                    aria-label="Unsaved changes"
                    className="
                      w-2 h-2 rounded-full
                      bg-[var(--warning)]
                      shrink-0
                    "
                  />
                )}
              </div>

              <p className="
                text-[11px] text-muted
                leading-relaxed mt-1
              ">
                {tab.description}
              </p>
            </div>
          </button>
        );
      })}
    </nav>
  );
}

/* =========================================
   SECTION HEADER
========================================= */

function SectionHeading({
  icon: Icon,
  title,
  description,
}) {
  return (
    <div className="
      flex items-start gap-3 mb-5
    ">
      <div className="
        w-10 h-10 rounded-lg
        bg-[var(--accent-soft)]
        text-[var(--accent-text)]
        flex items-center justify-center
        shrink-0
      ">
        <Icon
          size={20}
          strokeWidth={1.7}
        />
      </div>

      <div>
        <h3 className="
          font-editorial text-2xl
        ">
          {title}
        </h3>

        {description && (
          <p className="
            text-xs text-muted mt-1
            leading-relaxed
          ">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

/* =========================================
   SAVE AND DISCARD CONTROLS
========================================= */

function SaveBar({
  dirty,
  saving,
  onSave,
  onDiscard,
  disabled,
}) {
  return (
    <div className="
      flex flex-wrap items-center
      justify-between gap-4
      p-4 rounded-xl
      border border-[var(--border)]
      bg-[var(--bg-secondary)]
    ">
      <div className="
        flex items-center gap-2
      ">
        {dirty ? (
          <>
            <span className="
              w-2 h-2 rounded-full
              bg-[var(--warning)]
            "/>

            <span className="
              text-xs text-muted
            ">
              You have unsaved changes
            </span>
          </>
        ) : (
          <>
            <CheckCircle2
              size={16}
              className="
                text-[var(--success)]
              "
            />

            <span className="
              text-xs text-muted
            ">
              All changes saved
            </span>
          </>
        )}
      </div>

      <div className="
        flex flex-wrap gap-3
      ">
        <Button
          variant="secondary"
          disabled={
            !dirty ||
            saving ||
            disabled
          }
          onClick={onDiscard}
        >
          Discard
        </Button>

        <Button
          icon={Save}
          loading={saving}
          disabled={
            !dirty || disabled
          }
          onClick={onSave}
        >
          Save changes
        </Button>
      </div>
    </div>
  );
}

/* =========================================
   LOGO UPLOAD
========================================= */

function LogoUpload({
  value,
  onChange,
  disabled,
}) {
  const inputRef = useRef(null);

  const mountedRef = useRef(true);

  const readerRef = useRef(null);

  const [error, setError] =
    useState("");

  const [processing, setProcessing] =
    useState(false);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      if (
        readerRef.current?.readyState ===
        FileReader.LOADING
      ) {
        readerRef.current.abort();
      }
    };
  }, []);

  function handleFile(event) {
    const file =
      event.target.files?.[0];

    event.target.value = "";

    if (!file || disabled) {
      return;
    }

    setError("");

    if (
      ![
        "image/png",
        "image/jpeg",
      ].includes(file.type)
    ) {
      setError(
        "Choose a PNG or JPEG image."
      );

      return;
    }

    if (file.size > MAX_LOGO_SIZE) {
      setError(
        "Logo size cannot exceed 1 MB."
      );

      return;
    }

    setProcessing(true);

    const reader = new FileReader();

    readerRef.current = reader;

    reader.onload = () => {
      const image = new Image();

      image.onload = () => {
        if (!mountedRef.current) {
          return;
        }

        if (
          image.naturalWidth > 4096 ||
          image.naturalHeight > 4096
        ) {
          setError(
            "Logo dimensions cannot exceed 4096 × 4096 pixels."
          );

          setProcessing(false);

          return;
        }

        try {
          const scale = Math.min(
            1,
            600 / Math.max(
              image.naturalWidth,
              image.naturalHeight
            )
          );

          const canvas =
            document.createElement(
              "canvas"
            );

          canvas.width = Math.max(
            1,
            Math.round(
              image.naturalWidth * scale
            )
          );

          canvas.height = Math.max(
            1,
            Math.round(
              image.naturalHeight * scale
            )
          );

          const context =
            canvas.getContext("2d");

          if (!context) {
            throw new Error(
              "Image processing unavailable."
            );
          }

          context.drawImage(
            image,
            0,
            0,
            canvas.width,
            canvas.height
          );

          const dataUrl =
            canvas.toDataURL(
              file.type,
              0.9
            );

          if (
            dataUrl.length >
            1400000
          ) {
            throw new Error(
              "Processed logo is too large."
            );
          }

          onChange(dataUrl);

        } catch (imageError) {
          setError(
            imageError.message ||
              "Unable to process logo."
          );

        } finally {
          setProcessing(false);
        }
      };

      image.onerror = () => {
        if (mountedRef.current) {
          setError(
            "The selected image could not be decoded."
          );

          setProcessing(false);
        }
      };

      image.src = String(
        reader.result
      );
    };

    reader.onerror = () => {
      if (mountedRef.current) {
        setError(
          "Unable to read the selected image."
        );

        setProcessing(false);
      }
    };

    reader.readAsDataURL(file);
  }

  return (
    <div>
      <div className="
        flex flex-wrap items-center
        gap-5 p-5 rounded-xl
        border border-[var(--border)]
        bg-[var(--bg-primary)]
      ">
        <div className="
          w-28 h-28 rounded-xl
          border border-[var(--border-light)]
          bg-[var(--cream)]
          flex items-center justify-center
          overflow-hidden shrink-0
        ">
          {value ? (
            <img
              src={value}
              alt="Business logo"
              className="
                w-full h-full
                object-contain p-3
              "
            />
          ) : (
            <ImagePlus
              size={32}
              strokeWidth={1.3}
              className="
                text-[var(--muted-grey)]
              "
            />
          )}
        </div>

        <div className="flex-1 min-w-[180px]">
          <h4 className="
            text-sm font-medium
          ">
            Company logo
          </h4>

          <p className="
            text-xs text-muted
            leading-relaxed mt-2
          ">
            Your logo will appear on
            newly generated invoices.
            Use a PNG or JPEG image
            up to 1 MB.
          </p>

          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg"
            className="hidden"
            disabled={
              disabled || processing
            }
            onChange={handleFile}
          />

          <div className="
            flex flex-wrap gap-2 mt-4
          ">
            <Button
              variant="secondary"
              icon={Upload}
              loading={processing}
              disabled={disabled}
              onClick={() =>
                inputRef.current?.click()
              }
            >
              {value
                ? "Replace logo"
                : "Upload logo"}
            </Button>

            {value && (
              <Button
                variant="ghost"
                icon={Trash2}
                disabled={
                  disabled || processing
                }
                onClick={() => {
                  onChange("");
                  setError("");
                }}
              >
                Remove
              </Button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <p className="form-error mt-2">
          {error}
        </p>
      )}
    </div>
  );
}

/* =========================================
   BUSINESS PROFILE TAB
========================================= */

function BusinessProfile({
  form,
  errors,
  onChange,
  disabled,
}) {
  function field(name) {
    return {
      value: form[name] ?? "",
      error: errors[name],
      disabled,
      onChange: (event) =>
        onChange(
          name,
          event.target.value
        ),
    };
  }

  return (
    <div className="space-y-5">
      <Panel>
        <SectionHeading
          icon={Building2}
          title="Business identity"
          description="Information used to identify your business on invoices."
        />

        <LogoUpload
          value={form.logoUrl}
          disabled={disabled}
          onChange={(value) =>
            onChange("logoUrl", value)
          }
        />

        <div className="
          form-grid mt-6
        ">
          <Input
            label="Business name"
            placeholder="Your company name"
            required
            maxLength={120}
            {...field("businessName")}
          />

          <Input
            label="Business tagline"
            placeholder="Your business in a few words"
            maxLength={150}
            {...field("tagline")}
          />

          <Input
            label="Business email"
            type="email"
            placeholder="billing@example.com"
            maxLength={254}
            {...field("email")}
          />

          <Input
            label="Phone number"
            type="tel"
            placeholder="+91 98765 43210"
            maxLength={20}
            {...field("phone")}
          />
        </div>

        <div className="mt-4">
          <Input
            label="Business website"
            type="url"
            placeholder="https://yourbusiness.com"
            maxLength={300}
            {...field("website")}
          />
        </div>
      </Panel>

      <Panel>
        <SectionHeading
          icon={MapPin}
          title="Billing address"
          description="Your registered or operating business address."
        />

        <Textarea
          label="Street address"
          placeholder="Building, street and locality"
          rows={3}
          maxLength={500}
          {...field("address")}
        />

        <div className="
          form-grid mt-4
        ">
          <Input
            label="City"
            placeholder="Noida"
            maxLength={100}
            {...field("city")}
          />

          <Select
            label="State / Union territory"
            placeholder="Select state"
            options={INDIAN_STATES}
            {...field("state")}
          />

          <Input
            label="PIN code"
            placeholder="201301"
            inputMode="numeric"
            maxLength={6}
            {...field("postalCode")}
          />

          <Input
            label="Country"
            value="India"
            readOnly
          />
        </div>
      </Panel>

      <Panel>
        <SectionHeading
          icon={ReceiptText}
          title="Tax information"
          description="Optional tax identification details for your business."
        />

        <div className="form-grid">
          <Input
            label="GSTIN"
            placeholder="15-character GSTIN"
            value={form.gstin}
            error={errors.gstin}
            disabled={disabled}
            maxLength={15}
            onChange={(event) =>
              onChange(
                "gstin",
                event.target.value
                  .toUpperCase()
              )
            }
          />

          <Input
            label="PAN"
            placeholder="ABCDE1234F"
            value={form.pan}
            error={errors.pan}
            disabled={disabled}
            maxLength={10}
            onChange={(event) =>
              onChange(
                "pan",
                event.target.value
                  .toUpperCase()
              )
            }
          />
        </div>

        <div className="
          flex items-start gap-3
          mt-5 p-4 rounded-lg
          bg-[var(--bg-primary)]
          border border-[var(--border)]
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
            GSTIN and PAN are optional.
            BillBuddy checks their format,
            but does not verify government
            registration or guarantee
            statutory GST compliance.
          </p>
        </div>
      </Panel>
    </div>
  );
}

/* =========================================
   BANKING AND PAYMENTS TAB
========================================= */

function BankingSettings({
  form,
  errors,
  onChange,
  disabled,
}) {
  const [showAccount, setShowAccount] =
    useState(false);

  function field(name) {
    return {
      value: form[name] ?? "",
      error: errors[name],
      disabled,
      onChange: (event) =>
        onChange(
          name,
          event.target.value
        ),
    };
  }

  return (
    <div className="space-y-5">
      <Panel>
        <SectionHeading
          icon={Landmark}
          title="Bank account details"
          description="Provide payment instructions for your customers."
        />

        <div className="form-grid">
          <Input
            label="Account holder name"
            placeholder="Registered account name"
            maxLength={120}
            {...field("accountHolder")}
          />

          <Input
            label="Bank name"
            placeholder="Your bank"
            maxLength={100}
            {...field("bankName")}
          />

          <div className="relative">
            <Input
              label="Account number"
              type={
                showAccount
                  ? "text"
                  : "password"
              }
              inputMode="numeric"
              placeholder="Bank account number"
              maxLength={20}
              autoComplete="off"
              className="!pr-12"
              {...field("accountNumber")}
            />

            <button
              type="button"
              aria-label={
                showAccount
                  ? "Hide account number"
                  : "Show account number"
              }
              className="
                absolute right-3 top-[36px]
                text-muted
                hover:text-[var(--cream)]
              "
              onClick={() =>
                setShowAccount(
                  (previous) => !previous
                )
              }
            >
              {showAccount ? (
                <EyeOff size={18} />
              ) : (
                <Eye size={18} />
              )}
            </button>
          </div>

          <Input
            label="IFSC code"
            placeholder="ABCD0123456"
            value={form.ifscCode}
            error={errors.ifscCode}
            disabled={disabled}
            maxLength={11}
            onChange={(event) =>
              onChange(
                "ifscCode",
                event.target.value
                  .toUpperCase()
              )
            }
          />
        </div>
      </Panel>

      <Panel>
        <SectionHeading
          icon={ReceiptText}
          title="UPI payments"
          description="Allow customers to pay using your UPI address."
        />

        <Input
          label="UPI ID"
          placeholder="yourbusiness@bank"
          maxLength={100}
          {...field("upiId")}
        />

        <div className="
          p-4 rounded-lg mt-5
          border border-[var(--border)]
          bg-[var(--bg-primary)]
        ">
          <p className="
            text-xs text-muted
            leading-relaxed
          ">
            Your UPI ID and bank details
            can appear as payment
            instructions on newly issued
            invoices. BillBuddy does not
            access your bank account or
            process payments directly.
          </p>
        </div>
      </Panel>

      <Alert
        type="info"
        title="Payment information"
      >
        Only enter receiving-account
        information. Never enter your
        UPI PIN, card PIN, banking
        password or OTP.
      </Alert>
    </div>
  );
}

/* =========================================
   INVOICE PREFERENCES TAB
========================================= */

function InvoicePreferences({
  form,
  errors,
  onChange,
  disabled,
}) {
  const year =
    new Date().getFullYear();

  const prefix =
    form.invoicePrefix.trim() ||
    "INV";

  return (
    <div className="space-y-5">
      <Panel>
        <SectionHeading
          icon={SettingsIcon}
          title="Invoice defaults"
          description="Configure the starting values for new invoices."
        />

        <div className="form-grid">
          <Input
            label="Invoice prefix"
            placeholder="INV"
            value={form.invoicePrefix}
            error={errors.invoicePrefix}
            disabled={disabled}
            maxLength={12}
            onChange={(event) =>
              onChange(
                "invoicePrefix",
                event.target.value
                  .toUpperCase()
              )
            }
          />

          <Select
            label="Default payment terms"
            value={String(
              form.defaultPaymentTerms
            )}
            error={
              errors.defaultPaymentTerms
            }
            disabled={disabled}
            options={PAYMENT_TERMS}
            onChange={(event) =>
              onChange(
                "defaultPaymentTerms",
                Number(event.target.value)
              )
            }
          />

          <Input
            label="Default currency"
            value="INR — Indian Rupee"
            readOnly
          />

          <Input
            label="Default tax rate (%)"
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={
              form.defaultTaxRate === ""
                ? ""
                : form.defaultTaxRate / 100
            }
            error={errors.defaultTaxRate}
            disabled={disabled}
            onChange={(event) => {
              const value =
                event.target.value;

              onChange(
                "defaultTaxRate",
                value === ""
                  ? ""
                  : Math.round(
                      Number(value) * 100
                    )
              );
            }}
          />
        </div>

        <div className="
          p-4 rounded-lg mt-5
          border border-[var(--border)]
          bg-[var(--bg-primary)]
        ">
          <p className="eyebrow">
            Invoice number example
          </p>

          <p className="
            text-xl font-semibold
            tabular-nums mt-2
            text-[var(--accent-text)]
          ">
            {prefix}-{year}-001
          </p>

          <p className="
            text-xs text-muted mt-2
          ">
            Actual invoice numbers are
            assigned by the server when
            an invoice is issued.
          </p>
        </div>
      </Panel>

      <Panel>
        <SectionHeading
          icon={ReceiptText}
          title="Default invoice template"
          description="Choose the appearance of newly created invoices."
        />

        <TemplateSelector
          value={form.defaultTemplate}
          disabled={disabled}
          onChange={(value) =>
            onChange(
              "defaultTemplate",
              value
            )
          }
        />

        {errors.defaultTemplate && (
          <p className="form-error mt-2">
            {errors.defaultTemplate}
          </p>
        )}

        <p className="
          text-xs text-muted
          leading-relaxed mt-4
        ">
          You can choose a different
          template for each draft invoice.
          Changing this default does not
          modify previously issued invoices.
        </p>
      </Panel>

      <Panel>
        <SectionHeading
          icon={ReceiptText}
          title="Default notes and terms"
          description="Save frequently used invoice text."
        />

        <div className="space-y-5">
          <Textarea
            label="Default customer notes"
            placeholder="Thank you for your business."
            rows={4}
            maxLength={1000}
            value={form.defaultNotes}
            error={errors.defaultNotes}
            disabled={disabled}
            onChange={(event) =>
              onChange(
                "defaultNotes",
                event.target.value
              )
            }
          />

          <Textarea
            label="Default terms and conditions"
            placeholder="Enter your standard payment terms..."
            rows={5}
            maxLength={2000}
            value={form.defaultTerms}
            error={errors.defaultTerms}
            disabled={disabled}
            onChange={(event) =>
              onChange(
                "defaultTerms",
                event.target.value
              )
            }
          />
        </div>
      </Panel>
    </div>
  );
}

/* =========================================
   PASSWORD INPUT
========================================= */

function PasswordInput({
  label,
  value,
  onChange,
  error,
  disabled,
  autoComplete,
}) {
  const [visible, setVisible] =
    useState(false);

  return (
    <div className="relative">
      <Input
        label={label}
        type={
          visible ? "text" : "password"
        }
        value={value}
        onChange={onChange}
        error={error}
        disabled={disabled}
        autoComplete={autoComplete}
        className="!pr-12"
        required
      />

      <button
        type="button"
        aria-label={
          visible
            ? `Hide ${label}`
            : `Show ${label}`
        }
        className="
          absolute right-3 top-[36px]
          text-muted
          hover:text-[var(--cream)]
        "
        onClick={() =>
          setVisible(
            (previous) => !previous
          )
        }
      >
        {visible ? (
          <EyeOff size={18} />
        ) : (
          <Eye size={18} />
        )}
      </button>
    </div>
  );
}

/* =========================================
   PASSWORD REQUIREMENTS
========================================= */

function PasswordRequirements({
  password,
}) {
  const requirements = [
    {
      label: "At least 8 characters",
      valid: password.length >= 8,
    },
    {
      label: "One uppercase letter",
      valid: /[A-Z]/.test(password),
    },
    {
      label: "One lowercase letter",
      valid: /[a-z]/.test(password),
    },
    {
      label: "One number",
      valid: /\d/.test(password),
    },
  ];

  const passed = requirements.filter(
    (item) => item.valid
  ).length;

  return (
    <div className="
      p-4 rounded-lg
      border border-[var(--border)]
      bg-[var(--bg-primary)]
    ">
      <div className="
        grid grid-cols-4 gap-1.5 mb-4
      ">
        {requirements.map(
          (item, index) => (
            <div
              key={item.label}
              className="
                h-1.5 rounded-full
                transition-colors
              "
              style={{
                background:
                  index < passed
                    ? passed === 4
                      ? "var(--success)"
                      : "var(--terracotta)"
                    : "var(--border)",
              }}
            />
          )
        )}
      </div>

      <div className="
        grid grid-cols-1
        sm:grid-cols-2 gap-3
      ">
        {requirements.map((item) => (
          <div
            key={item.label}
            className="
              flex items-center gap-2
            "
          >
            <CheckCircle2
              size={15}
              className={
                item.valid
                  ? "text-[var(--success)]"
                  : "text-muted"
              }
            />

            <span className="
              text-xs text-muted
            ">
              {item.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* =========================================
   ACCOUNT AND SECURITY TAB
========================================= */

function AccountSettings({
  user,
  accountError,
}) {
  const [form, setForm] =
    useState({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });

  const [errors, setErrors] =
    useState({});

  const [saving, setSaving] =
    useState(false);

  const [notification, setNotification] =
    useState(null);

  const lockRef = useRef(false);

  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  const name =
    user?.name ||
    user?.fullName ||
    "BillBuddy user";

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) =>
      part.charAt(0).toUpperCase()
    )
    .join("");

  function updateField(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));

    setNotification(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (lockRef.current) {
      return;
    }

    const validationErrors =
      validatePassword(form);

    setErrors(validationErrors);

    if (
      Object.keys(validationErrors).length
    ) {
      return;
    }

    lockRef.current = true;

    setSaving(true);
    setNotification(null);

    try {
      const response =
        await authAPI.changePassword({
          currentPassword:
            form.currentPassword,

          newPassword:
            form.newPassword,
        });

      const payload =
        unwrapResponse(response);

      if (
        typeof payload?.token ===
          "string" &&
        payload.token.trim()
      ) {
        authStorage.setToken(
          payload.token
        );
      }

      if (!mountedRef.current) {
        return;
      }

      setForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });

      setErrors({});

      setNotification({
        type: "success",
        message:
          "Your password has been changed successfully.",
      });

    } catch (requestError) {
      if (!mountedRef.current) {
        return;
      }

      setNotification({
        type: "error",
        message:
          getError(requestError),
      });

    } finally {
      lockRef.current = false;

      if (mountedRef.current) {
        setSaving(false);
      }
    }
  }

  return (
    <div className="space-y-5">
      {accountError && (
        <Alert
          type="warning"
          title="Account information unavailable"
        >
          {accountError}
        </Alert>
      )}

      <Panel>
        <SectionHeading
          icon={UserRound}
          title="Personal information"
          description="Your registered BillBuddy account."
        />

        <div className="
          flex flex-wrap items-center
          gap-4 p-5 rounded-xl
          border border-[var(--border)]
          bg-[var(--bg-primary)]
        ">
          <div className="
            w-16 h-16 rounded-full
            bg-[var(--accent-soft)]
            text-[var(--accent-text)]
            flex items-center
            justify-center
            text-xl font-semibold
          ">
            {initials || "BB"}
          </div>

          <div>
            <h3 className="
              text-lg font-medium
            ">
              {name}
            </h3>

            <p className="
              text-xs text-muted mt-1
              flex items-center gap-2
            ">
              <Mail size={13} />

              {
                user?.email ||
                "Email unavailable"
              }
            </p>
          </div>
        </div>

        <div className="
          form-grid mt-5
        ">
          <Input
            label="Full name"
            value={
              user?.name ||
              user?.fullName ||
              ""
            }
            readOnly
          />

          <Input
            label="Email address"
            value={user?.email || ""}
            readOnly
          />
        </div>

        <p className="
          text-xs text-muted mt-4
        ">
          Account name and login email
          are read-only in this version.
          Business contact information
          can be updated separately.
        </p>
      </Panel>

      <Panel>
        <SectionHeading
          icon={LockKeyhole}
          title="Change password"
          description="Update your password to keep your account secure."
        />

        <form
          className="space-y-5"
          onSubmit={handleSubmit}
          noValidate
        >
          {notification && (
            <Alert
              type={notification.type}
              onClose={() =>
                setNotification(null)
              }
            >
              {notification.message}
            </Alert>
          )}

          <PasswordInput
            label="Current password"
            value={form.currentPassword}
            error={errors.currentPassword}
            disabled={saving}
            autoComplete="current-password"
            onChange={(event) =>
              updateField(
                "currentPassword",
                event.target.value
              )
            }
          />

          <PasswordInput
            label="New password"
            value={form.newPassword}
            error={errors.newPassword}
            disabled={saving}
            autoComplete="new-password"
            onChange={(event) =>
              updateField(
                "newPassword",
                event.target.value
              )
            }
          />

          {form.newPassword && (
            <PasswordRequirements
              password={form.newPassword}
            />
          )}

          <PasswordInput
            label="Confirm new password"
            value={form.confirmPassword}
            error={errors.confirmPassword}
            disabled={saving}
            autoComplete="new-password"
            onChange={(event) =>
              updateField(
                "confirmPassword",
                event.target.value
              )
            }
          />

          <div className="
            flex justify-end
            pt-5 border-t
            border-[var(--border)]
          ">
            <Button
              type="submit"
              icon={ShieldCheck}
              loading={saving}
              disabled={
                !form.currentPassword ||
                !form.newPassword ||
                !form.confirmPassword
              }
            >
              Update password
            </Button>
          </div>
        </form>
      </Panel>

      <Panel>
        <SectionHeading
          icon={ShieldCheck}
          title="Account security"
          description="Protect access to your financial workspace."
        />

        <div className="space-y-3">
          {[
            "Use a unique password for BillBuddy.",
            "Never share your password or authentication token.",
            "Sign out when using a shared computer.",
            "Review invoice and payment details before saving.",
          ].map((item) => (
            <div
              key={item}
              className="
                flex items-start gap-3
              "
            >
              <ShieldCheck
                size={16}
                className="
                  text-[var(--success)]
                  shrink-0
                "
              />

              <p className="
                text-xs text-secondary
                leading-relaxed
              ">
                {item}
              </p>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

/* =========================================
   MAIN SETTINGS PAGE
========================================= */

export default function Settings() {
  const {
    business,
    original,
    user,
    loading,
    error,
    accountError,
    load,
    updateField,
    restoreFields,
    applySavedBusiness,
  } = useSettingsData();

  const [activeTab, setActiveTab] =
    useState("business");

  const [errors, setErrors] =
    useState({});

  const [saving, setSaving] =
    useState(false);

  const [notification, setNotification] =
    useState(null);

  const saveLockRef =
    useRef(false);

  const mountedRef =
    useRef(true);

  const dirtyTabs = {
    business: hasChanges(
      business,
      original,
      BUSINESS_FIELDS
    ),

    banking: hasChanges(
      business,
      original,
      BANKING_FIELDS
    ),

    invoices: hasChanges(
      business,
      original,
      INVOICE_FIELDS
    ),

    account: false,
  };

  const anyDirty =
    Object.values(dirtyTabs).some(
      Boolean
    );

  const fieldsByTab = {
    business: BUSINESS_FIELDS,
    banking: BANKING_FIELDS,
    invoices: INVOICE_FIELDS,
  };

  /* =========================================
     PAGE LIFECYCLE
  ========================================= */

  useEffect(() => {
    mountedRef.current = true;

    const previousTitle =
      document.title;

    document.title =
      "Settings — BillBuddy";

    return () => {
      mountedRef.current = false;

      document.title =
        previousTitle;
    };
  }, []);

  /* =========================================
     UNSAVED CHANGES WARNING
  ========================================= */

  useEffect(() => {
    if (!anyDirty) {
      return;
    }

    function handleBeforeUnload(event) {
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
  }, [anyDirty]);

  /* =========================================
     FIELD UPDATES
  ========================================= */

  function handleFieldChange(
    field,
    value
  ) {
    updateField(field, value);

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));

    setNotification(null);
  }

  function handleTabChange(tab) {
    if (saving) {
      return;
    }

    setActiveTab(tab);
    setErrors({});
    setNotification(null);
  }

  function handleDiscard() {
    const fields =
      fieldsByTab[activeTab];

    if (!fields || saving) {
      return;
    }

    restoreFields(fields);

    setErrors({});
    setNotification(null);
  }

  /* =========================================
     SAVE SETTINGS
  ========================================= */

  async function handleSave() {
    if (
      saveLockRef.current ||
      error ||
      !dirtyTabs[activeTab]
    ) {
      return;
    }

    const fields =
      fieldsByTab[activeTab];

    if (!fields) {
      return;
    }

    let validationErrors = {};

    switch (activeTab) {
      case "business":
        validationErrors =
          validateBusiness(business);
        break;

      case "banking":
        validationErrors =
          validateBanking(business);
        break;

      case "invoices":
        validationErrors =
          validateInvoicePreferences(
            business
          );
        break;

      default:
        return;
    }

    setErrors(validationErrors);

    if (
      Object.keys(validationErrors).length
    ) {
      setNotification({
        type: "error",
        title: "Review your information",
        message:
          "Correct the highlighted fields before saving.",
      });

      return;
    }

    saveLockRef.current = true;

    setSaving(true);
    setNotification(null);

    try {
      const sectionValues =
        trimFields(
          pickFields(
            business,
            fields
          )
        );

      /*
        PUT /business receives the complete
        business profile.

        Other unsaved tabs are excluded by
        using the last saved values.
      */

      const payload = {
        ...original,
        ...sectionValues,
      };

      payload.gstin =
        payload.gstin.toUpperCase();

      payload.pan =
        payload.pan.toUpperCase();

      payload.ifscCode =
        payload.ifscCode.toUpperCase();

      payload.invoicePrefix =
        payload.invoicePrefix.toUpperCase();

      payload.defaultTaxRate =
        Number(payload.defaultTaxRate);

      payload.defaultPaymentTerms =
        Number(
          payload.defaultPaymentTerms
        );

      const response =
        await businessAPI.update(
          payload
        );

      const savedPayload =
        unwrapResponse(response);

      const returnedBusiness =
        savedPayload?.business ??
        savedPayload;

      if (
        !returnedBusiness ||
        typeof returnedBusiness !==
          "object" ||
        Array.isArray(returnedBusiness) ||
        !(
          "businessName" in returnedBusiness ||
          "name" in returnedBusiness
        )
      ) {
        throw new Error(
          "Save response could not be verified. Refresh settings before retrying."
        );
      }

      const saved =
        normalizeBusiness(
          returnedBusiness
        );

      if (!mountedRef.current) {
        return;
      }

      applySavedBusiness(
        saved,
        fields
      );

      setNotification({
        type: "success",
        title: "Settings saved",
        message:
          "Your changes have been saved successfully.",
      });

    } catch (requestError) {
      if (!mountedRef.current) {
        return;
      }

      setNotification({
        type: "error",
        title: "Unable to confirm save",
        message:
          getError(requestError),
      });

    } finally {
      saveLockRef.current = false;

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
        message="Loading your settings..."
      />
    );
  }

  /* =========================================
     ACTIVE SECTION
  ========================================= */

  const commonProps = {
    form: business,
    errors,
    onChange: handleFieldChange,
    disabled: saving || Boolean(error),
  };

  function renderActiveTab() {
    if (activeTab === "account") {
      return (
        <AccountSettings
          user={user}
          accountError={accountError}
        />
      );
    }

    if (error) {
      return (
        <Panel>
          <Alert
            type="error"
            title="Business settings unavailable"
          >
            {error}
          </Alert>

          <div className="mt-4">
            <Button
              icon={RefreshCw}
              onClick={load}
            >
              Retry
            </Button>
          </div>
        </Panel>
      );
    }

    switch (activeTab) {
      case "business":
        return (
          <BusinessProfile
            {...commonProps}
          />
        );

      case "banking":
        return (
          <BankingSettings
            {...commonProps}
          />
        );

      case "invoices":
        return (
          <InvoicePreferences
            {...commonProps}
          />
        );

      default:
        return null;
    }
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
        eyebrow="Your Workspace"
        title="Settings."
        description="Manage your business identity, payment information, invoice preferences and account security."
      />

      <div className="
        grid grid-cols-1
        xl:grid-cols-[265px_minmax(0,1fr)]
        gap-6 items-start
      ">
        {/* SETTINGS SIDEBAR */}

        <aside className="
          xl:sticky xl:top-24
          space-y-4
        ">
          <SettingsNavigation
            activeTab={activeTab}
            onChange={handleTabChange}
            dirtyTabs={dirtyTabs}
            disabled={saving}
          />

          <div className="
            p-4 rounded-xl
            border border-[var(--border)]
            bg-[var(--bg-secondary)]
          ">
            <div className="
              flex items-center gap-3
            ">
              <div className="
                w-9 h-9 rounded-lg
                flex items-center
                justify-center
                bg-[var(--accent-soft)]
                text-[var(--accent-text)]
              ">
                <Building2 size={18} />
              </div>

              <div className="min-w-0">
                <p className="
                  text-xs font-medium
                  truncate
                ">
                  {
                    original.businessName ||
                    "Your business"
                  }
                </p>

                <p className="
                  text-[10px]
                  text-muted mt-1
                ">
                  BillBuddy workspace
                </p>
              </div>
            </div>

            <div className="
              border-t border-[var(--border)]
              mt-4 pt-4
            ">
              <p className="
                text-[11px] text-muted
                leading-relaxed
              ">
                Business settings apply
                to future invoices.
                Previously issued invoices
                retain their saved details.
              </p>
            </div>
          </div>
        </aside>

        {/* SETTINGS CONTENT */}

        <main className="
          min-w-0 space-y-5
        ">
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

          {renderActiveTab()}

          {activeTab !== "account" &&
            !error && (
              <SaveBar
                dirty={
                  dirtyTabs[activeTab]
                }
                saving={saving}
                disabled={Boolean(error)}
                onSave={handleSave}
                onDiscard={handleDiscard}
              />
            )}
        </main>
      </div>

      <div className="
        mt-6 pt-5
        border-t border-[var(--border)]
        flex flex-wrap items-center
        justify-between gap-3
      ">
        <p className="
          text-xs text-muted
        ">
          BillBuddy — Billing, Simplified.
        </p>

        <p className="
          text-[11px] text-muted
        ">
          Version 1.0.0
        </p>
      </div>
    </div>
  );
}
