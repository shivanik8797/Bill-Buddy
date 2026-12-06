
import {
  lazy,
  Suspense,
  useEffect,
  useState,
} from "react";

import { Link } from "react-router-dom";

import {
  motion,
  useReducedMotion,
} from "motion/react";

import {
  ArrowRight,
  ArrowUpRight,
  FileText,
  Users,
  Package,
  Wallet,
  ChartNoAxesCombined,
  Download,
  Menu,
  X,
  Check,
  ReceiptText,
  Plus,
  Minus,
  ShieldCheck,
  Layers3,
} from "lucide-react";

import Logo from "../components/Logo.jsx";

import { authStorage } from "../api.js";

import {
  INVOICE_TEMPLATES,
} from "../components/InvoicePreview.jsx";

const HeroScene = lazy(
  () => import("../components/HeroScene.jsx")
);

/* =========================================
   BILLBUDDY — PUBLIC LANDING PAGE
   Design: Dual-tone Editorial Minimalism
========================================= */

/* =========================================
   LANDING PAGE DATA
========================================= */

const navigationLinks = [
  {
    label: "Features",
    href: "#features",
  },
  {
    label: "How it works",
    href: "#how-it-works",
  },
  {
    label: "Templates",
    href: "#templates",
  },
];

const features = [
  {
    number: "01",
    icon: FileText,
    title: "Professional invoices",
    description:
      "Create polished invoices with customizable templates, taxes, discounts and business information.",
  },
  {
    number: "02",
    icon: Users,
    title: "Customer management",
    description:
      "Organize customer information and keep billing records accessible in one workspace.",
  },
  {
    number: "03",
    icon: Package,
    title: "Products & services",
    description:
      "Build a reusable catalogue of products and services to make invoice creation faster.",
  },
  {
    number: "04",
    icon: Wallet,
    title: "Payment tracking",
    description:
      "Record payments, monitor outstanding balances and keep track of overdue invoices.",
  },
  {
    number: "05",
    icon: ChartNoAxesCombined,
    title: "Business insights",
    description:
      "Understand your revenue, invoice activity and payment status through a focused dashboard.",
  },
  {
    number: "06",
    icon: Download,
    title: "PDF downloads",
    description:
      "Download professional, print-friendly invoices that are ready to share with your customers.",
  },
];

const steps = [
  {
    number: "01",
    title: "Set up your business",
    description:
      "Add your business identity, contact information and preferred payment details.",
  },
  {
    number: "02",
    title: "Create your invoice",
    description:
      "Choose a customer, add products or services, select a template and review your invoice.",
  },
  {
    number: "03",
    title: "Issue and track",
    description:
      "Download your invoice, share it with your customer and record payments as they arrive.",
  },
];

const faqs = [
  {
    question: "Who is BillBuddy designed for?",
    answer:
      "BillBuddy is designed for freelancers, independent professionals, small businesses and service providers who need a straightforward way to manage invoices and payments.",
  },
  {
    question: "Can I download invoices as PDFs?",
    answer:
      "Yes. BillBuddy is designed to generate downloadable, print-friendly PDF invoices using your selected invoice template.",
  },
  {
    question: "Can I customize my invoices?",
    answer:
      "You can add your business information, customer details, logo, invoice items, discounts, taxes, notes and payment instructions. Four visual templates are available.",
  },
  {
    question: "Does BillBuddy process online payments?",
    answer:
      "BillBuddy tracks payments that you record manually. Direct payment gateway integration is not part of the initial release.",
  },
  {
    question: "Can I manage multiple customers?",
    answer:
      "Yes. You can maintain customer records and create separate invoices for each customer within your business workspace.",
  },
  {
    question: "Does BillBuddy support GST?",
    answer:
      "The initial version supports GSTIN fields and configurable invoice-level tax rates. Full statutory GST compliance, tax filing and automated CGST, SGST or IGST calculations are not included in the initial release.",
  },
];

/* =========================================
   REUSABLE SCROLL REVEAL
========================================= */

