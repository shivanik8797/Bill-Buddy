
import { useEffect, useState } from "react";

import {
  NavLink,
  Link,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";

import {
  LayoutDashboard,
  FileText,
  Users,
  Package,
  Wallet,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Plus,
  LogOut,
  ChevronRight,
} from "lucide-react";

import { motion } from "motion/react";

import Logo from "./Logo.jsx";
import { authStorage } from "../api.js";

/* =========================================
   SIDEBAR NAVIGATION
========================================= */

const workspaceLinks = [
  {
    label: "Overview",
    path: "/dashboard",
    icon: LayoutDashboard,
    end: true,
  },
  {
    label: "Invoices",
    path: "/dashboard/invoices",
    icon: FileText,
  },
  {
    label: "Customers",
    path: "/dashboard/customers",
    icon: Users,
  },
  {
    label: "Products & Services",
    path: "/dashboard/products",
    icon: Package,
  },
  {
    label: "Payments",
    path: "/dashboard/payments",
    icon: Wallet,
  },
];

const preferenceLinks = [
  {
    label: "Settings",
    path: "/dashboard/settings",
    icon: Settings,
  },
];

/* =========================================
   PAGE TITLES
========================================= */

const pageTitles = {
  "/dashboard": "Overview",
  "/dashboard/invoices": "Invoices",
  "/dashboard/invoices/new": "New Invoice",
  "/dashboard/customers": "Customers",
  "/dashboard/products": "Products & Services",
  "/dashboard/payments": "Payments",
  "/dashboard/settings": "Settings",
};

function getPageTitle(pathname) {
  if (pageTitles[pathname]) {
    return pageTitles[pathname];
  }

  if (pathname.startsWith("/dashboard/invoices/")) {
    return "Invoice Details";
  }

  if (pathname.startsWith("/dashboard/customers/")) {
    return "Customer Details";
  }

  return "Workspace";
}

/* =========================================
   USER INITIALS
========================================= */

function getInitials(name) {
  if (!name) return "U";

  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0].toUpperCase())
      .join("") || "U"
  );
}

/* =========================================
   NAVIGATION ITEM
========================================= */

function SidebarLink({
  item,
  collapsed,
  onNavigate,
}) {
  const Icon = item.icon;

  return (
    <NavLink
      to={item.path}
      end={item.end || false}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      aria-label={item.label}
      className={({ isActive }) =>
        `sidebar-link ${isActive ? "active" : ""}`
      }
    >
      <Icon size={19} strokeWidth={1.7} />

      <span className="sidebar-label text-[13px] font-medium">
        {item.label}
      </span>
    </NavLink>
  );
}

/* =========================================
   MAIN DASHBOARD LAYOUT
========================================= */

