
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
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  Check,
  FileText,
  Users,
  Wallet,
  ShieldCheck,
} from "lucide-react";

import Logo from "../components/Logo.jsx";

import {
  Button,
  Alert,
} from "../components/UI.jsx";

import {
  authAPI,
  authStorage,
  getErrorMessage,
} from "../api.js";

/* =========================================
   BILLBUDDY — LOGIN PAGE

   Design: Editorial Split-screen
   Theme: Charcoal, Terracotta, Sand, Cream
========================================= */

/* =========================================
   AUTHENTICATION FEATURES
========================================= */

const authFeatures = [
  {
    icon: FileText,
    label: "Professional invoice creation",
  },
  {
    icon: Users,
    label: "Organized customer records",
  },
  {
    icon: Wallet,
    label: "Clear payment tracking",
  },
];

/* =========================================
   FORM VALIDATION
========================================= */

function validateLoginForm(values) {
  const errors = {};

  const email = values.email.trim();

  if (!email) {
    errors.email = "Email address is required.";
  } else if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    errors.email =
      "Enter a valid email address.";
  }

  if (!values.password) {
    errors.password = "Password is required.";
  }

  return errors;
}

/* =========================================
   SAFE REDIRECT PATH

   Prevents external redirect URLs.
========================================= */

function getRedirectPath(location) {
  const from = location.state?.from;

  const pathname = from?.pathname;

  const isDashboardRoute =
    pathname === "/dashboard" ||
    (
      typeof pathname === "string" &&
      pathname.startsWith("/dashboard/")
    );

  if (
    !isDashboardRoute ||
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
   DECORATIVE AUTHENTICATION GRAPHIC
========================================= */

function AuthDecoration() {
  return (
    <div
      className="
        absolute inset-0
        overflow-hidden
        pointer-events-none
      "
      aria-hidden="true"
    >
      {/* LARGE EDITORIAL CIRCLES */}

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

      {/* TOP RIGHT GLOW */}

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

      {/* DECORATIVE LINE */}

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

function LoginEditorialPanel() {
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
      <AuthDecoration />

      {/* BRAND */}

      <div className="relative z-10">
        <Logo
          to="/"
          size="lg"
        />
      </div>

      {/* MAIN EDITORIAL CONTENT */}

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
        {/* EYEBROW */}

        <div className="flex items-center gap-3 mb-7">
          <span
            className="
              w-8 h-[2px]
              bg-[var(--terracotta)]
            "
          />

          <p className="eyebrow">
            Your business. Simplified.
          </p>
        </div>

        {/* EDITORIAL HEADING */}

        <h1
          className="
            font-editorial
            text-[clamp(3rem,4.8vw,5.5rem)]
            leading-[0.98]
            tracking-[-0.025em]
            text-[var(--cream)]
          "
        >
          Good business
          <br />

          starts with
          <br />

          <span className="italic text-accent">
            better billing.
          </span>
        </h1>

        {/* DESCRIPTION */}

        <p
          className="
            text-secondary
            text-base leading-relaxed
            max-w-[400px] mt-7
          "
        >
          Your invoices, customers and payments.
          Together in one beautifully organized
          workspace.
        </p>

        {/* FEATURE LIST */}

        <div
          className="
            border-t border-[var(--border-light)]
            mt-10 pt-8
            max-w-[400px]
            space-y-5
          "
        >
          {authFeatures.map(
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
                  className="ml-auto text-[var(--accent-text)]"
                  aria-hidden="true"
                />
              </motion.div>
            )
          )}
        </div>
      </motion.div>

      {/* EDITORIAL FOOTER */}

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
   EMAIL INPUT
========================================= */

function EmailInput({
  value,
  onChange,
  error,
  disabled,
}) {
  return (
    <div className="form-group">
      <label
        htmlFor="login-email"
        className="form-label"
      >
        Email address
      </label>

      <div className="relative">
        <Mail
          size={18}
          strokeWidth={1.6}
          className="
            absolute left-4 top-1/2
            -translate-y-1/2
            text-muted pointer-events-none
          "
          aria-hidden="true"
        />

        <input
          id="login-email"
          name="email"
          type="email"
          value={value}
          onChange={onChange}
          disabled={disabled}
          placeholder="you@example.com"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          aria-invalid={Boolean(error)}
          aria-describedby={
            error
              ? "login-email-error"
              : undefined
          }
          className={[
            "form-input",
            "!pl-12",
            "min-h-[50px]",
            error
              ? "!border-[var(--danger)]"
              : "",
          ].join(" ")}
        />
      </div>

      {error && (
        <p
          id="login-email-error"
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
   PASSWORD INPUT
========================================= */

function PasswordInput({
  value,
  onChange,
  error,
  disabled,
}) {
  const [showPassword, setShowPassword] =
    useState(false);

  return (
    <div className="form-group">
      <label
        htmlFor="login-password"
        className="form-label"
      >
        Password
      </label>

      <div className="relative">
        <LockKeyhole
          size={18}
          strokeWidth={1.6}
          className="
            absolute left-4 top-1/2
            -translate-y-1/2
            text-muted pointer-events-none
          "
          aria-hidden="true"
        />

        <input
          id="login-password"
          name="password"
          type={
            showPassword
              ? "text"
              : "password"
          }
          value={value}
          onChange={onChange}
          disabled={disabled}
          placeholder="Enter your password"
          autoComplete="current-password"
          autoCapitalize="none"
          spellCheck={false}
          required
          aria-invalid={Boolean(error)}
          aria-describedby={
            error
              ? "login-password-error"
              : undefined
          }
          className={[
            "form-input",
            "!pl-12 !pr-12",
            "min-h-[50px]",
            error
              ? "!border-[var(--danger)]"
              : "",
          ].join(" ")}
        />

        {/* PASSWORD VISIBILITY TOGGLE */}

        <button
          type="button"
          onClick={() =>
            setShowPassword(
              (previous) => !previous
            )
          }
          disabled={disabled}
          title={
            showPassword
              ? "Hide password"
              : "Show password"
          }
          aria-label={
            showPassword
              ? "Hide password"
              : "Show password"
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
      </div>

      {error && (
        <p
          id="login-password-error"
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
   LOGIN FORM
========================================= */

function LoginForm() {
  const navigate = useNavigate();
  const location = useLocation();

  const reducedMotion = useReducedMotion();

  const submittingRef = useRef(false);
  const mountedRef = useRef(true);

  const [values, setValues] = useState({
    email: "",
    password: "",
  });

  const [errors, setErrors] = useState({});

  const [serverError, setServerError] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const [capsLockOn, setCapsLockOn] =
    useState(false);

  const redirectPath =
    getRedirectPath(location);

  const registrationSuccess =
    location.state?.registered === true;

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
      if (!previous[name]) {
        return previous;
      }

      const nextErrors = {
        ...previous,
      };

      delete nextErrors[name];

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
    if (
      event.target.name === "password" &&
      typeof event.getModifierState === "function"
    ) {
      setCapsLockOn(
        event.getModifierState("CapsLock")
      );
    }
  }

  /* =========================================
     LOGIN SUBMISSION
  ========================================= */

  async function handleSubmit(event) {
    event.preventDefault();

    if (submittingRef.current) {
      return;
    }

    setServerError("");

    const validationErrors =
      validateLoginForm(values);

    setErrors(validationErrors);

    if (
      Object.keys(validationErrors).length > 0
    ) {
      const firstInvalidField =
        Object.keys(validationErrors)[0];

      document
        .getElementById(
          `login-${firstInvalidField}`
        )
        ?.focus();

      return;
    }

    submittingRef.current = true;
    setLoading(true);

    try {
      /* SEND LOGIN REQUEST */

      const response = await authAPI.login({
        email: values.email
          .trim()
          .toLowerCase(),

        password: values.password,
      });

      /* EXTRACT AUTHENTICATION DATA */

      const payload =
        response.data?.data ??
        response.data;

      const token = payload?.token;
      const user = payload?.user;

      /* VALIDATE API RESPONSE */

      if (
        typeof token !== "string" ||
        !token.trim() ||
        !user ||
        typeof user !== "object" ||
        Array.isArray(user)
      ) {
        throw new Error(
          "The server returned an invalid authentication response."
        );
      }

      if (!mountedRef.current) {
        return;
      }

      /* STORE AUTHENTICATION SESSION */

      authStorage.setSession(
        token,
        user
      );

      /* CLEAR PASSWORD FROM FORM STATE */

      setValues((previous) => ({
        ...previous,
        password: "",
      }));

      /* REDIRECT TO DASHBOARD */

      navigate(redirectPath, {
        replace: true,
      });

    } catch (error) {
      if (!mountedRef.current) {
        return;
      }

      /* HANDLE AUTHENTICATION ERRORS */

      if (error.response?.status === 401) {
        setServerError(
          "Incorrect email or password. Please try again."
        );
      } else if (
        error.response?.status === 429
      ) {
        setServerError(
          "Too many login attempts. Please wait before trying again."
        );
      } else if (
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
     RENDER LOGIN FORM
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

      <div className="mb-9">
        <p className="eyebrow mb-4">
          Welcome back
        </p>

        <h2
          className="
            font-editorial
            text-6xl md:text-7xl
            leading-none
            tracking-tight
            text-[var(--cream)]
          "
        >
          Sign in<span className="text-accent">.</span>
        </h2>

        <p className="text-secondary text-sm leading-relaxed mt-5">
          Access your BillBuddy workspace
          and continue managing your business.
        </p>
      </div>

      {/* REGISTRATION SUCCESS MESSAGE */}

      {registrationSuccess && (
        <div className="mb-6">
          <Alert
            type="success"
            title="Account created"
          >
            Your account has been created.
            Sign in to continue.
          </Alert>
        </div>
      )}

      {/* SERVER ERROR MESSAGE */}

      {serverError && (
        <div className="mb-6">
          <Alert
            type="error"
            title="Unable to sign in"
            onClose={() => setServerError("")}
          >
            {serverError}
          </Alert>
        </div>
      )}

      {/* LOGIN FORM */}

      <form
        onSubmit={handleSubmit}
        onKeyDown={handleKeyEvent}
        onKeyUp={handleKeyEvent}
        onBlur={(event) => {
          if (
            event.target.name === "password"
          ) {
            setCapsLockOn(false);
          }
        }}
        noValidate
        aria-busy={loading}
        className="space-y-6"
      >
        {/* EMAIL FIELD */}

        <EmailInput
          value={values.email}
          onChange={handleChange}
          error={errors.email}
          disabled={loading}
        />

        {/* PASSWORD FIELD */}

        <PasswordInput
          value={values.password}
          onChange={handleChange}
          error={errors.password}
          disabled={loading}
        />

        {/* CAPS LOCK WARNING */}

        {capsLockOn && (
          <p
            role="status"
            className="
              text-xs
              text-[var(--warning)]
              -mt-3
            "
          >
            Caps Lock is enabled.
          </p>
        )}

        {/* SUBMIT BUTTON */}

        <Button
          type="submit"
          variant="primary"
          loading={loading}
          disabled={loading}
          className="
            w-full min-h-[50px]
            justify-center
            text-sm font-semibold
          "
        >
          {loading ? (
            "Signing in..."
          ) : (
            <>
              Sign in

              <ArrowRight
                size={18}
                aria-hidden="true"
              />
            </>
          )}
        </Button>
      </form>

      {/* REGISTER LINK */}

      <div
        className="
          flex items-center justify-center
          flex-wrap gap-x-2 gap-y-1
          text-sm mt-8
        "
      >
        <span className="text-muted">
          Don't have an account?
        </span>

        <Link
          to="/register"
          state={{
            from: location.state?.from,
          }}
          className="
            auth-link
            font-medium
            text-[var(--accent-text)]
            hover:text-[var(--accent-hover)]
            transition-colors
          "
        >
          Create an account
        </Link>
      </div>

      {/* AUTHENTICATION INFORMATION */}

      <div
        className="
          flex items-center justify-center
          gap-2
          border-t border-[var(--border)]
          mt-9 pt-6
          text-xs text-muted
        "
      >
        <ShieldCheck
          size={16}
          strokeWidth={1.6}
          className="text-[var(--accent-text)]"
          aria-hidden="true"
        />

        <span>
          Sign in to your business workspace.
        </span>
      </div>
    </motion.div>
  );
}

/* =========================================
   RIGHT AUTHENTICATION PANEL
========================================= */

function LoginFormPanel() {
  return (
    <section
      className="
        auth-form-panel
        relative
        flex flex-col
        min-h-screen
      "
    >
      {/* TOP NAVIGATION */}

      <div
        className="
          flex items-center justify-between
          gap-4
          w-full
          px-6 py-6
          md:px-10 md:py-8
        "
      >
        {/* MOBILE BRAND */}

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

      {/* CENTERED LOGIN FORM */}

      <div
        className="
          flex flex-1
          items-center justify-center
          w-full
          px-6 py-12
          sm:px-10
        "
      >
        <div className="w-full max-w-[420px]">
          <LoginForm />
        </div>
      </div>

      {/* RIGHT PANEL FOOTER */}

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
   MAIN LOGIN PAGE
========================================= */

export default function Login() {
  const location = useLocation();

  const isAuthenticated =
    authStorage.isAuthenticated();

  /* PAGE TITLE */

  useEffect(() => {
    const previousTitle = document.title;

    document.title =
      "Sign In — BillBuddy";

    return () => {
      document.title = previousTitle;
    };
  }, []);

  /* REDIRECT AUTHENTICATED USERS */

  if (isAuthenticated) {
    return (
      <Navigate
        to={getRedirectPath(location)}
        replace
      />
    );
  }

  /* LOGIN PAGE LAYOUT */

  return (
    <main
      className="
        auth-layout
        min-h-screen
        bg-[var(--bg-primary)]
      "
    >
      {/* LEFT EDITORIAL PANEL */}

      <LoginEditorialPanel />

      {/* RIGHT LOGIN FORM PANEL */}

      <LoginFormPanel />
    </main>
  );
}
