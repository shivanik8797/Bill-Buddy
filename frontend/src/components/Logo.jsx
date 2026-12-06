
import { ReceiptText } from "lucide-react";
import { Link } from "react-router-dom";

export default function Logo({
  collapsed = false,
  variant = "dark",
  size = "md",
  to = "/",
  className = "",
}) {
  const sizes = {
    sm: {
      mark: 30,
      icon: 17,
      text: 24,
    },

    md: {
      mark: 38,
      icon: 22,
      text: 30,
    },

    lg: {
      mark: 48,
      icon: 28,
      text: 38,
    },
  };

  const currentSize = sizes[size] || sizes.md;

  const textColor =
    variant === "light"
      ? "var(--charcoal)"
      : "var(--cream)";

  const content = (
    <>
      {/* Brand icon */}

      <span
        className="brand-mark"
        style={{
          width: currentSize.mark,
          height: currentSize.mark,
          background: "var(--terracotta)",
          color: "var(--bg-primary)",
        }}
      >
        <ReceiptText
          size={currentSize.icon}
          strokeWidth={1.8}
          aria-hidden="true"
        />
      </span>

      {/* Brand wordmark */}

      {!collapsed && (
        <span
          className="sidebar-label"
          style={{
            fontFamily:
              '"Instrument Serif", Georgia, serif',
            fontSize: currentSize.text,
            fontWeight: 400,
            letterSpacing: "-0.045em",
            lineHeight: 1,
            color: textColor,
            whiteSpace: "nowrap",
          }}
        >
          BillBuddy
          <span
            style={{
              color: "var(--terracotta)",
            }}
          >
            .
          </span>
        </span>
      )}
    </>
  );

  const classes = `brand-logo ${className}`.trim();

  if (!to) {
    return (
      <span
        className={classes}
        aria-label="BillBuddy"
      >
        {content}
      </span>
    );
  }

  return (
    <Link
      to={to}
      className={classes}
      aria-label="BillBuddy home"
    >
      {content}
    </Link>
  );
}