export default function DashboardLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(
    () =>
      localStorage.getItem(
        "billbuddy_sidebar_collapsed"
      ) === "true"
  );

  const [mobileOpen, setMobileOpen] =
    useState(false);

  const [user, setUser] = useState(
    () => authStorage.getUser()
  );

  const [isMobile, setIsMobile] = useState(
    () => window.innerWidth <= 768
  );

  const pageTitle = getPageTitle(location.pathname);

  const userName =
    user?.name ||
    user?.fullName ||
    "Your Account";

  const userEmail =
    user?.email || "BillBuddy Workspace";

  const visuallyCollapsed =
    collapsed && !isMobile;

  /* =========================================
     RESPONSIVE SCREEN DETECTION
  ========================================= */

  useEffect(() => {
    const mediaQuery =
      window.matchMedia("(max-width: 768px)");

    function handleResize(event) {
      setIsMobile(event.matches);

      if (!event.matches) {
        setMobileOpen(false);
      }
    }

    mediaQuery.addEventListener(
      "change",
      handleResize
    );

    return () => {
      mediaQuery.removeEventListener(
        "change",
        handleResize
      );
    };
  }, []);

  /* =========================================
     PERSIST SIDEBAR PREFERENCE
  ========================================= */

  useEffect(() => {
    localStorage.setItem(
      "billbuddy_sidebar_collapsed",
      String(collapsed)
    );
  }, [collapsed]);

  /* =========================================
     CLOSE MOBILE MENU ON NAVIGATION
  ========================================= */

  useEffect(() => {
    setMobileOpen(false);
    setUser(authStorage.getUser());
  }, [location.pathname]);

  /* =========================================
     CLOSE MOBILE MENU WITH ESCAPE
  ========================================= */

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    }

    window.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, []);

  /* =========================================
     MOBILE SCROLL LOCK
  ========================================= */

  useEffect(() => {
    if (!mobileOpen) return;

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow =
        previousOverflow;
    };
  }, [mobileOpen]);

  /* =========================================
     SIDEBAR CONTROLS
  ========================================= */

  function toggleSidebar() {
    if (isMobile) {
      setMobileOpen((previous) => !previous);
      return;
    }

    setCollapsed((previous) => !previous);
  }

  function closeMobileSidebar() {
    setMobileOpen(false);
  }

  /* =========================================
     LOGOUT
  ========================================= */

  function handleLogout() {
    authStorage.clearSession();

    navigate("/login", {
      replace: true,
    });
  }

  /* =========================================
     RENDER
  ========================================= */

  return (
    <div
      className={[
        "dashboard-layout",
        visuallyCollapsed
          ? "sidebar-collapsed"
          : "",
      ].join(" ")}
    >
      {/* MOBILE SIDEBAR OVERLAY */}

      {mobileOpen && isMobile && (
        <div
          className="mobile-sidebar-overlay"
          onClick={closeMobileSidebar}
          aria-hidden="true"
        />
      )}

      {/* =====================================
          SIDEBAR
      ====================================== */}

      <aside
        id="dashboard-sidebar"
        className={[
          "dashboard-sidebar",
          mobileOpen ? "mobile-open" : "",
        ].join(" ")}
        aria-label="Dashboard sidebar"
        inert={isMobile && !mobileOpen}
      >
        {/* SIDEBAR BRAND */}

        <div className="sidebar-brand justify-between gap-3">
          <Logo
            collapsed={visuallyCollapsed}
            size="md"
            to="/dashboard"
          />

          {isMobile && (
            <button
              type="button"
              className="btn-icon"
              onClick={closeMobileSidebar}
              aria-label="Close navigation"
            >
              <X size={19} />
            </button>
          )}
        </div>

        {/* SIDEBAR NAVIGATION */}

        <nav
          className="sidebar-navigation flex-1"
          aria-label="Main navigation"
        >
          <div className="sidebar-section-label">
            Workspace
          </div>

          {workspaceLinks.map((item) => (
            <SidebarLink
              key={item.path}
              item={item}
              collapsed={visuallyCollapsed}
              onNavigate={closeMobileSidebar}
            />
          ))}

          <div className="sidebar-section-label mt-7">
            Preferences
          </div>

          {preferenceLinks.map((item) => (
            <SidebarLink
              key={item.path}
              item={item}
              collapsed={visuallyCollapsed}
              onNavigate={closeMobileSidebar}
            />
          ))}
        </nav>

        {/* SIDEBAR FOOTER */}

        <div className="sidebar-footer">

          {/* USER PROFILE */}

          <div
            className={[
              "flex items-center gap-3 mb-4",
              visuallyCollapsed
                ? "justify-center"
                : "",
            ].join(" ")}
          >
            <div
              className="
                flex items-center justify-center
                w-10 h-10 shrink-0
                rounded-xl
                bg-[var(--accent-soft)]
                text-[var(--accent-text)]
                text-sm font-semibold
              "
              aria-hidden="true"
            >
              {getInitials(userName)}
            </div>

            <div className="sidebar-label min-w-0">
              <p className="truncate text-[13px] font-medium">
                {userName}
              </p>

              <p className="truncate text-[11px] text-muted">
                {userEmail}
              </p>
            </div>
          </div>

          {/* LOGOUT BUTTON */}

          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="
              sidebar-link
              w-full
              hover:text-[var(--danger)]
            "
          >
            <LogOut
              size={18}
              strokeWidth={1.7}
            />

            <span className="sidebar-label text-[13px]">
              Sign out
            </span>
          </button>
        </div>
      </aside>

      {/* =====================================
          MAIN WORKSPACE
      ====================================== */}

      <div className="dashboard-main">

        {/* DASHBOARD HEADER */}

        <header className="dashboard-header">

          {/* LEFT HEADER */}

          <div className="flex items-center gap-4 min-w-0">

            <button
              type="button"
              onClick={toggleSidebar}
              className="btn-icon"
              aria-label={
                isMobile
                  ? "Open navigation"
                  : collapsed
                    ? "Expand sidebar"
                    : "Collapse sidebar"
              }
              aria-controls="dashboard-sidebar"
              aria-expanded={
                isMobile
                  ? mobileOpen
                  : !collapsed
              }
            >
              {isMobile ? (
                <Menu size={20} />
              ) : collapsed ? (
                <PanelLeftOpen size={19} />
              ) : (
                <PanelLeftClose size={19} />
              )}
            </button>

            {/* BREADCRUMBS */}

            <div className="flex items-center gap-2 min-w-0">

              <Link
                to="/dashboard"
                className="
                  hidden sm:inline
                  text-muted text-xs
                  hover:text-[var(--cream)]
                  transition-colors
                "
              >
                Workspace
              </Link>

              <ChevronRight
                size={13}
                className="hidden sm:block text-muted"
              />

              <span className="truncate text-sm font-medium">
                {pageTitle}
              </span>
            </div>
          </div>

          {/* RIGHT HEADER */}

          <div className="flex items-center gap-3 shrink-0">

            {/* NEW INVOICE */}

            <Link
              to="/dashboard/invoices/new"
              className="btn btn-primary"
              aria-label="Create new invoice"
            >
              <Plus size={18} strokeWidth={2} />

              <span className="hidden sm:inline">
                New Invoice
              </span>

              <span className="sm:hidden">
                New
              </span>
            </Link>

            {/* PROFILE SHORTCUT */}

            <Link
              to="/dashboard/settings"
              title="Account settings"
              aria-label="Account settings"
              className="
                hidden sm:flex
                items-center justify-center
                w-10 h-10
                rounded-xl
                border border-[var(--border)]
                bg-[var(--bg-secondary)]
                text-[var(--accent-text)]
                text-sm font-semibold
                hover:border-[var(--terracotta)]
                transition-colors
              "
            >
              {getInitials(userName)}
            </Link>
          </div>
        </header>

        {/* ===================================
            PAGE CONTENT
        ==================================== */}

        <main className="dashboard-content">

          <motion.div
            key={location.pathname}
            initial={{
              opacity: 0,
              y: 8,
            }}
            animate={{
              opacity: 1,
              y: 0,
            }}
            transition={{
              duration: 0.25,
              ease: "easeOut",
            }}
          >
            <Outlet />
          </motion.div>

        </main>

        {/* WORKSPACE FOOTER */}

        <footer
          className="
            flex flex-wrap
            items-center justify-between
            gap-3
            px-7 py-5
            border-t border-[var(--border)]
            text-[11px] text-muted
          "
        >
          <span>
            © {new Date().getFullYear()} BillBuddy.
          </span>

          <span>
            Billing, Simplified.
          </span>
        </footer>

      </div>
    </div>
  );
}
