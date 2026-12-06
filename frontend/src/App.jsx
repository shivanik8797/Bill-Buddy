
import {
  Component,
  lazy,
  Suspense,
  useEffect,
} from "react";

import {
  Routes,
  Route,
  useLocation,
} from "react-router-dom";

import {
  AlertTriangle,
  RefreshCw,
  House,
} from "lucide-react";

/* =========================================
   CORE COMPONENTS
========================================= */

import ProtectedRoute from "./components/ProtectedRoute.jsx";

import DashboardLayout from "./components/DashboardLayout.jsx";

import Logo from "./components/Logo.jsx";

import {
  LoadingState,
} from "./components/UI.jsx";

/* =========================================
   PUBLIC PAGES
========================================= */

const Landing = lazy(
  () => import("./pages/Landing.jsx")
);

const Login = lazy(
  () => import("./pages/Login.jsx")
);

const Register = lazy(
  () => import("./pages/Register.jsx")
);

/* =========================================
   DASHBOARD PAGES
========================================= */

const Dashboard = lazy(
  () => import("./pages/Dashboard.jsx")
);

const Invoices = lazy(
  () => import("./pages/Invoices.jsx")
);

const InvoiceBuilder = lazy(
  () => import("./pages/InvoiceBuilder.jsx")
);

const InvoiceDetails = lazy(
  () => import("./pages/InvoiceDetails.jsx")
);

const Customers = lazy(
  () => import("./pages/Customers.jsx")
);

const Products = lazy(
  () => import("./pages/Products.jsx")
);

const Payments = lazy(
  () => import("./pages/Payments.jsx")
);

const Settings = lazy(
  () => import("./pages/Settings.jsx")
);

/* =========================================
   ERROR PAGE
========================================= */

const NotFound = lazy(
  () => import("./pages/NotFound.jsx")
);

/* =========================================
   GLOBAL ERROR BOUNDARY

   Prevents rendering errors from leaving
   the entire application blank.
========================================= */

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);

    this.state = {
      hasError: false,
      error: null,
    };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error, errorInfo) {
    if (import.meta.env.DEV) {
      console.error(
        "BillBuddy application error:",
        error,
        errorInfo
      );
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <ApplicationError
          error={this.state.error}
        />
      );
    }

    return this.props.children;
  }
}

/* =========================================
   APPLICATION ERROR SCREEN
========================================= */

function ApplicationError({ error }) {
  return (
    <div className="
      min-h-screen
      flex flex-col
      bg-[var(--bg-primary)]
      text-[var(--text-primary)]
    ">
      <header className="
        border-b
        border-[var(--border)]
        px-6 sm:px-10 py-5
      ">
        <Logo to={null} />
      </header>

      <main className="
        flex-1
        flex items-center
        justify-center
        px-5 py-12
      ">
        <div className="
          w-full max-w-lg
          text-center
        ">
          <div className="
            w-20 h-20
            rounded-2xl
            mx-auto mb-6
            flex items-center
            justify-center
            bg-[var(--accent-soft)]
            border border-[var(--border)]
          ">
            <AlertTriangle
              size={36}
              strokeWidth={1.5}
              className="
                text-[var(--accent-text)]
              "
            />
          </div>

          <p className="eyebrow mb-3">
            Application error
          </p>

          <h1 className="
            font-editorial
            text-4xl sm:text-5xl
            leading-tight
          ">
            Something went wrong.
          </h1>

          <p className="
            text-sm text-secondary
            leading-relaxed
            mt-5
          ">
            BillBuddy encountered an
            unexpected error. Try
            reloading the application
            or returning to the home page.
          </p>

          {import.meta.env.DEV &&
            error?.message && (
              <div className="
                mt-6 p-4
                text-left
                rounded-lg
                border border-[var(--border)]
                bg-[var(--bg-secondary)]
              ">
                <p className="
                  text-xs
                  text-[var(--danger)]
                  font-medium mb-2
                ">
                  Development error details
                </p>

                <pre className="
                  text-xs text-muted
                  whitespace-pre-wrap
                  break-words
                  max-h-40
                  overflow-auto
                ">
                  {error.message}
                </pre>
              </div>
            )}

          <div className="
            flex flex-wrap
            items-center
            justify-center
            gap-3 mt-8
          ">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                window.location.reload()
              }
            >
              <RefreshCw size={17} />

              Reload application
            </button>

            <a
              href="/"
              className="btn btn-secondary"
            >
              <House size={17} />

              Back to home
            </a>
          </div>
        </div>
      </main>

      <footer className="
        border-t
        border-[var(--border)]
        px-6 py-5
        text-center
      ">
        <p className="
          text-xs text-muted
        ">
          BillBuddy — Billing, Simplified.
        </p>
      </footer>
    </div>
  );
}

