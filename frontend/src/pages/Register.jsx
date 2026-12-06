
import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";

import {
  motion,
  useReducedMotion,
} from "motion/react";

import {
  ArrowLeft,
  ArrowRight,
  UserRound,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  Check,
  X,
  FileText,
  Layers3,
  Wallet,
  ShieldCheck,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";

import Logo from "../components/Logo.jsx";

import {
  authAPI,
  authStorage,
  getErrorMessage,
} from "../api.js";

/* =========================================
   BILLBUDDY — REGISTRATION PAGE

   Design: Editorial Split-screen
   Theme: Charcoal, Terracotta, Sand, Cream
========================================= */

const INITIAL_VALUES = {
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
};

const registrationFeatures = [
  {
    icon: FileText,
    label: "Create your business workspace",
  },
  {
    icon: Layers3,
    label: "Choose from four invoice templates",
  },
  {
    icon: Wallet,
    label: "Manage invoices and payments",
  },
];

/* =========================================
   PASSWORD REQUIREMENTS
========================================= */

function getPasswordRequirements(password) {
  return [
    {
      label: "At least 8 characters",
      met: password.length >= 8,
    },
    {
      label: "One uppercase letter",
      met: /[A-Z]/.test(password),
    },
    {
      label: "One lowercase letter",
      met: /[a-z]/.test(password),
    },
    {
      label: "One number",
      met: /[0-9]/.test(password),
    },
  ];
}

/* =========================================
   PASSWORD STRENGTH
========================================= */

function getPasswordStrength(password) {
  if (!password) {
    return {
      score: 0,
      label: "",
      color: "var(--border-light)",
    };
  }

  const requirements =
    getPasswordRequirements(password);

  const score = requirements.filter(
    (requirement) => requirement.met
  ).length;

  if (score <= 1 || password.length < 8) {
    return {
      score: 1,
      label: "Weak",
      color: "var(--danger)",
    };
  }

  if (score === 2) {
    return {
      score: 2,
      label: "Fair",
      color: "var(--warning)",
    };
  }

  if (score === 3) {
    return {
      score: 3,
      label: "Good",
      color: "var(--sand)",
    };
  }

  return {
    score: 4,
    label: "Meets requirements",
    color: "var(--success)",
  };
}

/* =========================================
   REGISTRATION VALIDATION
========================================= */

function validateRegisterForm(values) {
  const errors = {};

  const name = values.name.trim();
  const email = values.email.trim();

  if (!name) {
    errors.name = "Full name is required.";
  } else if (name.length < 2) {
    errors.name =
      "Name must contain at least 2 characters.";
  } else if (name.length > 80) {
    errors.name =
      "Name cannot exceed 80 characters.";
  }

  if (!email) {
    errors.email =
      "Email address is required.";
  } else if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    errors.email =
      "Enter a valid email address.";
  } else if (email.length > 254) {
    errors.email =
      "Email address is too long.";
  }

  const passwordBytes =
    new TextEncoder().encode(
      values.password
    ).length;

  if (!values.password) {
    errors.password =
      "Password is required.";
  } else if (values.password.length < 8) {
    errors.password =
      "Password must contain at least 8 characters.";
  } else if (passwordBytes > 72) {
    errors.password =
      "Password exceeds the maximum supported length.";
  } else if (
    !getPasswordRequirements(
      values.password
    ).every((requirement) => requirement.met)
  ) {
    errors.password =
      "Include uppercase and lowercase letters and a number.";
  }

  if (!values.confirmPassword) {
    errors.confirmPassword =
      "Please confirm your password.";
  } else if (
    values.password !== values.confirmPassword
  ) {
    errors.confirmPassword =
      "Passwords do not match.";
  }

  return errors;
}

/* =========================================
   SAFE REDIRECT PATH
========================================= */

