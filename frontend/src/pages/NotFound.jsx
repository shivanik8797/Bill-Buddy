
import { useEffect } from "react";

import {
  Link,
  useLocation,
} from "react-router-dom";

import {
  motion,
  useReducedMotion,
} from "motion/react";

import {
  ArrowLeft,
  ArrowRight,
  House,
  LayoutDashboard,
  FileQuestion,
  ReceiptText,
  Users,
} from "lucide-react";

import Logo from "../components/Logo.jsx";

import {
  authStorage,
} from "../api.js";

/* =========================================
   BILLBUDDY — 404 NOT FOUND
   Theme: Editorial Minimalism
========================================= */

const QUICK_LINKS = [
  {
    label: "Dashboard",
    description: "Your business overview",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Invoices",
    description: "Manage your invoices",
    path: "/dashboard/invoices",
    icon: ReceiptText,
  },
  {
    label: "Customers",
    description: "Manage your customers",
    path: "/dashboard/customers",
    icon: Users,
  },
];

/* =========================================
   BACKGROUND DECORATION
========================================= */

function BackgroundDecoration() {
  return (
    <div
      aria-hidden="true"
      className="
        absolute inset-0
        overflow-hidden
        pointer-events-none
      "
    >
      <div
        className="
          absolute
          w-[600px] h-[600px]
          rounded-full
          top-[-300px] right-[-200px]
        "
        style={{
          background:
            "radial-gradient(circle, rgba(199,109,58,0.10), transparent 70%)",
        }}
      />

      <div
        className="
          absolute
          w-[500px] h-[500px]
          rounded-full
          bottom-[-250px] left-[-150px]
        "
        style={{
          background:
            "radial-gradient(circle, rgba(215,191,166,0.06), transparent 70%)",
        }}
      />

      {[300, 450, 600].map(
        (size) => (
          <div
            key={size}
            className="
              absolute rounded-full
              border
              border-[var(--border)]
              opacity-40
              left-1/2 top-1/2
              -translate-x-1/2
              -translate-y-1/2
            "
            style={{
              width: size,
              height: size,
            }}
          />
        )
      )}
    </div>
  );
}

/* =========================================
   HEADER
========================================= */

function NotFoundHeader({
  authenticated,
}) {
  return (
    <header
      className="
        relative z-10
        w-full
        border-b
        border-[var(--border)]
      "
    >
      <div
        className="
          max-w-[1440px]
          mx-auto
          px-5 sm:px-8 lg:px-12
          min-h-[76px]
          flex items-center
          justify-between gap-4
        "
      >
        <Logo
          to={
            authenticated
              ? "/dashboard"
              : "/"
          }
        />

        <Link
          to={
            authenticated
              ? "/dashboard"
              : "/"
          }
          className="
            btn btn-ghost
            text-sm
          "
        >
          <ArrowLeft size={16} />

          <span className="hidden sm:inline">
            {
              authenticated
                ? "Back to dashboard"
                : "Back to home"
            }
          </span>

          <span className="sm:hidden">
            Go back
          </span>
        </Link>
      </div>
    </header>
  );
}

/* =========================================
   ERROR ILLUSTRATION
========================================= */