function Reveal({
  children,
  className = "",
  delay = 0,
}) {
  const reducedMotion = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={
        reducedMotion
          ? false
          : {
              opacity: 0,
              y: 24,
            }
      }
      whileInView={{
        opacity: 1,
        y: 0,
      }}
      viewport={{
        once: true,
        amount: 0.12,
      }}
      transition={{
        duration: reducedMotion ? 0 : 0.55,
        delay: reducedMotion ? 0 : delay,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {children}
    </motion.div>
  );
}

/* =========================================
   NAVIGATION BAR
========================================= */

function LandingNavbar({
  isAuthenticated,
}) {
  const [mobileOpen, setMobileOpen] =
    useState(false);

  const [scrolled, setScrolled] =
    useState(false);

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 20);
    }

    handleScroll();

    window.addEventListener(
      "scroll",
      handleScroll,
      { passive: true }
    );

    return () => {
      window.removeEventListener(
        "scroll",
        handleScroll
      );
    };
  }, []);

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    }

    function handleResize() {
      if (window.innerWidth >= 1024) {
        setMobileOpen(false);
      }
    }

    window.addEventListener(
      "keydown",
      handleEscape
    );

    window.addEventListener(
      "resize",
      handleResize
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleEscape
      );

      window.removeEventListener(
        "resize",
        handleResize
      );
    };
  }, []);

  return (
    <header
      className="landing-navbar"
      style={{
        background: scrolled
          ? "rgba(36,33,30,0.96)"
          : "var(--charcoal)",

        borderBottom: scrolled
          ? "1px solid var(--border)"
          : "1px solid transparent",

        backdropFilter: scrolled
          ? "blur(16px)"
          : "none",
      }}
    >
      <div
        className="
          section-container
          flex items-center justify-between
          gap-5 min-h-[76px]
        "
      >
        <Logo to="/" />

        {/* DESKTOP NAVIGATION */}

        <nav
          className="
            hidden lg:flex
            items-center gap-8
          "
          aria-label="Main navigation"
        >
          {navigationLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="
                text-sm text-secondary
                hover:text-[var(--cream)]
                transition-colors
              "
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* DESKTOP ACTIONS */}

        <div className="hidden lg:flex items-center gap-3">
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className="btn btn-primary"
            >
              Open Dashboard
              <ArrowUpRight size={17} />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="btn btn-ghost"
              >
                Sign in
              </Link>

              <Link
                to="/register"
                className="btn btn-primary"
              >
                Get started
                <ArrowUpRight size={17} />
              </Link>
            </>
          )}
        </div>

        {/* MOBILE MENU BUTTON */}

        <button
          type="button"
          className="btn-icon lg:hidden"
          aria-label={
            mobileOpen
              ? "Close navigation"
              : "Open navigation"
          }
          aria-expanded={mobileOpen}
          aria-controls="landing-mobile-menu"
          onClick={() =>
            setMobileOpen((previous) => !previous)
          }
        >
          {mobileOpen ? (
            <X size={23} />
          ) : (
            <Menu size={23} />
          )}
        </button>
      </div>

      {/* MOBILE NAVIGATION */}

      {mobileOpen && (
        <nav
          id="landing-mobile-menu"
          aria-label="Mobile navigation"
          className="
            lg:hidden
            border-t border-[var(--border)]
            bg-[var(--charcoal)]
            px-6 py-6
          "
        >
          <div className="flex flex-col gap-5">
            {navigationLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm text-secondary"
                onClick={() => setMobileOpen(false)}
              >
                {link.label}
              </a>
            ))}

            <div className="border-t border-[var(--border)] pt-5 flex flex-col gap-3">
              {isAuthenticated ? (
                <Link
                  to="/dashboard"
                  className="btn btn-primary"
                  onClick={() => setMobileOpen(false)}
                >
                  Open Dashboard
                  <ArrowRight size={17} />
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="btn btn-outline"
                    onClick={() => setMobileOpen(false)}
                  >
                    Sign in
                  </Link>

                  <Link
                    to="/register"
                    className="btn btn-primary"
                    onClick={() => setMobileOpen(false)}
                  >
                    Get started
                    <ArrowRight size={17} />
                  </Link>
                </>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}

/* =========================================
   HERO LOADING PLACEHOLDER
========================================= */

function HeroPlaceholder() {
  return (
    <div
      className="
        hero-canvas
        flex items-center justify-center
      "
      aria-hidden="true"
    >
      <div
        className="
          w-48 h-64 rounded-xl
          bg-[var(--cream)]
          text-[var(--charcoal)]
          rotate-[-8deg] p-6
          shadow-2xl
        "
      >
        <ReceiptText
          size={28}
          className="text-[var(--terracotta)]"
        />

        <p className="font-editorial text-4xl mt-5">
          Invoice
        </p>

        <div className="space-y-3 mt-6">
          <div className="h-2 rounded bg-[#d7bfa6]" />
          <div className="h-2 w-3/4 rounded bg-[#d7bfa6]" />
          <div className="h-2 w-1/2 rounded bg-[#d7bfa6]" />
        </div>

        <p className="text-xl font-semibold mt-7">
          ₹24,500
        </p>
      </div>
    </div>
  );
}

/* =========================================
   HERO SECTION
========================================= */

function HeroSection({ ctaPath, ctaLabel }) {
  const reducedMotion = useReducedMotion();

  return (
    <section className="landing-hero section-dark">
      <div className="section-container">
        <div className="hero-grid items-center">
          {/* HERO TEXT */}

          <motion.div
            initial={
              reducedMotion
                ? false
                : {
                    opacity: 0,
                    y: 20,
                  }
            }
            animate={{
              opacity: 1,
              y: 0,
            }}
            transition={{
              duration: reducedMotion ? 0 : 0.7,
              ease: "easeOut",
            }}
            className="relative z-10 py-10"
          >
            <div
              className="
                inline-flex items-center gap-2
                mb-7 px-3 py-2 rounded-full
                border border-[var(--border-light)]
              "
            >
              <span
                className="
                  w-2 h-2 rounded-full
                  bg-[var(--terracotta)]
                "
              />

              <span className="text-[10px] tracking-[0.15em] uppercase text-sand">
                Billing, reimagined
              </span>
            </div>

            <h1 className="display-heading">
              Less paperwork.
              <br />

              More business.
              <br />

              <span
                className="italic"
                style={{
                  color: "var(--terracotta)",
                }}
              >
                Better billing.
              </span>
            </h1>

            <p
              className="
                text-secondary
                text-base md:text-lg
                leading-relaxed
                max-w-[490px] mt-7
              "
            >
              Create professional invoices, manage
              your customers and track payments —
              all from one beautifully organized
              workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 mt-9">
              <Link
                to={ctaPath}
                className="btn btn-primary"
              >
                {ctaLabel}
                <ArrowRight size={18} />
              </Link>

              <a
                href="#features"
                className="btn btn-outline"
              >
                Explore features
              </a>
            </div>

            <div
              className="
                flex flex-wrap gap-x-5 gap-y-3
                mt-8 text-xs text-muted
              "
            >
              {[
                "Simple workflow",
                "Professional PDFs",
                "Built for small businesses",
              ].map((item) => (
                <span
                  key={item}
                  className="flex items-center gap-2"
                >
                  <Check
                    size={14}
                    className="text-[var(--accent-text)]"
                  />

                  {item}
                </span>
              ))}
            </div>
          </motion.div>

          {/* 3D HERO ANIMATION */}

          <motion.div
            initial={
              reducedMotion
                ? false
                : {
                    opacity: 0,
                    scale: 0.96,
                  }
            }
            animate={{
              opacity: 1,
              scale: 1,
            }}
            transition={{
              duration: reducedMotion ? 0 : 0.8,
              delay: reducedMotion ? 0 : 0.15,
            }}
            className="relative min-w-0"
          >
            <Suspense
              fallback={<HeroPlaceholder />}
            >
              <HeroScene />
            </Suspense>
          </motion.div>
        </div>

        {/* HERO BOTTOM STRIP */}

        <div
          className="
            flex flex-wrap items-center
            justify-center gap-x-10 gap-y-4
            border-t border-[var(--border)]
            py-7
          "
        >
          {[
            {
              icon: FileText,
              label: "Professional invoices",
            },
            {
              icon: Users,
              label: "Customer management",
            },
            {
              icon: Wallet,
              label: "Payment tracking",
            },
            {
              icon: Layers3,
              label: "Four invoice templates",
            },
          ].map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="flex items-center gap-2 text-muted text-xs"
            >
              <Icon
                size={17}
                strokeWidth={1.5}
                className="text-sand"
              />

              {label}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* =========================================
   FEATURES SECTION
========================================= */

function FeaturesSection() {
  return (
    <section
      id="features"
      className="
        section-cream section-spacing
        scroll-mt-24
      "
    >
      <div className="section-container">
        <Reveal className="max-w-3xl mb-14">
          <p className="eyebrow !text-[#9a6546] mb-4">
            Designed for your business
          </p>

          <h2 className="section-heading text-[#24211e]">
            Everything you need.
            <br />

            <span className="italic text-[#9a6546]">
              Nothing you don't.
            </span>
          </h2>

          <p className="text-[#6f665e] max-w-xl leading-relaxed mt-5">
            Spend less time managing paperwork and
            more time doing meaningful work.
            BillBuddy brings your essential billing
            tools together in one place.
          </p>
        </Reveal>

        <div
          className="
            grid grid-cols-1
            sm:grid-cols-2 lg:grid-cols-3
            border-t border-l border-[#d7bfa6]
          "
        >
          {features.map((feature, index) => {
            const Icon = feature.icon;

            return (
              <Reveal
                key={feature.number}
                delay={(index % 3) * 0.07}
                className="
                  editorial-feature
                  border-r border-b
                  border-[#d7bfa6]
                  p-7 md:p-9
                  hover:bg-[#e8ddcd]
                  transition-colors duration-300
                "
              >
                <div className="flex items-start justify-between gap-4 mb-10">
                  <div
                    className="
                      w-12 h-12 rounded-xl
                      bg-[#e8ddcd]
                      flex items-center justify-center
                    "
                  >
                    <Icon
                      size={23}
                      strokeWidth={1.6}
                      className="text-[#9a6546]"
                    />
                  </div>

                  <span className="text-xs text-[#82786f]">
                    / {feature.number}
                  </span>
                </div>

                <h3 className="font-editorial text-3xl text-[#24211e]">
                  {feature.title}
                </h3>

                <p className="text-sm leading-relaxed text-[#6f665e] mt-3">
                  {feature.description}
                </p>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* =========================================
   HOW IT WORKS
========================================= */

function WorkflowSection({
  ctaPath,
  ctaLabel,
}) {
  return (
    <section
      id="how-it-works"
      className="
        section-dark section-spacing
        scroll-mt-24
      "
    >
      <div className="section-container">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 lg:gap-24">
          <Reveal>
            <p className="eyebrow mb-4">
              A simpler workflow
            </p>

            <h2 className="section-heading">
              From work done
              <br />

              to{" "}

              <span className="italic text-accent">
                payment recorded.
              </span>
            </h2>

            <p className="text-secondary leading-relaxed mt-6 max-w-md">
              No complicated billing processes.
              Just three straightforward steps
              to organize your business finances.
            </p>

            <Link
              to={ctaPath}
              className="btn btn-primary mt-8"
            >
              {ctaLabel}
              <ArrowRight size={17} />
            </Link>
          </Reveal>

          <div>
            {steps.map((step, index) => (
              <Reveal
                key={step.number}
                delay={index * 0.1}
              >
                <div
                  className="
                    flex items-start gap-6
                    border-t border-[var(--border)]
                    py-8
                  "
                >
                  <span
                    className="
                      font-editorial
                      text-5xl text-accent
                      shrink-0
                    "
                  >
                    {step.number}
                  </span>

                  <div>
                    <h3 className="font-editorial text-3xl">
                      {step.title}
                    </h3>

                    <p className="text-sm text-secondary leading-relaxed mt-3">
                      {step.description}
                    </p>
                  </div>
                </div>
              </Reveal>
            ))}

            <div className="border-t border-[var(--border)]" />
          </div>
        </div>
      </div>
    </section>
  );
}

/* =========================================
   SAMPLE INVOICE TEMPLATE CARD
========================================= */

function TemplateSample({ template }) {
  const currency = new Intl.NumberFormat(
    "en-IN",
    {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }
  );

  const items = [
    {
      name: "Brand strategy",
      amount: 12000,
    },
    {
      name: "Visual design",
      amount: 8500,
    },
    {
      name: "Consultation",
      amount: 4000,
    },
  ];

  return (
    <div
      className="
        relative bg-white
        text-[#24211e]
        rounded-sm overflow-hidden
        aspect-[210/297]
        shadow-lg p-4
      "
      style={{
        borderLeft:
          template.id === "modern"
            ? `4px solid ${template.accent}`
            : undefined,
      }}
      aria-hidden="true"
    >
      {/* SAMPLE HEADER */}

      <div
        className="p-3 mb-4"
        style={{
          background: template.header,
          color: template.headerText,
        }}
      >
        <p className="text-[7px] uppercase tracking-wider">
          Studio North
        </p>

        <p className="font-editorial text-3xl leading-tight mt-2">
          Invoice
        </p>

        <p className="text-[7px] mt-1">
          INV-2026-001
        </p>
      </div>

      {/* SAMPLE CUSTOMER */}

      <div className="flex justify-between gap-2 mb-4">
        <div>
          <p className="text-[7px] text-[#82786f]">
            BILL TO
          </p>

          <p className="text-[9px] font-medium mt-1">
            Client Name
          </p>
        </div>

        <div className="text-right">
          <p className="text-[7px] text-[#82786f]">
            ISSUE DATE
          </p>

          <p className="text-[8px] mt-1">
            06 Dec 2026
          </p>
        </div>
      </div>

      {/* SAMPLE TABLE */}

      <div
        className="flex justify-between p-2 text-[7px]"
        style={{
          background: template.header,
          color: template.headerText,
        }}
      >
        <span>DESCRIPTION</span>
        <span>AMOUNT</span>
      </div>

      {items.map((item) => (
        <div
          key={item.name}
          className="
            flex items-center justify-between
            gap-2 py-2
            border-b border-[#e8ddcd]
            text-[8px]
          "
        >
          <span>{item.name}</span>

          <span className="font-medium">
            {currency.format(item.amount)}
          </span>
        </div>
      ))}

      {/* SAMPLE TOTAL */}

      <div className="flex justify-end mt-4">
        <div
          className="w-3/5 p-2"
          style={{
            background: template.header,
            color: template.headerText,
          }}
        >
          <p className="text-[7px]">
            TOTAL AMOUNT
          </p>

          <p className="font-semibold text-base mt-1">
            ₹24,500
          </p>
        </div>
      </div>

      <p className="text-[7px] text-[#82786f] mt-5">
        Thank you for your business.
      </p>
    </div>
  );
}

/* =========================================
   TEMPLATES SECTION
========================================= */

function TemplatesSection({
  ctaPath,
}) {
  return (
    <section
      id="templates"
      className="
        section-dark section-spacing
        scroll-mt-24
        border-t border-[var(--border)]
      "
    >
      <div className="section-container">
        <Reveal className="text-center max-w-3xl mx-auto mb-14">
          <p className="eyebrow mb-4">
            Your invoice. Your identity.
          </p>

          <h2 className="section-heading">
            Four distinct styles.
            <br />

            <span className="italic text-accent">
              One professional impression.
            </span>
          </h2>

          <p className="text-secondary mt-5 leading-relaxed">
            Choose a template that reflects your
            business, from traditional simplicity
            to contemporary editorial design.
          </p>
        </Reveal>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          {INVOICE_TEMPLATES.map(
            (template, index) => (
              <Reveal
                key={template.id}
                delay={index * 0.08}
              >
                <div
                  className="
                    group rounded-xl
                    bg-[var(--bg-secondary)]
                    border border-[var(--border)]
                    p-3 md:p-5
                    hover:border-[var(--terracotta)]
                    transition-colors duration-300
                  "
                >
                  <div
                    className="
                      overflow-hidden rounded-md
                      transition-transform duration-300
                      motion-safe:group-hover:-translate-y-1
                    "
                  >
                    <TemplateSample
                      template={template}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-5">
                    <h3 className="font-editorial text-2xl">
                      {template.name}
                    </h3>

                    {template.id === "classic" && (
                      <span className="text-[9px] uppercase tracking-wider text-accent">
                        Default
                      </span>
                    )}
                  </div>

                  <p className="text-muted text-xs mt-2">
                    {template.description}
                  </p>
                </div>
              </Reveal>
            )
          )}
        </div>

        <Reveal className="flex justify-center mt-10">
          <Link
            to={ctaPath}
            className="btn btn-outline"
          >
            Create your invoice
            <ArrowUpRight size={17} />
          </Link>
        </Reveal>
      </div>
    </section>
  );
}

/* =========================================
   PRODUCT PRINCIPLES
========================================= */

function PrinciplesSection() {
  const principles = [
    {
      icon: Layers3,
      title: "One organized workspace",
      description:
        "Keep invoices, customers, products and payment records together.",
    },
    {
      icon: ShieldCheck,
      title: "Account-based access",
      description:
        "A dedicated workspace for your business records.",
    },
    {
      icon: ReceiptText,
      title: "Built around invoicing",
      description:
        "A focused billing experience without unnecessary accounting complexity.",
    },
  ];

  return (
    <section className="section-sand py-16">
      <div className="section-container">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-9">
          {principles.map(
            ({ icon: Icon, title, description }) => (
              <Reveal key={title}>
                <div className="flex items-start gap-4">
                  <Icon
                    size={27}
                    strokeWidth={1.5}
                    className="text-[#9a6546] shrink-0"
                  />

                  <div>
                    <h3 className="font-editorial text-2xl text-[#24211e]">
                      {title}
                    </h3>

                    <p className="text-sm text-[#51463d] leading-relaxed mt-2">
                      {description}
                    </p>
                  </div>
                </div>
              </Reveal>
            )
          )}
        </div>
      </div>
    </section>
  );
}

/* =========================================
   FAQ SECTION
========================================= */

function FAQSection() {
  const [activeIndex, setActiveIndex] =
    useState(null);

  return (
    <section
      id="faq"
      className="section-cream section-spacing scroll-mt-24"
    >
      <div className="section-container">
        <div className="grid grid-cols-1 lg:grid-cols-[0.8fr_1.2fr] gap-12 lg:gap-20">
          <Reveal>
            <p className="eyebrow !text-[#9a6546] mb-4">
              Frequently asked questions
            </p>

            <h2 className="section-heading text-[#24211e]">
              A few things
              <br />

              <span className="italic text-[#9a6546]">
                worth knowing.
              </span>
            </h2>

            <p className="text-[#6f665e] leading-relaxed mt-5">
              Learn more about BillBuddy and
              how it fits into your daily
              business workflow.
            </p>
          </Reveal>

          <Reveal>
            {faqs.map((faq, index) => {
              const isOpen =
                activeIndex === index;

              return (
                <div
                  key={faq.question}
                  className="border-t border-[#d7bfa6]"
                >
                  <h3>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`faq-answer-${index}`}
                      id={`faq-question-${index}`}
                      onClick={() =>
                        setActiveIndex(
                          isOpen ? null : index
                        )
                      }
                      className="
                        flex items-center justify-between
                        gap-5 w-full text-left
                        py-6 text-[#24211e]
                      "
                    >
                      <span className="font-medium text-sm md:text-base">
                        {faq.question}
                      </span>

                      {isOpen ? (
                        <Minus
                          size={19}
                          className="text-[#9a6546] shrink-0"
                        />
                      ) : (
                        <Plus
                          size={19}
                          className="text-[#9a6546] shrink-0"
                        />
                      )}
                    </button>
                  </h3>

                  <div
                    id={`faq-answer-${index}`}
                    aria-labelledby={`faq-question-${index}`}
                    hidden={!isOpen}
                  >
                    <p className="text-sm leading-relaxed text-[#6f665e] pb-6 pr-6">
                      {faq.answer}
                    </p>
                  </div>
                </div>
              );
            })}

            <div className="border-t border-[#d7bfa6]" />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* =========================================
   FINAL CALL TO ACTION
========================================= */

function CTASection({
  ctaPath,
  ctaLabel,
}) {
  return (
    <section className="section-dark section-spacing">
      <div className="section-container">
        <Reveal
          className="
            relative overflow-hidden
            rounded-2xl
            border border-[var(--border-light)]
            bg-[var(--bg-secondary)]
            text-center px-6 py-16 md:py-24
          "
        >
          {/* DECORATIVE RINGS */}

          <div
            className="
              absolute -top-36 -right-36
              w-96 h-96 rounded-full
              border border-[var(--border-light)]
              opacity-40 pointer-events-none
            "
            aria-hidden="true"
          />

          <div
            className="
              absolute -bottom-44 -left-36
              w-[450px] h-[450px]
              rounded-full
              border border-[var(--border-light)]
              opacity-40 pointer-events-none
            "
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-3xl mx-auto">
            <p className="eyebrow mb-5">
              Make billing simpler
            </p>

            <h2 className="section-heading">
              Your business deserves
              <br />

              <span className="italic text-accent">
                better billing.
              </span>
            </h2>

            <p className="text-secondary leading-relaxed mt-6 max-w-lg mx-auto">
              Organize your invoices, manage your
              customers and take control of your
              billing workflow with BillBuddy.
            </p>

            <div className="flex justify-center mt-9">
              <Link
                to={ctaPath}
                className="btn btn-primary"
              >
                {ctaLabel}
                <ArrowRight size={19} />
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* =========================================
   FOOTER
========================================= */

function LandingFooter({
  isAuthenticated,
}) {
  return (
    <footer
      className="
        section-dark
        border-t border-[var(--border)]
        pt-14 pb-7
      "
    >
      <div className="section-container">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-12">
          {/* BRAND */}

          <div className="lg:col-span-2">
            <Logo to="/" />

            <p className="text-sm text-secondary leading-relaxed max-w-xs mt-5">
              A focused invoicing workspace
              for freelancers, professionals
              and growing businesses.
            </p>

            <p className="font-editorial text-xl text-sand italic mt-5">
              Billing, Simplified.
            </p>
          </div>

          {/* PRODUCT LINKS */}

          <div>
            <h3 className="text-xs uppercase tracking-wider text-sand font-medium mb-5">
              Product
            </h3>

            <div className="flex flex-col gap-4">
              {navigationLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="text-sm text-muted hover:text-[var(--cream)] transition-colors"
                >
                  {link.label}
                </a>
              ))}

              <a
                href="#faq"
                className="text-sm text-muted hover:text-[var(--cream)] transition-colors"
              >
                FAQs
              </a>
            </div>
          </div>

          {/* ACCOUNT LINKS */}

          <div>
            <h3 className="text-xs uppercase tracking-wider text-sand font-medium mb-5">
              Account
            </h3>

            <div className="flex flex-col gap-4">
              {isAuthenticated ? (
                <Link
                  to="/dashboard"
                  className="text-sm text-muted hover:text-[var(--cream)] transition-colors"
                >
                  Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="text-sm text-muted hover:text-[var(--cream)] transition-colors"
                  >
                    Sign in
                  </Link>

                  <Link
                    to="/register"
                    className="text-sm text-muted hover:text-[var(--cream)] transition-colors"
                  >
                    Create account
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>

        {/* FOOTER BOTTOM */}

        <div
          className="
            flex flex-wrap items-center
            justify-between gap-4
            border-t border-[var(--border)]
            pt-6 text-xs text-muted
          "
        >
          <p>
            © {new Date().getFullYear()} BillBuddy.
            All rights reserved.
          </p>

          <p>
            Designed for simpler business.
          </p>
        </div>
      </div>
    </footer>
  );
}

/* =========================================
   MAIN LANDING PAGE
========================================= */

export default function Landing() {
  const isAuthenticated =
    authStorage.isAuthenticated();

  const ctaPath = isAuthenticated
    ? "/dashboard"
    : "/register";

  const ctaLabel = isAuthenticated
    ? "Open Dashboard"
    : "Get started";

  useEffect(() => {
    const previousTitle = document.title;

    document.title =
      "BillBuddy — Billing, Simplified.";

    return () => {
      document.title = previousTitle;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[var(--bg-primary)]">
      <LandingNavbar
        isAuthenticated={isAuthenticated}
      />

      <main>
        <HeroSection
          ctaPath={ctaPath}
          ctaLabel={ctaLabel}
        />

        <FeaturesSection />

        <WorkflowSection
          ctaPath={ctaPath}
          ctaLabel={ctaLabel}
        />

        <TemplatesSection
          ctaPath={
            isAuthenticated
              ? "/dashboard/invoices/new"
              : "/register"
          }
        />

        <PrinciplesSection />

        <FAQSection />

        <CTASection
          ctaPath={ctaPath}
          ctaLabel={ctaLabel}
        />
      </main>

      <LandingFooter
        isAuthenticated={isAuthenticated}
      />
    </div>
  );
}
