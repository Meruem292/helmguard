import React, { useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { EmergencyBanner, useTheme } from "@helmguard/ui";
import {
  AzzetEmoji,
  BellIcon,
  CalendarIcon,
  ClockIcon,
  ConeHazardIcon,
  CpuIcon,
  HardHatIcon,
  HomeIcon,
  LocationPinIcon,
  MegaphoneIcon,
  MenuIcon,
  SettingsIcon,
  ShieldIcon,
  SleepMoonIcon,
  SunCloudIcon,
  UserIcon,
  UsersIcon,
  type MascotIconProps,
} from "@/azzet-kit";
import { AzzetMascot } from "@/components/MascotCompanion";
import { useAuth } from "@/lib/auth-context";
import { useSiteData } from "@/lib/site-data-context";

interface NavItem {
  href: string;
  label: string;
  shortLabel?: string;
  Icon: React.ComponentType<MascotIconProps>;
  badge?: number;
  badgeTone?: "danger" | "muted";
  sound?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Operations",
  "/attendance": "Attendance",
  "/map": "Live Map",
  "/emergencies": "Emergencies",
  "/workers": "Workers",
  "/devices": "Devices",
  "/device": "My Helmet",
  "/schedules": "Schedules",
  "/geofences": "Geofences",
  "/sms": "SMS Relay",
  "/notifications": "Notifications",
  "/settings": "Settings",
  "/profile": "Profile",
};

export function MascotThemeToggle() {
  const { resolved, toggleTwoState } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTwoState}
      aria-label={resolved === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      title={resolved === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.24rem",
        minHeight: "44px",
        padding: "0.24rem",
        borderRadius: "var(--hg-radius-md)",
        background: "var(--hg-surface-2)",
        border: "1.5px solid var(--hg-border-strong)",
        boxShadow: "var(--hg-clay-well)",
        cursor: "pointer",
      }}
    >
      <span
        style={{
          display: "grid",
          placeItems: "center",
          width: "36px",
          height: "36px",
          borderRadius: "calc(var(--hg-radius-md) - 5px)",
          background: resolved === "light" ? "var(--hg-surface-1)" : "transparent",
          boxShadow: resolved === "light" ? "var(--hg-clay-pill)" : "none",
          opacity: resolved === "light" ? 1 : 0.55,
          transition: "all 200ms var(--hg-ease-smooth)",
        }}
      >
        <SunCloudIcon size={22} animate="hover" motion="playful-elastic" />
      </span>
      <span
        style={{
          display: "grid",
          placeItems: "center",
          width: "36px",
          height: "36px",
          borderRadius: "calc(var(--hg-radius-md) - 5px)",
          background: resolved === "dark" ? "var(--hg-surface-1)" : "transparent",
          boxShadow: resolved === "dark" ? "var(--hg-clay-pill)" : "none",
          opacity: resolved === "dark" ? 1 : 0.55,
          transition: "all 200ms var(--hg-ease-smooth)",
        }}
      >
        <SleepMoonIcon size={22} animate="hover" motion="playful-elastic" />
      </span>
    </button>
  );
}

