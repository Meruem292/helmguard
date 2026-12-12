import React from "react";

export type BadgeTone = "neutral" | "accent" | "success" | "warning" | "danger" | "info";

const TONE_STYLES: Record<BadgeTone, { bg: string; fg: string }> = {
  neutral: { bg: "var(--hg-surface-2)", fg: "var(--hg-text-muted)" },
  accent: { bg: "var(--hg-accent-soft)", fg: "var(--hg-accent)" },
  success: { bg: "var(--hg-success-soft)", fg: "var(--hg-success)" },
  warning: { bg: "var(--hg-warning-soft)", fg: "var(--hg-warning)" },
  danger: { bg: "var(--hg-danger-soft)", fg: "var(--hg-danger)" },
  info: { bg: "var(--hg-info-soft)", fg: "var(--hg-info)" },
};

export function StatusBadge({
  tone = "neutral",
  dot = false,
  children,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  children: React.ReactNode;
}) {
  const style = TONE_STYLES[tone];
  return (
    <span
      className="hg-clay-badge"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.38rem",
        padding: "0.28rem 0.74rem",
        borderRadius: "var(--hg-radius-pill)",
        background: style.bg,
        color: style.fg,
        fontSize: "var(--hg-text-xs)",
        fontWeight: 800,
        lineHeight: 1.25,
        whiteSpace: "nowrap",
      }}
    >
      {dot && (
        <span
          aria-hidden="true"
          style={{
            width: "0.42rem",
            height: "0.42rem",
            borderRadius: "9999px",
            background: "currentColor",
          }}
        />
      )}
      {children}
    </span>
  );
}

export function MetricCard({
  label,
  value,
  denominator,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string | number;
  denominator?: string | number;
  hint?: string;
  tone?: BadgeTone;
}) {
  const accentColor =
    tone === "danger"
      ? "var(--hg-danger)"
      : tone === "accent"
        ? "var(--hg-accent)"
        : tone === "success"
          ? "var(--hg-success)"
          : tone === "warning"
            ? "var(--hg-warning)"
            : "var(--hg-text)";

  return (
    <article className="hg-metric-card" data-tone={tone}>
      <span
        style={{
          fontSize: "var(--hg-text-sm)",
          fontWeight: 600,
          color: "var(--hg-text)",
          letterSpacing: "-0.01em",
        }}
      >
        {label}
      </span>
      <div className="hg-metric-value" style={{ color: accentColor }}>
        {value}
        {denominator !== undefined && (
          <span
            style={{
              fontWeight: 500,
              color: "var(--hg-text-muted)",
              fontSize: "0.74em",
              marginInlineStart: "0.18em",
            }}
          >
            / {denominator}
          </span>
        )}
      </div>
      {hint && (
        <span
          style={{
            fontSize: "var(--hg-text-xs)",
            color: "var(--hg-text-muted)",
            fontWeight: 500,
          }}
        >
          {hint}
        </span>
      )}
    </article>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "flex-end",
        justifyContent: "space-between",
        gap: "0.75rem",
      }}
    >
      <div style={{ minWidth: 0 }}>
        <h1
          style={{
            margin: 0,
            fontSize: "var(--hg-text-xl)",
            fontWeight: 700,
            letterSpacing: "-0.025em",
            lineHeight: 1.2,
          }}
        >
          {title}
        </h1>
        {subtitle && (
          <p
            style={{
              margin: "0.25rem 0 0",
              fontSize: "var(--hg-text-sm)",
              color: "var(--hg-text-muted)",
            }}
          >
            {subtitle}
          </p>
        )}
      </div>
      {action && (
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>{action}</div>
      )}
    </div>
  );
}

export function EmergencyBanner({
  count,
  latestSummary,
  actionLabel = "Respond Now",
  onActionClick,
  actionNode,
}: {
  count: number;
  latestSummary: string;
  actionLabel?: string;
  onActionClick?: () => void;
  actionNode?: React.ReactNode;
}) {
  if (count <= 0) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      data-testid="emergency-alert-banner"
      className="hg-emergency-banner"
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.7rem",
          minWidth: 0,
          flex: "1 1 16rem",
        }}
      >
        <span aria-hidden="true" className="hg-beacon-dot" />
        <div
          style={{
            fontSize: "var(--hg-text-sm)",
            lineHeight: 1.35,
            minWidth: 0,
          }}
        >
          <strong style={{ letterSpacing: "0.01em" }}>
            {count === 1 ? "ACTIVE FALL EMERGENCY" : `${count} ACTIVE SITE EMERGENCIES`}
          </strong>
          <span style={{ opacity: 0.94 }}> — {latestSummary}</span>
        </div>
      </div>

      {actionNode ?? (
        onActionClick && (
          <button
            type="button"
            className="hg-btn"
            onClick={onActionClick}
            style={{
              background: "#ffffff",
              color: "#c81e1e",
              fontWeight: 700,
              borderRadius: "var(--hg-radius-sm)",
              minHeight: "40px",
              paddingInline: "1rem",
            }}
          >
            {actionLabel}
          </button>
        )
      )}
    </div>
  );
}