function ErrorIllustration({
  reducedMotion,
}) {
  return (
    <div
      aria-hidden="true"
      className="
        relative
        flex items-center
        justify-center
        select-none
        mb-8
      "
    >
      <motion.div
        initial={
          reducedMotion
            ? false
            : {
                opacity: 0,
                scale: 0.94,
              }
        }
        animate={{
          opacity: 1,
          scale: 1,
        }}
        transition={{
          duration:
            reducedMotion ? 0 : 0.6,
        }}
        className="
          font-editorial
          leading-none
          tracking-[-0.07em]
          text-[130px]
          sm:text-[200px]
          lg:text-[250px]
          text-[var(--sand)]
          opacity-90
        "
      >
        4
        <span className="text-[var(--terracotta)]">
          0
        </span>
        4
      </motion.div>

      <motion.div
        animate={
          reducedMotion
            ? {}
            : {
                y: [0, -8, 0],
                rotate: [-8, -5, -8],
              }
        }
        transition={{
          duration: 4,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="
          absolute
          right-[5%]
          sm:right-[8%]
          bottom-1
          w-16 h-20
          sm:w-24 sm:h-28
          rounded-xl
          bg-[var(--cream)]
          shadow-2xl
          flex flex-col
          items-center
          justify-center
          gap-2
          border
          border-[var(--sand)]
        "
        style={{
          rotate: -8,
        }}
      >
        <FileQuestion
          size={32}
          strokeWidth={1.5}
          className="
            text-[var(--terracotta)]
          "
        />

        <div className="
          w-8 h-1 rounded-full
          bg-[var(--sand)]
        "/>

        <div className="
          w-5 h-1 rounded-full
          bg-[var(--sand)]
        "/>
      </motion.div>
    </div>
  );
}

/* =========================================
   REQUESTED PATH
========================================= */

function RequestedPath({
  pathname,
}) {
  return (
    <div
      className="
        inline-flex
        items-center gap-2
        max-w-full
        px-4 py-2
        rounded-lg
        border border-[var(--border)]
        bg-[var(--bg-secondary)]
      "
    >
      <span className="
        w-2 h-2 rounded-full
        bg-[var(--terracotta)]
        shrink-0
      "/>

      <span className="
        text-xs text-muted
        shrink-0
      ">
        Path:
      </span>

      <code
        title={pathname}
        className="
          text-xs
          text-[var(--sand)]
          truncate
          min-w-0
        "
      >
        {pathname}
      </code>
    </div>
  );
}

/* =========================================
   QUICK NAVIGATION
========================================= */

function QuickNavigation() {
  return (
    <section
      aria-label="Suggested destinations"
      className="
        w-full max-w-3xl
        mx-auto mt-12
      "
    >
      <div className="
        flex items-center
        gap-4 mb-5
      ">
        <div className="
          h-px flex-1
          bg-[var(--border)]
        "/>

        <span className="
          eyebrow whitespace-nowrap
        ">
          Continue working
        </span>

        <div className="
          h-px flex-1
          bg-[var(--border)]
        "/>
      </div>

      <div className="
        grid grid-cols-1
        sm:grid-cols-3 gap-3
      ">
        {QUICK_LINKS.map((item) => {
          const Icon = item.icon;

          return (
            <Link
              key={item.path}
              to={item.path}
              className="
                group
                flex items-center
                gap-3 p-4
                rounded-xl
                border
                border-[var(--border)]
                bg-[var(--bg-secondary)]
                hover:border-[var(--terracotta)]
                transition-colors
                text-left
              "
            >
              <div className="
                w-10 h-10
                rounded-lg
                shrink-0
                flex items-center
                justify-center
                bg-[var(--accent-soft)]
                text-[var(--accent-text)]
              ">
                <Icon
                  size={19}
                  strokeWidth={1.7}
                />
              </div>

              <div className="
                min-w-0 flex-1
              ">
                <p className="
                  text-sm font-medium
                ">
                  {item.label}
                </p>

                <p className="
                  text-[10px]
                  text-muted mt-1
                ">
                  {item.description}
                </p>
              </div>

              <ArrowRight
                size={15}
                className="
                  text-muted
                  shrink-0
                  group-hover:text-[var(--accent-text)]
                  transition-colors
                "
              />
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* =========================================
   FOOTER
========================================= */

function NotFoundFooter() {
  return (
    <footer className="
      relative z-10
      border-t border-[var(--border)]
    ">
      <div className="
        max-w-[1440px]
        mx-auto
        px-5 sm:px-8 lg:px-12
        py-5
        flex flex-wrap
        items-center
        justify-between gap-3
      ">
        <p className="
          text-xs text-muted
        ">
          © {new Date().getFullYear()} BillBuddy.
        </p>

        <p className="
          text-xs text-muted
        ">
          Billing, Simplified.
        </p>
      </div>
    </footer>
  );
}

/* =========================================
   MAIN NOT FOUND PAGE
========================================= */

export default function NotFound() {
  const location = useLocation();

  const reducedMotion =
    useReducedMotion();

  const authenticated =
    authStorage.isAuthenticated();

  useEffect(() => {
    const previousTitle =
      document.title;

    document.title =
      "404 — Page Not Found | BillBuddy";

    return () => {
      document.title =
        previousTitle;
    };
  }, []);

  return (
    <div className="
      relative
      min-h-screen
      flex flex-col
      overflow-hidden
      bg-[var(--bg-primary)]
      text-[var(--text-primary)]
    ">
      <BackgroundDecoration />

      <NotFoundHeader
        authenticated={authenticated}
      />

      <main className="
        relative z-10
        flex-1
        flex flex-col
        items-center
        justify-center
        px-5 sm:px-8
        py-16 lg:py-20
      ">
        <motion.div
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
            duration:
              reducedMotion ? 0 : 0.5,
          }}
          className="
            w-full max-w-3xl
            mx-auto text-center
          "
        >
          <div className="
            eyebrow mb-4
            flex items-center
            justify-center gap-2
          ">
            <span className="
              w-2 h-2 rounded-full
              bg-[var(--terracotta)]
            "/>

            Error 404
          </div>

          <ErrorIllustration
            reducedMotion={reducedMotion}
          />

          <h1 className="
            font-editorial
            text-4xl
            sm:text-5xl
            lg:text-6xl
            leading-tight
            tracking-tight
          ">
            This page went
            <br />

            <span className="
              italic
              text-[var(--accent-text)]
            ">
              off the books.
            </span>
          </h1>

          <p className="
            max-w-md
            mx-auto mt-5
            text-sm sm:text-base
            text-secondary
            leading-relaxed
          ">
            The page you are looking for
            may have been moved, removed,
            or never existed. Let us get
            you back to the right place.
          </p>

          <div className="mt-5">
            <RequestedPath
              pathname={location.pathname}
            />
          </div>

          <div className="
            flex flex-wrap
            items-center
            justify-center
            gap-3 mt-8
          ">
            {authenticated ? (
              <>
                <Link
                  to="/dashboard"
                  className="btn btn-primary"
                >
                  <LayoutDashboard size={18} />

                  Back to dashboard

                  <ArrowRight size={16} />
                </Link>

                <Link
                  to="/"
                  className="btn btn-secondary"
                >
                  <House size={17} />

                  Home
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/"
                  className="btn btn-primary"
                >
                  <House size={18} />

                  Back to home

                  <ArrowRight size={16} />
                </Link>

                <Link
                  to="/login"
                  className="btn btn-secondary"
                >
                  Sign in
                </Link>
              </>
            )}
          </div>

          {authenticated && (
            <QuickNavigation />
          )}
        </motion.div>
      </main>

      <NotFoundFooter />
    </div>
  );
}