/* =========================================
   APPLICATION LOADING SCREEN
========================================= */

function ApplicationLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="
        min-h-screen
        flex flex-col
        items-center
        justify-center
        bg-[var(--bg-primary)]
        text-[var(--text-primary)]
        px-5
      "
    >
      <Logo
        size="lg"
        to={null}
      />

      <div className="mt-8">
        <div
          className="spinner"
          aria-hidden="true"
        />
      </div>

      <p className="
        text-sm text-muted
        mt-5
      ">
        Loading your workspace...
      </p>

      <div className="
        w-40 h-1
        rounded-full
        bg-[var(--border)]
        mt-5 overflow-hidden
      ">
        <div className="
          w-full h-full
          bg-[var(--terracotta)]
          opacity-60
          animate-pulse
        "/>
      </div>
    </div>
  );
}

/* =========================================
   ROUTE SCROLL MANAGEMENT
========================================= */

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant",
    });

    const dashboardContent =
      document.querySelector(
        ".dashboard-content"
      );

    if (dashboardContent) {
      dashboardContent.scrollTop = 0;
    }
  }, [pathname]);

  return null;
}

/* =========================================
   DASHBOARD PAGE LOADER

   Keeps the dashboard sidebar and header
   mounted while a page is loading.
========================================= */

function WorkspacePage({ children }) {
  return (
    <Suspense
      fallback={
        <LoadingState
          message="Loading page..."
        />
      }
    >
      {children}
    </Suspense>
  );
}

/* =========================================
   APPLICATION ROUTES
========================================= */

function AppRoutes() {
  const location = useLocation();

  return (
    <ErrorBoundary key={location.pathname}>
      <Suspense
        fallback={<ApplicationLoading />}
      >
        <Routes>

          {/* ==============================
              PUBLIC ROUTES
          ============================== */}

          <Route
            path="/"
            element={<Landing />}
          />

          <Route
            path="/login"
            element={<Login />}
          />

          <Route
            path="/register"
            element={<Register />}
          />

          {/* ==============================
              PROTECTED DASHBOARD ROUTES
          ============================== */}

          <Route
            element={<ProtectedRoute />}
          >
            <Route
              path="/dashboard"
              element={<DashboardLayout />}
            >

              {/* DASHBOARD OVERVIEW */}

              <Route
                index
                element={
                  <WorkspacePage>
                    <Dashboard />
                  </WorkspacePage>
                }
              />

              {/* INVOICE MANAGEMENT */}

              <Route
                path="invoices"
                element={
                  <WorkspacePage>
                    <Invoices />
                  </WorkspacePage>
                }
              />

              {/* CREATE INVOICE */}

              <Route
                path="invoices/new"
                element={
                  <WorkspacePage>
                    <InvoiceBuilder
                      key="new-invoice"
                    />
                  </WorkspacePage>
                }
              />

              {/* EDIT DRAFT INVOICE */}

              <Route
                path="invoices/:id/edit"
                element={
                  <WorkspacePage>
                    <InvoiceBuilder
                      key="edit-invoice"
                    />
                  </WorkspacePage>
                }
              />

              {/* VIEW INVOICE DETAILS */}

              <Route
                path="invoices/:id"
                element={
                  <WorkspacePage>
                    <InvoiceDetails />
                  </WorkspacePage>
                }
              />

              {/* CUSTOMER MANAGEMENT */}

              <Route
                path="customers"
                element={
                  <WorkspacePage>
                    <Customers />
                  </WorkspacePage>
                }
              />

              {/* PRODUCT MANAGEMENT */}

              <Route
                path="products"
                element={
                  <WorkspacePage>
                    <Products />
                  </WorkspacePage>
                }
              />

              {/* PAYMENT MANAGEMENT */}

              <Route
                path="payments"
                element={
                  <WorkspacePage>
                    <Payments />
                  </WorkspacePage>
                }
              />

              {/* BUSINESS SETTINGS */}

              <Route
                path="settings"
                element={
                  <WorkspacePage>
                    <Settings />
                  </WorkspacePage>
                }
              />

            </Route>
          </Route>

          {/* ==============================
              GLOBAL 404 ROUTE
          ============================== */}

          <Route
            path="*"
            element={<NotFound />}
          />

        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

/* =========================================
   ROOT APPLICATION

   BrowserRouter is already configured
   inside main.jsx.

   Do not add another BrowserRouter here.
========================================= */

export default function App() {
  return (
    <>
      <ScrollToTop />

      <AppRoutes />
    </>
  );
}
