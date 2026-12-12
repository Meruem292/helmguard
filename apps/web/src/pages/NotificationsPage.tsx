import React, { useState } from "react";
import { Link } from "react-router-dom";
import { SectionHeader, StatusBadge } from "@helmguard/ui";
import { AzzetEmoji, BellIcon, CheckCircleIcon, EyeIcon } from "@/azzet-kit";
import { AppShell } from "@/components/AppShell";
import { AzzetMascot } from "@/components/MascotCompanion";
import { useSiteData } from "@/lib/site-data-context";
import { formatLocalDateTime } from "@/lib/format";

export function NotificationsPage() {
  const { site, notifications, pushEnabled, markNotificationRead, enableBrowserPush } =
    useSiteData();
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const tz = site?.timezone ?? "Asia/Manila";

  const handleEnablePush = async () => {
    const res = await enableBrowserPush();
    setPushMessage(res.message);
  };

  return (
    <AppShell breadcrumb="Notifications">
      <SectionHeader
        title="Site Notifications & Browser Push"
        subtitle={`Real-time FCM web push alerts scoped strictly to ${site?.name ?? "your assigned site"}`}
        action={
          <button type="button" className="hg-btn hg-btn-primary" onClick={handleEnablePush}>
            <BellIcon size={20} animate="hover" motion="playful-elastic" sound />
            <span>{pushEnabled ? "Browser Push Active" : "Enable Browser Push"}</span>
          </button>
        }
      />

      {pushMessage && (
        <div role="status" className="hg-card" style={{ background: "var(--hg-info-soft)", color: "var(--hg-info)", fontWeight: 600, display: "flex", alignItems: "center", gap: "0.55rem" }}>
          <AzzetEmoji name="ship-it" size={24} trigger="mount" sound />
          <span>{pushMessage}</span>
        </div>
      )}

      <section className="hg-card-flush">
        {notifications.length === 0 ? (
          <div style={{ padding: "var(--hg-space-xl)", display: "flex", justifyContent: "center" }}>
            <AzzetMascot state="empty-box" size={92} caption="All quiet — no unread site notifications." />
          </div>
        ) : (
          <div>
            {notifications.map((n) => (
              <div
                key={n.notificationId}
                className="hg-list-row"
                style={{ flexWrap: "wrap", alignItems: "center" }}
              >
                <div style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem", minWidth: 0, flex: "1 1 16rem" }}>
                  <span
                    className="hg-dot"
                    style={{
                      marginTop: "0.42rem",
                      background:
                        n.severity === "critical"
                          ? "var(--hg-danger)"
                          : !n.read
                            ? "var(--hg-accent)"
                            : "var(--hg-border-strong)",
                    }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.45rem", marginBottom: "0.2rem" }}>
                      <StatusBadge tone={n.severity === "critical" ? "danger" : n.severity === "high" ? "warning" : "accent"}>
                        {n.category.replace("_", " ")}
                      </StatusBadge>
                      {!n.read && <StatusBadge tone="info">Unread</StatusBadge>}
                      <span className="hg-tabular" style={{ fontSize: "var(--hg-text-xs)", color: "var(--hg-text-muted)" }}>
                        {formatLocalDateTime(n.createdAt, tz)}
                      </span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: "var(--hg-text-sm)" }}>{n.title}</div>
                    <div style={{ fontSize: "var(--hg-text-xs)", color: "var(--hg-text-muted)", marginTop: "0.1rem" }}>{n.body}</div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
                  {n.emergencyId && (
                    <Link to={`/emergencies/${n.emergencyId}`} className="hg-btn hg-btn-primary">
                      <EyeIcon size={18} animate="hover" motion="playful-elastic" />
                      <span>Inspect</span>
                    </Link>
                  )}
                  {!n.read && (
                    <button type="button" className="hg-btn hg-btn-secondary" onClick={() => markNotificationRead(n.notificationId)}>
                      <CheckCircleIcon size={18} animate="hover" motion="playful-elastic" />
                      <span>Mark Read</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </AppShell>
  );
}