function getRedirectPath(location) {
  const from = location.state?.from;
  const pathname = from?.pathname;

  const validPath =
    pathname === "/dashboard" ||
    (
      typeof pathname === "string" &&
      pathname.startsWith("/dashboard/")
    );

  if (
    !validPath ||
    pathname.includes("\\")
  ) {
    return "/dashboard";
  }

  const search =
    typeof from.search === "string" &&
    from.search.startsWith("?")
      ? from.search
      : "";

  const hash =
    typeof from.hash === "string" &&
    from.hash.startsWith("#")
      ? from.hash
      : "";

  return `${pathname}${search}${hash}`;
}

/* =========================================
   DECORATIVE BACKGROUND
========================================= */

function RegisterDecoration() {
  return (
    <div
      className="
        absolute inset-0
        overflow-hidden
        pointer-events-none
      "
      aria-hidden="true"
    >
      <div
        className="
          absolute
          w-[540px] h-[540px]
          -left-[280px] -bottom-[240px]
          rounded-full
          border border-[var(--border-light)]
          opacity-40
        "
      />

      <div
        className="
          absolute
          w-[640px] h-[640px]
          -left-[330px] -bottom-[290px]
          rounded-full
          border border-[var(--border-light)]
          opacity-30
        "
      />

      <div
        className="
          absolute
          w-[740px] h-[740px]
          -left-[380px] -bottom-[340px]
          rounded-full
          border border-[var(--border-light)]
          opacity-20
        "
      />

      <div
        className="
          absolute
          -top-32 -right-32
          w-96 h-96 rounded-full
        "
        style={{
          background:
            "radial-gradient(circle, rgba(199,109,58,0.10), transparent 70%)",
        }}
      />

      <div
        className="
          absolute top-0 right-0
          w-[2px] h-full
        "
        style={{
          background:
            "linear-gradient(transparent, rgba(199,109,58,0.35), transparent)",
        }}
      />
    </div>
  );
}

/* =========================================
   LEFT EDITORIAL PANEL
========================================= */

function RegisterEditorialPanel() {
  const reducedMotion = useReducedMotion();

  return (
    <aside
      className="
        auth-editorial
        relative overflow-hidden
        flex flex-col justify-between
      "
      style={{
        background: "var(--charcoal)",
      }}
    >
      <RegisterDecoration />

      {/* BRAND */}

      <div className="relative z-10">
        <Logo
          to="/"
          size="lg"
        />
      </div>

      {/* EDITORIAL CONTENT */}

      <motion.div
        className="relative z-10 py-12"
        initial={
          reducedMotion
            ? false
            : {
                opacity: 0,
                x: -20,
              }
        }
        animate={{
          opacity: 1,
          x: 0,
        }}
        transition={{
          duration: reducedMotion ? 0 : 0.65,
          ease: "easeOut",
        }}
      >
        <div className="flex items-center gap-3 mb-7">
          <span
            className="
              w-8 h-[2px]
              bg-[var(--terracotta)]
            "
          />

          <p className="eyebrow">
            A better way to bill
          </p>
        </div>

        <h1
          className="
            font-editorial
            text-[clamp(3rem,4.8vw,5.5rem)]
            leading-[0.98]
            tracking-[-0.025em]
            text-[var(--cream)]
          "
        >
          Build your
          <br />

          business.
          <br />

          <span className="italic text-accent">
            Simplify billing.
          </span>
        </h1>

        <p
          className="
            text-secondary
            text-base leading-relaxed
            max-w-[400px] mt-7
          "
        >
          Everything you need to manage invoices,
          customers and payments — together in
          one beautifully organized workspace.
        </p>

        {/* FEATURES */}

        <div
          className="
            border-t border-[var(--border-light)]
            mt-10 pt-8
            max-w-[420px]
            space-y-5
          "
        >
          {registrationFeatures.map(
            ({ icon: Icon, label }, index) => (
              <motion.div
                key={label}
                className="flex items-center gap-4"
                initial={
                  reducedMotion
                    ? false
                    : {
                        opacity: 0,
                        y: 10,
                      }
                }
                animate={{
                  opacity: 1,
                  y: 0,
                }}
                transition={{
                  duration: reducedMotion ? 0 : 0.4,
                  delay: reducedMotion
                    ? 0
                    : 0.2 + index * 0.1,
                }}
              >
                <div
                  className="
                    w-10 h-10 shrink-0
                    rounded-lg
                    flex items-center justify-center
                    bg-[var(--accent-soft)]
                    text-[var(--accent-text)]
                  "
                >
                  <Icon
                    size={19}
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                </div>

                <span className="text-sm text-sand">
                  {label}
                </span>

                <Check
                  size={15}
                  className="
                    ml-auto shrink-0
                    text-[var(--accent-text)]
                  "
                  aria-hidden="true"
                />
              </motion.div>
            )
          )}
        </div>
      </motion.div>

      {/* FOOTER */}

      <div
        className="
          relative z-10
          flex items-center justify-between
          flex-wrap gap-3
          text-xs text-muted
        "
      >
        <p>
          © {new Date().getFullYear()} BillBuddy.
        </p>

        <p className="font-editorial text-base italic text-sand">
          Billing, Simplified.
        </p>
      </div>
    </aside>
  );
}

