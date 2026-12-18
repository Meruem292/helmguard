import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { StatusBadge } from "@helmguard/ui";
import {
  CheckCircleIcon,
  ClockIcon,
  ConeHazardIcon,
  HardHatIcon,
  LocationPinIcon,
  LockIcon,
  MegaphoneIcon,
  RocketIcon,
  ShieldIcon,
  UserIcon,
} from "@/azzet-kit";
import { MascotThemeToggle } from "@/components/AppShell";
import { ScrollCharacter3D } from "@/components/ScrollCharacter3D";
import { useAuth } from "@/lib/auth-context";
import { DEMO_ACCOUNTS } from "@/lib/sandbox-seed";

const CHAPTER_COUNT = 5;

export function LandingPage() {
  const { session, signInDemoAccount } = useAuth();
  const navigate = useNavigate();

  const scrollyRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Array<HTMLElement | null>>([]);
  const progressRef = useRef<number>(0);
  const [activeChapter, setActiveChapter] = useState<number>(0);

  useEffect(() => {
    const updateScroll = () => {
      const el = scrollyRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const totalScrollable = Math.max(el.offsetHeight - window.innerHeight, 1);
      const scrolled = Math.min(totalScrollable, Math.max(0, -rect.top));
      const p = scrolled / totalScrollable;
      progressRef.current = p;

      const nextChapter = Math.min(
        CHAPTER_COUNT - 1,
        Math.max(0, Math.round(p * (CHAPTER_COUNT - 1)))
      );
      setActiveChapter((prev) => (prev === nextChapter ? prev : nextChapter));
    };

    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("resize", updateScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateScroll);
      window.removeEventListener("resize", updateScroll);
    };
  }, []);

  const scrollToChapter = useCallback((index: number) => {
    const target = sectionRefs.current[index];
    if (!target) return;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({
      behavior: prefersReduced ? "auto" : "smooth",
      block: "center",
    });
  }, []);

  return (
    <div className="hg-landing-root">
      {/* Minimal Sticky Monochromatic Navigation Bar */}
      <header className="hg-landing-nav">
        <div className="hg-landing-nav-inner">
          <Link
            to="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.7rem",
              textDecoration: "none",
              color: "var(--hg-text)",
              minWidth: 0,
            }}
          >
            <div
              style={{
                width: "2.5rem",
                height: "2.5rem",
                borderRadius: "0.8rem",
                background: "var(--hg-surface-1)",
                border: "1.5px solid var(--hg-border-strong)",
                padding: "2px",
                boxShadow: "var(--hg-clay-pill)",
                overflow: "hidden",
                flexShrink: 0,
              }}
            >
              <img
                src="/helmguard-beaver.png"
                alt="Helmguard Mascot"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  borderRadius: "0.68rem",
                  display: "block",
                }}
              />
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontFamily: "var(--hg-font-display)",
                  fontWeight: 900,
                  fontSize: "1.08rem",
                  letterSpacing: "-0.02em",
                  lineHeight: 1.1,
                }}
              >
                Helmguard
              </div>
              <div
                className="hg-mobile-hidden"
                style={{
                  fontSize: "var(--hg-text-2xs)",
                  color: "var(--hg-text-muted)",
                  fontWeight: 600,
                }}
              >
                Site-Scoped Safety &amp; Attendance
              </div>
            </div>
          </Link>

          <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", flexShrink: 0 }}>
            <MascotThemeToggle />
            <Link
              to={session ? "/dashboard" : "/login"}
              className="hg-btn hg-btn-primary"
              data-testid="landing-launch-btn"
              style={{ minHeight: "44px", paddingInline: "1.05rem" }}
            >
              <RocketIcon size={18} animate="hover" motion="playful-elastic" />
              <span>{session ? "Open Console" : "Sign In"}</span>
            </Link>
          </div>
        </div>

        {/* Native CSS Scroll-Driven Progress Rail */}
        <div className="hg-scroll-progress-track" aria-hidden="true">
          <div className="hg-scroll-progress-bar" />
        </div>
      </header>

      {/* Main Scrollytelling Container with 3D Sticky Character Stage */}
      <main ref={scrollyRef} className="hg-landing-scrolly">
        <div className="hg-landing-grid">
          {/* 3D Scroll Character Column (Pinned at top on mobile, sticky right on desktop) */}
          <aside className="hg-landing-stage-col">
            <ScrollCharacter3D
              progressRef={progressRef}
              activeChapter={activeChapter}
              onSelectChapter={scrollToChapter}
            />
          </aside>

          {/* 5 Scrollytelling Narrative Chapters */}
          <div className="hg-landing-chapters">
            {/* Chapter 1: Hero */}
            <section
              ref={(el) => {
                sectionRefs.current[0] = el;
              }}
              className="hg-chapter-section"
              data-active={activeChapter === 0 ? "true" : "false"}
            >
              <article className="hg-card hg-chapter-card">
                <div className="hg-chapter-eyebrow">
                  <HardHatIcon size={24} animate="hover" motion="playful-elastic" />
                  <span>01 · Smart Helmet Safety</span>
                </div>

                <h1 className="hg-landing-hero-title">
                  Site-scoped helmet safety, built for real crews.
                </h1>

                <p className="hg-chapter-lead">
                  Helmguard connects ESP32 smart helmets, buckle-based attendance, live GPS
                  geofencing, MPU6050 fall detection, and fall-only SIM800L SMS dispatch—strictly
                  isolated per construction project site.
                </p>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "0.65rem",
                    marginTop: "0.4rem",
                  }}
                >
                  <Link
                    to={session ? "/dashboard" : "/login"}
                    className="hg-btn hg-btn-primary"
                  >
                    <RocketIcon size={19} animate="hover" motion="playful-elastic" sound />
                    <span>{session ? "Go to Dashboard" : "Launch Site Console"}</span>
                  </Link>
                  <button
                    type="button"
                    className="hg-btn hg-btn-secondary"
                    onClick={() => scrollToChapter(1)}
                  >
                    <span>Scroll Story</span>
                  </button>
                </div>

                <div className="hg-chapter-spec-row">
                  <span className="hg-spec-chip">Scroll or drag 3D guardian</span>
                  <span className="hg-spec-chip">Firebase Claims RBAC</span>
                  <span className="hg-spec-chip">Fall-Only SIM800L SMS</span>
                </div>
              </article>
            </section>

            {/* Chapter 2: Buckle Attendance */}
            <section
              ref={(el) => {
                sectionRefs.current[1] = el;
              }}
              className="hg-chapter-section"
              data-active={activeChapter === 1 ? "true" : "false"}
            >
              <article className="hg-card hg-chapter-card">
                <div className="hg-chapter-eyebrow">
                  <ClockIcon size={24} animate="hover" motion="playful-elastic" />
                  <span>02 · Buckle-Based Attendance</span>
                </div>

                <h2 className="hg-chapter-title">
                  Snap the chin strap. Attendance logs itself.
                </h2>

                <p className="hg-chapter-lead">
                  Debounced chin-strap buckle contacts record idempotent <code>TIME_IN</code> and{" "}
                  <code>TIME_OUT</code> intervals evaluated directly against each site&apos;s shift
                  schedule, breaks, holidays, and timezone.
                </p>

                <div className="hg-chapter-points">
                  <div className="hg-point-row">
                    <CheckCircleIcon size={20} animate="hover" />
                    <span>
                      <strong>Break &amp; off-shift unbuckling:</strong> closes the interval with
                      zero false safety alerts.
                    </span>
                  </div>
                  <div className="hg-point-row">
                    <CheckCircleIcon size={20} animate="hover" />
                    <span>
                      <strong>Mid-shift helmet removal:</strong> triggers an instant web &amp; push
                      alert strictly for that site&apos;s Admin—never SMS.
                    </span>
                  </div>
                </div>
              </article>
            </section>

            {/* Chapter 3: Live GPS & Geofencing */}
            <section
              ref={(el) => {
                sectionRefs.current[2] = el;
              }}
              className="hg-chapter-section"
              data-active={activeChapter === 2 ? "true" : "false"}
            >
              <article className="hg-card hg-chapter-card">
                <div className="hg-chapter-eyebrow">
                  <LocationPinIcon size={24} animate="hover" motion="playful-elastic" />
                  <span>03 · Live GPS &amp; Geofencing</span>
                </div>

                <h2 className="hg-chapter-title">
                  Every helmet positioned inside your site boundary.
                </h2>

                <p className="hg-chapter-lead">
                  Server 1 ingests HMAC-signed helmet telemetry independently from emergency
                  processing, updating live OpenStreetMap pins, battery health, and stale-signal
                  warnings in real time.
                </p>

                <div className="hg-chapter-points">
                  <div className="hg-point-row">
                    <CheckCircleIcon size={20} animate="hover" />
                    <span>
                      <strong>Geofence breach detection:</strong> alerts the assigned Site Host on
                      perimeter exit with full GPS coordinates.
                    </span>
                  </div>
                  <div className="hg-point-row">
                    <CheckCircleIcon size={20} animate="hover" />
                    <span>
                      <strong>Independent scaling:</strong> heavy GPS telemetry never blocks or
                      delays critical emergency persistence.
                    </span>
                  </div>
                </div>
              </article>
            </section>

            {/* Chapter 4: MPU6050 Fall Detection & Fall-Only SMS */}
            <section
              ref={(el) => {
                sectionRefs.current[3] = el;
              }}
              className="hg-chapter-section"
              data-active={activeChapter === 3 ? "true" : "false"}
            >
              <article className="hg-card hg-chapter-card">
                <div className="hg-chapter-eyebrow">
                  <ConeHazardIcon size={24} animate="hover" motion="playful-elastic" />
                  <span>04 · MPU6050 Fall Detection</span>
                </div>

                <h2 className="hg-chapter-title">
                  4.1G impact detected. Fall-only SIM800L SMS dispatched.
                </h2>

                <p className="hg-chapter-lead">
                  Only backend-verified fall incidents can create transactional SMS jobs for the
                  site-bound on-premise SIM800L relay. Local buzzer &amp; LED fire immediately while
                  site Admins receive persistent critical alerts.
                </p>

                <div className="hg-chapter-points">
                  <div className="hg-point-row">
                    <MegaphoneIcon size={20} animate="hover" />
                    <span>
                      <strong>Expiring transactional leases:</strong> prevent duplicate SMS sends
                      and preserve the incident even if cellular delivery retries.
                    </span>
                  </div>
                  <div className="hg-point-row">
                    <ShieldIcon size={20} animate="hover" />
                    <span>
                      <strong>Audited resolution:</strong> only an Admin assigned to the same{" "}
                      <code>siteId</code> can acknowledge or resolve with required notes.
                    </span>
                  </div>
                </div>
              </article>
            </section>

            {/* Chapter 5: Site-Scoped Access & Quick Launch */}
            <section
              ref={(el) => {
                sectionRefs.current[4] = el;
              }}
              className="hg-chapter-section"
              data-active={activeChapter === 4 ? "true" : "false"}
            >
              <article className="hg-card hg-chapter-card">
                <div className="hg-chapter-eyebrow">
                  <LockIcon size={24} animate="hover" motion="playful-elastic" />
                  <span>05 · Zero Cross-Site Leakage</span>
                </div>

                <h2 className="hg-chapter-title">
                  Step onto your isolated site console.
                </h2>

                <p className="hg-chapter-lead">
                  Every worker, helmet, schedule, telemetry event, and emergency carries an
                  immutable <code>siteId</code> enforced by Firebase Custom Claims and Cloud
                  Firestore Rules. Try an isolated demo site or sign in with your account.
                </p>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    border: "1.5px solid var(--hg-border)",
                    borderRadius: "var(--hg-radius-md)",
                    overflow: "hidden",
                    background: "var(--hg-surface-1)",
                  }}
                >
                  {DEMO_ACCOUNTS.slice(0, 3).map((acct) => (
                    <button
                      key={acct.uid}
                      type="button"
                      className="hg-list-row"
                      onClick={async () => {
                        const ok = await signInDemoAccount(acct);
                        if (ok) navigate("/dashboard");
                      }}
                      style={{
                        width: "100%",
                        background: "transparent",
                        borderInline: "none",
                        borderTop: "none",
                        textAlign: "start",
                        cursor: "pointer",
                        fontFamily: "inherit",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", minWidth: 0 }}>
                        {acct.role === "admin" ? (
                          <HardHatIcon size={24} animate="hover" motion="playful-elastic" />
                        ) : (
                          <UserIcon size={24} animate="hover" motion="playful-elastic" />
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: "var(--hg-text-sm)" }}>
                            {acct.displayName}
                          </div>
                          <div style={{ fontSize: "var(--hg-text-xs)", color: "var(--hg-text-muted)" }}>
                            {acct.siteName} · <code>{acct.siteId}</code>
                          </div>
                        </div>
                      </div>
                      <StatusBadge tone="neutral">
                        {acct.role === "admin" ? "Admin/Host" : "Worker"}
                      </StatusBadge>
                    </button>
                  ))}
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem", marginTop: "0.35rem" }}>
                  <Link to="/login" className="hg-btn hg-btn-primary">
                    <RocketIcon size={19} animate="hover" motion="playful-elastic" sound />
                    <span>Sign In with Site Credentials</span>
                  </Link>
                  <button
                    type="button"
                    className="hg-btn hg-btn-secondary"
                    onClick={() => scrollToChapter(0)}
                  >
                    <span>Back to Top</span>
                  </button>
                </div>
              </article>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
