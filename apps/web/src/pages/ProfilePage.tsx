import React from "react";
import { useNavigate } from "react-router-dom";
import { SectionHeader, StatusBadge, ThemeSegmentedControl } from "@helmguard/ui";
import { LockIcon, UserIcon } from "@/azzet-kit";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { useSiteData } from "@/lib/site-data-context";

export function ProfilePage() {
  const { session, signOut } = useAuth();
  const { site } = useSiteData();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  return (
    <AppShell breadcrumb="Profile">
      <SectionHeader
        title="Account & Site Claims"
        subtitle="Authoritative Firebase custom claims are immutable from client applications."
      />

      <div className="hg-grid-panels">
        <section className="hg-card" style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", flexWrap: "wrap" }}>
            <div
              style={{
                width: "3.25rem",
                height: "3.25rem",
                borderRadius: "var(--hg-radius-md)",
                background: "var(--hg-surface-2)",
                border: "1px solid var(--hg-border-strong)",
                display: "grid",
                placeItems: "center",
              }}
            >
              <UserIcon size={26} animate="hover" motion="playful-elastic" />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>{session?.displayName}</h2>
              <div className="hg-mono" style={{ fontSize: "0.74rem", color: "var(--hg-text-muted)" }}>{session?.email}</div>
            </div>
          </div>

          <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "0.55rem 1rem", margin: 0, fontSize: "var(--hg-text-sm)" }}>
            <dt style={{ color: "var(--hg-text-muted)" }}>Role Claim</dt>
            <dd style={{ margin: 0 }}>
              <StatusBadge tone="accent">{session?.claims.role.toUpperCase()}</StatusBadge>
            </dd>
            <dt style={{ color: "var(--hg-text-muted)" }}>Assigned Site</dt>
            <dd style={{ margin: 0 }}>
              <code>{session?.claims.siteId}</code> ({site?.name ?? "—"})
            </dd>
            {session?.claims.role === "worker" && (
              <>
                <dt style={{ color: "var(--hg-text-muted)" }}>Worker ID</dt>
                <dd style={{ margin: 0 }}><code>{session.claims.workerId}</code></dd>
              </>
            )}
          </dl>
          <p style={{ margin: 0, fontSize: "var(--hg-text-xs)", color: "var(--hg-text-muted)" }}>
            Reassigning a site or changing roles requires a trusted server-side Admin SDK provisioning script.
          </p>
          <div>
            <button type="button" className="hg-btn hg-btn-danger" onClick={handleSignOut}>
              <LockIcon size={18} animate="hover" motion="playful-elastic" sound />
              <span>Sign Out</span>
            </button>
          </div>
        </section>

        <section className="hg-card" style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
          <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>Theme Preference</h2>
          <p style={{ margin: 0, fontSize: "var(--hg-text-sm)", color: "var(--hg-text-muted)" }}>
            Synced across browser tabs and persisted without flash of un-themed content.
          </p>
          <ThemeSegmentedControl />
        </section>
      </div>
    </AppShell>
  );
}