/* =========================================
   REUSABLE REGISTRATION INPUT
========================================= */

function RegisterInput({
  name,
  label,
  type = "text",
  value,
  onChange,
  placeholder,
  autoComplete,
  icon: Icon,
  error,
  disabled = false,
  maxLength,
}) {
  const [showPassword, setShowPassword] =
    useState(false);

  const isPassword = type === "password";

  const inputType = isPassword
    ? showPassword
      ? "text"
      : "password"
    : type;

  const inputId = `register-${name}`;
  const errorId = `${inputId}-error`;

  return (
    <div className="form-group">
      <label
        htmlFor={inputId}
        className="form-label"
      >
        {label}
      </label>

      <div className="relative">
        {Icon && (
          <Icon
            size={18}
            strokeWidth={1.6}
            className="
              absolute left-4 top-1/2
              -translate-y-1/2
              text-muted pointer-events-none
            "
            aria-hidden="true"
          />
        )}

        <input
          id={inputId}
          name={name}
          type={inputType}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          autoCapitalize={
            name === "name"
              ? "words"
              : "none"
          }
          spellCheck={false}
          disabled={disabled}
          maxLength={maxLength}
          required
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? errorId : undefined
          }
          className={[
            "form-input",
            "min-h-[48px]",
            Icon ? "!pl-12" : "",
            isPassword ? "!pr-12" : "",
            error
              ? "!border-[var(--danger)]"
              : "",
          ].join(" ")}
        />

        {/* PASSWORD VISIBILITY */}

        {isPassword && (
          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              setShowPassword(
                (previous) => !previous
              )
            }
            aria-label={
              showPassword
                ? `Hide ${label.toLowerCase()}`
                : `Show ${label.toLowerCase()}`
            }
            aria-pressed={showPassword}
            className="
              absolute right-4 top-1/2
              -translate-y-1/2
              text-muted
              hover:text-[var(--cream)]
              transition-colors
              disabled:opacity-50
            "
          >
            {showPassword ? (
              <EyeOff
                size={18}
                strokeWidth={1.7}
              />
            ) : (
              <Eye
                size={18}
                strokeWidth={1.7}
              />
            )}
          </button>
        )}
      </div>

      {/* FIELD ERROR */}

      {error && (
        <p
          id={errorId}
          className="form-error"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}

/* =========================================
   PASSWORD STRENGTH INDICATOR
========================================= */

function PasswordStrength({ password }) {
  const strength =
    getPasswordStrength(password);

  const requirements =
    getPasswordRequirements(password);

  if (!password) {
    return (
      <p className="text-xs text-muted mt-2">
        Use at least 8 characters with uppercase
        and lowercase letters and a number.
      </p>
    );
  }

  return (
    <div className="mt-3">
      {/* STRENGTH BARS */}

      <div
        className="grid grid-cols-4 gap-1.5"
        aria-hidden="true"
      >
        {[1, 2, 3, 4].map((segment) => (
          <div
            key={segment}
            className="
              h-1 rounded-full
              transition-colors duration-200
            "
            style={{
              background:
                segment <= strength.score
                  ? strength.color
                  : "var(--border-light)",
            }}
          />
        ))}
      </div>

      {/* STRENGTH LABEL */}

      <div className="flex justify-between gap-2 mt-2">
        <span className="text-[11px] text-muted">
          Password strength
        </span>

        <span
          className="text-[11px] font-medium"
          style={{
            color: strength.color,
          }}
          aria-live="polite"
        >
          {strength.label}
        </span>
      </div>

      {/* PASSWORD REQUIREMENTS */}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
        {requirements.map((requirement) => (
          <div
            key={requirement.label}
            className="flex items-center gap-2"
          >
            {requirement.met ? (
              <Check
                size={13}
                className="text-[var(--success)] shrink-0"
                aria-hidden="true"
              />
            ) : (
              <X
                size={13}
                className="text-muted shrink-0"
                aria-hidden="true"
              />
            )}

            <span
              className={[
                "text-[11px]",
                requirement.met
                  ? "text-[var(--success)]"
                  : "text-muted",
              ].join(" ")}
            >
              <span className="sr-only">
                {requirement.met
                  ? "Met: "
                  : "Not met: "}
              </span>

              {requirement.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* =========================================
   PASSWORD MATCH INDICATOR
========================================= */

function PasswordMatch({
  password,
  confirmPassword,
}) {
  if (!confirmPassword) {
    return null;
  }

  const matches =
    password === confirmPassword;

  return (
    <div
      className={[
        "flex items-center gap-2 mt-2 text-xs",
        matches
          ? "text-[var(--success)]"
          : "text-[var(--danger)]",
      ].join(" ")}
      aria-live="polite"
    >
      {matches ? (
        <Check size={14} />
      ) : (
        <X size={14} />
      )}

      <span>
        {matches
          ? "Passwords match"
          : "Passwords do not match"}
      </span>
    </div>
  );
}

/* =========================================
   SERVER ERROR MESSAGE
========================================= */

function RegisterError({
  message,
  onClose,
}) {
  if (!message) {
    return null;
  }

  return (
    <div
      role="alert"
      className="
        flex items-start gap-3
        rounded-lg p-4 mb-6
        border border-[var(--danger)]
      "
      style={{
        background:
          "rgba(225,140,133,0.08)",
      }}
    >
      <AlertCircle
        size={19}
        className="
          text-[var(--danger)]
          shrink-0 mt-0.5
        "
      />

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-[var(--danger)]">
          Unable to create account
        </p>

        <p className="text-xs text-secondary leading-relaxed mt-1">
          {message}
        </p>
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss error"
        className="
          text-muted
          hover:text-[var(--cream)]
          transition-colors
        "
      >
        <X size={16} />
      </button>
    </div>
  );
}

/* =========================================
   REGISTRATION FORM
========================================= */

function RegisterForm() {
  const navigate = useNavigate();
  const location = useLocation();

  const reducedMotion = useReducedMotion();

  const submittingRef = useRef(false);
  const mountedRef = useRef(true);

  const [values, setValues] =
    useState(INITIAL_VALUES);

  const [errors, setErrors] =
    useState({});

  const [serverError, setServerError] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const [capsLockOn, setCapsLockOn] =
    useState(false);

  /* =========================================
     COMPONENT LIFECYCLE
  ========================================= */

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  /* =========================================
     HANDLE INPUT CHANGES
  ========================================= */

  function handleChange(event) {
    const { name, value } = event.target;

    setValues((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrors((previous) => {
      const nextErrors = {
        ...previous,
      };

      delete nextErrors[name];

      if (name === "password") {
        delete nextErrors.confirmPassword;
      }

      return nextErrors;
    });

    if (serverError) {
      setServerError("");
    }
  }

  /* =========================================
     CAPS LOCK DETECTION
  ========================================= */

  function handleKeyEvent(event) {
    const isPasswordField =
      event.target.name === "password" ||
      event.target.name === "confirmPassword";

    if (
      isPasswordField &&
      typeof event.getModifierState === "function"
    ) {
      setCapsLockOn(
        event.getModifierState("CapsLock")
      );
    }
  }

  /* =========================================
     REGISTRATION SUBMISSION
  ========================================= */

  async function handleSubmit(event) {
    event.preventDefault();

    if (submittingRef.current) {
      return;
    }

    setServerError("");

    const validationErrors =
      validateRegisterForm(values);

    setErrors(validationErrors);

    /* STOP IF VALIDATION FAILS */

    if (
      Object.keys(validationErrors).length > 0
    ) {
      const firstInvalidField =
        Object.keys(validationErrors)[0];

      document
        .getElementById(
          `register-${firstInvalidField}`
        )
        ?.focus();

      return;
    }

    submittingRef.current = true;
    setLoading(true);

    try {
      /* SEND REGISTRATION REQUEST */

      const response = await authAPI.register({
        name: values.name.trim(),

        email: values.email
          .trim()
          .toLowerCase(),

        password: values.password,
      });

      if (!mountedRef.current) {
        return;
      }

      /* EXTRACT SERVER RESPONSE */

      const payload =
        response.data?.data ??
        response.data;

      if (
        response.data?.success === false ||
        payload?.success === false
      ) {
        throw new Error(
          response.data?.message ||
          "Registration could not be completed."
        );
      }

      const token = payload?.token;
      const user = payload?.user;

      /* AUTOMATIC AUTHENTICATION */

      const validSession =
        typeof token === "string" &&
        token.trim().length > 0 &&
        user &&
        typeof user === "object" &&
        !Array.isArray(user);

      if (validSession) {
        authStorage.setSession(
          token,
          user
        );

        setValues(INITIAL_VALUES);

        navigate(
          getRedirectPath(location),
          {
            replace: true,
          }
        );

        return;
      }

      /* REJECT INCOMPLETE SESSION DATA */

      if (token != null) {
        throw new Error(
          "Your account may have been created, but the authentication response was invalid. Try signing in."
        );
      }

      /* REGISTRATION WITHOUT AUTO-LOGIN */

      if (
        response.status === 201 ||
        response.data?.success === true
      ) {
        setValues(INITIAL_VALUES);

        navigate("/login", {
          replace: true,

          state: {
            registered: true,
            from: location.state?.from,
          },
        });

        return;
      }

      throw new Error(
        "The server returned an unexpected registration response."
      );

    } catch (error) {
      if (!mountedRef.current) {
        return;
      }

      const status =
        error.response?.status;

      /* DUPLICATE EMAIL */

      if (status === 409) {
        setErrors((previous) => ({
          ...previous,
          email:
            "An account with this email already exists.",
        }));

        setServerError(
          "This email is already registered. Sign in instead or use another email address."
        );

        return;
      }

      /* RATE LIMIT */

      if (status === 429) {
        setServerError(
          "Too many registration attempts. Please wait before trying again."
        );

        return;
      }

      /* VALIDATION ERRORS FROM BACKEND */

      if (
        status === 400 ||
        status === 422
      ) {
        const fieldErrors =
          error.response?.data?.errors;

        if (
          fieldErrors &&
          typeof fieldErrors === "object" &&
          !Array.isArray(fieldErrors)
        ) {
          const mappedErrors = {};

          [
            "name",
            "email",
            "password",
            "confirmPassword",
          ].forEach((field) => {
            const fieldError =
              fieldErrors[field];

            if (
              typeof fieldError === "string"
            ) {
              mappedErrors[field] =
                fieldError;
            } else if (
              Array.isArray(fieldError) &&
              typeof fieldError[0] === "string"
            ) {
              mappedErrors[field] =
                fieldError[0];
            }
          });

          setErrors((previous) => ({
            ...previous,
            ...mappedErrors,
          }));
        }
      }

      /* GENERAL ERROR HANDLING */

      if (
        !error.response &&
        !error.request &&
        error.message
      ) {
        setServerError(error.message);
      } else {
        setServerError(
          getErrorMessage(error)
        );
      }

    } finally {
      submittingRef.current = false;

      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }

  /* =========================================
     RENDER REGISTRATION FORM
  ========================================= */

  return (
    <motion.div
      className="auth-form w-full"
      initial={
        reducedMotion
          ? false
          : {
              opacity: 0,
              y: 18,
            }
      }
      animate={{
        opacity: 1,
        y: 0,
      }}
      transition={{
        duration: reducedMotion ? 0 : 0.5,
        ease: "easeOut",
      }}
    >
      {/* FORM HEADER */}

      <div className="mb-8">
        <p className="eyebrow mb-4">
          Get started
        </p>

        <h2
          className="
            font-editorial
            text-5xl md:text-6xl
            leading-none tracking-tight
            text-[var(--cream)]
          "
        >
          Create account
          <span className="text-accent">.</span>
        </h2>

        <p className="text-secondary text-sm leading-relaxed mt-4">
          Your business workspace starts here.
          Create your BillBuddy account to get started.
        </p>
      </div>

      {/* SERVER ERROR */}

      <RegisterError
        message={serverError}
        onClose={() => setServerError("")}
      />

      {/* REGISTRATION FORM */}

      <form
        onSubmit={handleSubmit}
        onKeyDown={handleKeyEvent}
        onKeyUp={handleKeyEvent}
        onBlur={(event) => {
          if (
            event.target.name === "password" ||
            event.target.name === "confirmPassword"
          ) {
            setCapsLockOn(false);
          }
        }}
        noValidate
        aria-busy={loading}
        className="space-y-5"
      >
        {/* FULL NAME */}

        <RegisterInput
          name="name"
          label="Full name"
          type="text"
          value={values.name}
          onChange={handleChange}
          placeholder="Enter your full name"
          autoComplete="name"
          icon={UserRound}
          error={errors.name}
          disabled={loading}
          maxLength={80}
        />

        {/* EMAIL ADDRESS */}

        <RegisterInput
          name="email"
          label="Email address"
          type="email"
          value={values.email}
          onChange={handleChange}
          placeholder="you@example.com"
          autoComplete="email"
          icon={Mail}
          error={errors.email}
          disabled={loading}
          maxLength={254}
        />

        {/* PASSWORD */}

        <div>
          <RegisterInput
            name="password"
            label="Password"
            type="password"
            value={values.password}
            onChange={handleChange}
            placeholder="Create a strong password"
            autoComplete="new-password"
            icon={LockKeyhole}
            error={errors.password}
            disabled={loading}
            maxLength={72}
          />

          <PasswordStrength
            password={values.password}
          />
        </div>

        {/* CONFIRM PASSWORD */}

        <div>
          <RegisterInput
            name="confirmPassword"
            label="Confirm password"
            type="password"
            value={values.confirmPassword}
            onChange={handleChange}
            placeholder="Re-enter your password"
            autoComplete="new-password"
            icon={LockKeyhole}
            error={errors.confirmPassword}
            disabled={loading}
            maxLength={72}
          />

          {!errors.confirmPassword && (
            <PasswordMatch
              password={values.password}
              confirmPassword={
                values.confirmPassword
              }
            />
          )}
        </div>

        {/* CAPS LOCK WARNING */}

        {capsLockOn && (
          <p
            role="status"
            className="text-xs text-[var(--warning)]"
          >
            Caps Lock is enabled.
          </p>
        )}

        {/* SUBMIT BUTTON */}

        <button
          type="submit"
          disabled={loading}
          className="
            btn btn-primary
            w-full min-h-[50px]
            flex items-center justify-center
            gap-3 font-semibold text-sm
            disabled:opacity-60
            disabled:cursor-not-allowed
          "
        >
          {loading ? (
            <>
              <LoaderCircle
                size={18}
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />

              Creating account...
            </>
          ) : (
            <>
              Create account

              <ArrowRight
                size={18}
                aria-hidden="true"
              />
            </>
          )}
        </button>
      </form>

      {/* LOGIN LINK */}

      <div
        className="
          flex items-center justify-center
          flex-wrap gap-x-2 gap-y-1
          text-sm mt-7
        "
      >
        <span className="text-muted">
          Already have an account?
        </span>

        <Link
          to="/login"
          state={{
            from: location.state?.from,
          }}
          className="
            auth-link font-medium
            text-[var(--accent-text)]
            hover:text-[var(--accent-hover)]
            transition-colors
          "
        >
          Sign in
        </Link>
      </div>

      {/* ACCOUNT INFORMATION */}

      <div
        className="
          flex items-center justify-center
          gap-2
          border-t border-[var(--border)]
          mt-7 pt-5
          text-xs text-muted
        "
      >
        <ShieldCheck
          size={16}
          strokeWidth={1.6}
          className="text-[var(--accent-text)] shrink-0"
          aria-hidden="true"
        />

        <span>
          Create your dedicated business workspace.
        </span>
      </div>
    </motion.div>
  );
}

/* =========================================
   RIGHT REGISTRATION PANEL
========================================= */

function RegisterFormPanel() {
  return (
    <section
      className="
        auth-form-panel
        relative flex flex-col
        min-h-screen
      "
    >
      {/* TOP NAVIGATION */}

      <div
        className="
          flex items-center justify-between
          gap-4 w-full
          px-6 py-6
          md:px-10 md:py-8
        "
      >
        {/* MOBILE LOGO */}

        <div className="md:hidden">
          <Logo
            to="/"
            size="sm"
          />
        </div>

        {/* BACK TO HOME */}

        <Link
          to="/"
          className="
            inline-flex items-center gap-2
            text-xs text-muted
            hover:text-[var(--cream)]
            transition-colors
          "
        >
          <ArrowLeft
            size={15}
            strokeWidth={1.7}
          />

          Back to home
        </Link>
      </div>

      {/* CENTERED REGISTRATION FORM */}

      <div
        className="
          flex flex-1
          items-center justify-center
          w-full
          px-6 py-8
          sm:px-10
        "
      >
        <div className="w-full max-w-[440px]">
          <RegisterForm />
        </div>
      </div>

      {/* FOOTER */}

      <div
        className="
          text-center
          px-6 py-6
          text-[11px] text-muted
        "
      >
        Designed for simpler business.
      </div>
    </section>
  );
}

/* =========================================
   MAIN REGISTRATION PAGE
========================================= */

export default function Register() {
  const location = useLocation();

  const isAuthenticated =
    authStorage.isAuthenticated();

  /* PAGE TITLE */

  useEffect(() => {
    const previousTitle = document.title;

    document.title =
      "Create Account — BillBuddy";

    return () => {
      document.title = previousTitle;
    };
  }, []);

  /* REDIRECT EXISTING AUTHENTICATED USERS */

  if (isAuthenticated) {
    return (
      <Navigate
        to={getRedirectPath(location)}
        replace
      />
    );
  }

  /* REGISTRATION PAGE LAYOUT */

  return (
    <main
      className="
        auth-layout
        min-h-screen
        bg-[var(--bg-primary)]
      "
    >
      {/* LEFT EDITORIAL PANEL */}

      <RegisterEditorialPanel />

      {/* RIGHT REGISTRATION PANEL */}

      <RegisterFormPanel />
    </main>
  );
}