export function AppShell({
  children,
  allowedRoles = ["admin", "worker"],
  breadcrumb,
}: {
  children: React.ReactNode;
  allowedRoles?: Array<"admin" | "worker">;
  breadcrumb?: string;
}) {
  const { session, loading } = useAuth();
  const { site, emergencies, notifications, relays } = useSiteData();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const drawerRef = useRef<HTMLDialogElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!loading && !session) {
      navigate("/login", { replace: true });
    }
  }, [loading, session, navigate]);

  useEffect(() => {
    const dialog = drawerRef.current;
    const sheet = sheetRef.current;
    if (!dialog || !sheet) return;

    const visibleThreshold = 1 / Math.max(window.innerWidth, 320);
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (entry && entry.intersectionRatio < visibleThreshold && dialog.open) {
          dialog.close();
        }
      },
      { root: dialog, threshold: [visibleThreshold, 1] }
    );
    observer.observe(sheet);
    return () => observer.disconnect();
  }, []);

  const openDrawer = async () => {
    const dialog = drawerRef.current;
    const scroller = scrollerRef.current;
    if (!dialog || !scroller) return;
    if (!dialog.open) dialog.showModal();
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: "instant" });
    await new Promise<void>((r) =>
      requestAnimationFrame(() => requestAnimationFrame(() => r()))
    );
    scroller.scrollTo({ left: 0, behavior: "auto" });
  };

  const closeDrawer = () => {
    const dialog = drawerRef.current;
    const scroller = scrollerRef.current;
    if (!dialog || !scroller) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      dialog.close();
      return;
    }
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: "auto" });
  };

  if (loading || !session) {
    return (
      <div style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: "1.5rem" }}>
        <AzzetMascot state="loading-sprint" size={112} caption="Verifying site-scoped claims…" />
      </div>
    );
  }

  const isAdmin = session.claims.role === "admin";
  const roleAllowed = allowedRoles.includes(session.claims.role);

  const activeEmergencies = emergencies.filter((e) => e.status === "active");
  const unreadCount = notifications.filter((n) => !n.read).length;
  const primaryRelay = relays[0];

  const adminGroups: NavGroup[] = [
    {
      title: "Operations",
      items: [
        { href: "/dashboard", label: "Dashboard", Icon: HomeIcon },
        { href: "/attendance", label: "Attendance", Icon: ClockIcon },
        { href: "/map", label: "Live Map", Icon: LocationPinIcon },
        {
          href: "/emergencies",
          label: "Emergencies",
          Icon: ConeHazardIcon,
          badge: activeEmergencies.length,
          badgeTone: "danger",
          sound: true,
        },
      ],
    },
    {
      title: "Site Assets",
      items: [
        { href: "/workers", label: "Workers", Icon: UsersIcon },
        { href: "/devices", label: "Devices", Icon: CpuIcon },
        { href: "/schedules", label: "Schedules", Icon: CalendarIcon },
        { href: "/geofences", label: "Geofences", Icon: ShieldIcon },
        { href: "/sms", label: "SMS Relay", Icon: MegaphoneIcon },
      ],
    },
    {
      title: "System",
      items: [
        {
          href: "/notifications",
          label: "Notifications",
          Icon: BellIcon,
          badge: unreadCount,
          badgeTone: "muted",
          sound: true,
        },
        { href: "/settings", label: "Settings", Icon: SettingsIcon },
        { href: "/profile", label: "Profile", Icon: UserIcon },
      ],
    },
  ];

  const workerGroups: NavGroup[] = [
    {
      title: "My Safety",
      items: [
        { href: "/dashboard", label: "Dashboard", shortLabel: "Home", Icon: HomeIcon },
        { href: "/attendance", label: "My Attendance", shortLabel: "Hours", Icon: ClockIcon },
        { href: "/map", label: "Site Map", shortLabel: "Map", Icon: LocationPinIcon },
        { href: "/device", label: "My Helmet", shortLabel: "Helmet", Icon: HardHatIcon },
        {
          href: "/emergencies",
          label: "Safety Alerts",
          shortLabel: "Alerts",
          Icon: ConeHazardIcon,
          badge: activeEmergencies.length,
          badgeTone: "danger",
          sound: true,
        },
      ],
    },
    {
      title: "Account",
      items: [
        {
          href: "/notifications",
          label: "Notifications",
          Icon: BellIcon,
          badge: unreadCount,
          badgeTone: "muted",
          sound: true,
        },
        { href: "/profile", label: "Profile", Icon: UserIcon },
      ],
    },
  ];

  const navGroups = isAdmin ? adminGroups : workerGroups;
  const workerMobileTabs = workerGroups[0].items;

  const baseSegment = "/" + (pathname.split("/")[1] || "dashboard");
  const pageTitle = breadcrumb ?? ROUTE_TITLES[baseSegment] ?? "Operations";

  const renderSidebarBody = (onSelect?: () => void) => (
    <>
      <div className="hg-sidebar-scroll">
        {/* Brand Lockup with Helmguard Beaver Mascot */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.7rem", padding: "0.15rem 0.25rem" }}>
          <div
            style={{
              width: "2.75rem",
              height: "2.75rem",
              borderRadius: "0.85rem",
              background: "linear-gradient(180deg, #fb6f0b 0%, #a8592d 100%)",
              padding: "2px",
              boxShadow: "0 3px 10px rgba(251, 111, 11, 0.28)",
              flexShrink: 0,
              overflow: "hidden",
            }}
          >
            <img
              src="/helmguard-beaver.png"
              alt="Helmguard Mascot"
              style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "0.72rem", display: "block" }}
            />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: "1.06rem", letterSpacing: "-0.02em", lineHeight: 1.15 }}>
              Helmguard
            </div>
            <div style={{ fontSize: "var(--hg-text-xs)", color: "var(--hg-text-muted)", fontWeight: 500 }}>
              {isAdmin ? "Site Safety Host" : "Worker Safety"}
            </div>
          </div>
        </div>

        {/* Assigned Site Clay Cushion Card */}
        <div
          style={{
            padding: "0.8rem 0.9rem",
            borderRadius: "var(--hg-radius-md)",
            background: "linear-gradient(165deg, var(--hg-surface-1) 0%, var(--hg-powder-peach) 100%)",
            border: "1.5px solid var(--hg-border)",
            boxShadow: "var(--hg-clay-pill)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
            <span
              style={{
                fontSize: "0.66rem",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: "var(--hg-secondary-light, #a8592d)",
              }}
            >
              Assigned Site
            </span>
            <span className="hg-dot" style={{ background: "var(--hg-success)" }} title="Site online" />
          </div>
          <div
            data-testid="assigned-site-name"
            style={{ fontWeight: 700, fontSize: "var(--hg-text-sm)", marginTop: "0.2rem", letterSpacing: "-0.01em" }}
          >
            {site?.name ?? session.claims.siteId}
          </div>
          <div style={{ fontSize: "var(--hg-text-xs)", color: "var(--hg-text-muted)", marginTop: "0.1rem" }}>
            {session.claims.siteId} · {site?.timezone ?? "Asia/Manila"}
          </div>
        </div>

        {/* Grouped MascotUI Animated Navigation */}
        <nav aria-label="Primary navigation" style={{ display: "flex", flexDirection: "column", gap: "0.8rem" }}>
          {navGroups.map((group) => (
            <div key={group.title} style={{ display: "flex", flexDirection: "column", gap: "0.14rem" }}>
              <div className="hg-sidebar-section-label">{group.title}</div>
              {group.items.map((item) => {
                const NavIcon = item.Icon;
                const active =
                  pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    className="hg-nav-link"
                    data-active={active ? "true" : "false"}
                    onClick={onSelect}
                  >
                    <NavIcon size={22} animate="hover" motion="playful-elastic" sound={item.sound} />
                    <span style={{ flex: 1 }}>{item.label}</span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span
                        className={`hg-nav-count ${
                          item.badgeTone === "danger"
                            ? "hg-nav-count-danger"
                            : "hg-nav-count-muted"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom User Footer using MascotUI UserIcon */}
      <div style={{ borderTop: "1px solid var(--hg-border)", padding: "0.7rem 0.85rem" }}>
        <Link
          to="/profile"
          onClick={onSelect}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.65rem",
            textDecoration: "none",
            color: "inherit",
            padding: "0.3rem 0.25rem",
            borderRadius: "var(--hg-radius-sm)",
          }}
        >
          <div
            style={{
              width: "2.35rem",
              height: "2.35rem",
              borderRadius: "0.75rem",
              background: "var(--hg-surface-2)",
              border: "1px solid var(--hg-border)",
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            <UserIcon size={26} animate="hover" motion="playful-elastic" />
          </div>
          <div style={{ minWidth: 0, overflow: "hidden" }}>
            <div
              style={{
                fontSize: "var(--hg-text-sm)",
                fontWeight: 600,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {session.displayName}
            </div>
            <div style={{ fontSize: "var(--hg-text-xs)", color: "var(--hg-text-muted)" }}>
              {isAdmin ? "Admin/Host" : "Worker"}
            </div>
          </div>
        </Link>
      </div>
    </>
  );

  const primaryEmergency = activeEmergencies[0];
  const emergencyBannerText = primaryEmergency
    ? `${primaryEmergency.workerName ?? primaryEmergency.workerId} (${
        primaryEmergency.sensorSnapshot?.impactG
          ? `${primaryEmergency.sensorSnapshot.impactG}G impact · `
          : ""
      }${
        primaryEmergency.location
          ? `${primaryEmergency.location.lat.toFixed(4)}, ${primaryEmergency.location.lng.toFixed(4)} · `
          : ""
      }${primaryEmergency.notificationPolicy === "web_and_sms" ? "SMS Dispatched" : "Web Alert"})`
    : "";

  return (
    <div className="hg-shell">
      {/* Desktop Sidebar */}
      <aside className="hg-sidebar-desktop" aria-label="Site navigation sidebar">
        {renderSidebarBody()}
      </aside>

      {/* Mobile/Tablet Swipeable <dialog> Navigation Drawer */}
      <dialog
        ref={drawerRef}
        className="hg-drawer"
        aria-label="Site navigation drawer"
        onClick={(e) => {
          if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
            closeDrawer();
          }
        }}
        onCancel={(e) => {
          if (e.cancelable) {
            e.preventDefault();
            closeDrawer();
          }
        }}
      >
        <div ref={scrollerRef} className="hg-drawer-scroller">
          <aside ref={sheetRef} className="hg-drawer-sheet">
            <div style={{ display: "flex", justifyContent: "flex-end", padding: "0.5rem 0.65rem 0" }}>
              <button
                type="button"
                className="hg-btn hg-btn-ghost"
                onClick={closeDrawer}
                aria-label="Close navigation menu"
                autoFocus
                style={{ paddingInline: "0.7rem", fontWeight: 700 }}
              >
                Close
              </button>
            </div>
            {renderSidebarBody(closeDrawer)}
          </aside>
        </div>
      </dialog>

      {/* Main Content Area */}
      <div style={{ minWidth: 0, display: "flex", flexDirection: "column" }}>
        <header className="hg-topbar">
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", minWidth: 0 }}>
            <button
              type="button"
              className="hg-btn hg-btn-secondary hg-desktop-hidden"
              onClick={openDrawer}
              aria-label="Open navigation menu"
              style={{ paddingInline: "0.55rem" }}
            >
              <MenuIcon size={22} animate="hover" motion="playful-elastic" />
            </button>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.45rem",
                fontSize: "var(--hg-text-sm)",
                minWidth: 0,
                overflow: "hidden",
              }}
            >
              <span
                style={{
                  color: "var(--hg-text-muted)",
                  fontWeight: 500,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {site?.name ?? session.claims.siteId}
              </span>
              <span style={{ color: "var(--hg-border-strong)" }} aria-hidden="true">/</span>
              <span style={{ fontWeight: 700, whiteSpace: "nowrap" }}>{pageTitle}</span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexShrink: 0 }}>
            {isAdmin && (
              <Link
                to="/sms"
                className="hg-mobile-hidden"
                style={{
                  alignItems: "center",
                  gap: "0.48rem",
                  minHeight: "42px",
                  padding: "0.32rem 0.95rem",
                  borderRadius: "var(--hg-radius-md)",
                  background: "linear-gradient(180deg, var(--hg-surface-1) 0%, var(--hg-powder-sage) 100%)",
                  border: "1.5px solid var(--hg-border-strong)",
                  boxShadow: "var(--hg-clay-btn)",
                  color: "var(--hg-text)",
                  textDecoration: "none",
                  fontFamily: "var(--hg-font-display)",
                  fontSize: "var(--hg-text-xs)",
                  fontWeight: 800,
                }}
              >
                <span
                  className="hg-dot"
                  style={{
                    background:
                      primaryRelay?.status === "online"
                        ? "var(--hg-success)"
                        : "var(--hg-warning)",
                  }}
                />
                <span>SIM800L {primaryRelay?.status === "online" ? "Online" : "Offline"}</span>
              </Link>
            )}

            <Link
              to="/notifications"
              className="hg-btn hg-btn-secondary"
              aria-label={`Notifications (${unreadCount} unread)`}
              style={{ paddingInline: "0.6rem", position: "relative" }}
            >
              <BellIcon size={22} animate="hover" motion="playful-elastic" sound />
              {unreadCount > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: "7px",
                    right: "8px",
                    width: "8px",
                    height: "8px",
                    borderRadius: "9999px",
                    background: "var(--hg-danger)",
                  }}
                />
              )}
            </Link>
            <MascotThemeToggle />
          </div>
        </header>

        <main className="hg-main-content">
          {primaryEmergency && (
            <EmergencyBanner
              count={activeEmergencies.length}
              latestSummary={emergencyBannerText}
              actionNode={
                <div style={{ display: "inline-flex", alignItems: "center", gap: "0.55rem" }}>
                  <AzzetEmoji name="bug-panic" size={28} trigger="mount" />
                  <Link
                    to={`/emergencies/${primaryEmergency.emergencyId}`}
                    className="hg-btn"
                    style={{
                      background: "linear-gradient(180deg, #ffffff 0%, #fce8e8 100%)",
                      color: "#b91818",
                      fontWeight: 900,
                      borderRadius: "var(--hg-radius-md)",
                      minHeight: "42px",
                      paddingInline: "1.1rem",
                      boxShadow:
                        "inset 0 3px 4px rgba(255,255,255,0.95), inset 0 -3px 5px rgba(180,30,30,0.22), 0 5px 12px rgba(95,8,8,0.28)",
                    }}
                  >
                    {isAdmin ? "Respond Now" : "View Alert"}
                  </Link>
                </div>
              }
            />
          )}

          {roleAllowed ? (
            <div key={pathname} className="hg-page-transition">
              {children}
            </div>
          ) : (
            <section className="hg-card" role="alert" style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: "0.85rem", padding: "var(--hg-space-xl)" }}>
              <AzzetMascot state="error" size={96} />
              <h1 style={{ margin: 0, fontSize: "var(--hg-text-lg)" }}>Site Role Restricted</h1>
              <p style={{ margin: 0, color: "var(--hg-text-muted)", fontSize: "var(--hg-text-sm)" }}>
                This module is restricted to <strong>{allowedRoles.join(" / ")}</strong> accounts for{" "}
                <code>{session.claims.siteId}</code>.
              </p>
              <Link to="/dashboard" className="hg-btn hg-btn-primary">Return to Dashboard</Link>
            </section>
          )}
        </main>
      </div>

      {/* Worker iOS bottom tab bar with MascotUI animated icons */}
      {!isAdmin && (
        <nav className="hg-mobile-tabbar" aria-label="Worker quick navigation">
          {workerMobileTabs.map((item) => {
            const TabIcon = item.Icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                to={item.href}
                className="hg-mobile-tab"
                data-active={active ? "true" : "false"}
              >
                <TabIcon size={22} animate="hover" motion="playful-elastic" />
                <span>{item.shortLabel ?? item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
