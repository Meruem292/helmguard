import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { StatusBadge } from "@helmguard/ui";
import {
  BellIcon,
  ClockIcon,
  ConeHazardIcon,
  CpuIcon,
  HardHatIcon,
  LocationPinIcon,
  LockIcon,
  MegaphoneIcon,
  RocketIcon,
  ShieldIcon,
  UserIcon,
  WifiSignalIcon,
} from "@/azzet-kit";
import { MascotThemeToggle } from "@/components/AppShell";
import { TelemetryFieldCanvas } from "@/components/TelemetryFieldCanvas";
import { SpatialSignalAsset } from "@/components/SpatialSignalAsset";
import { useAuth } from "@/lib/auth-context";
import { DEMO_ACCOUNTS } from "@/lib/sandbox-seed";

gsap.registerPlugin(ScrollTrigger);

interface HorizontalExhibit {
  num: string;
  tag: string;
  title: string;
  summary: string;
  specs: Array<{ k: string; v: string }>;
  highlight?: "danger" | "neutral";
  footnote: string;
}

const HORIZONTAL_EXHIBITS: HorizontalExhibit[] = [
  {
    num: "01",
    tag: "HELMET HARDWARE NODE",
    title: "ESP32 smart helmet engineered for harsh field sites.",
    summary:
      "Every worker helmet carries an ESP32 DevKit V1 reading a 6-axis MPU6050 accelerometer, NEO-6M GPS, and debounced chin-strap buckle contact—splitting routine telemetry and urgent alerts across two dedicated ESP-NOW routes.",
    specs: [
      { k: "IMU Bus", v: "MPU6050 · I²C (GPIO 21 / 22)" },
      { k: "GPS Link", v: "NEO-6M · UART2 (GPIO 16 / 17)" },
      { k: "Buckle", v: "Debounced Switch (GPIO 25)" },
      { k: "Local Alert", v: "Active Buzzer + LED (GPIO 26 / 27)" },
    ],
    footnote: "Auto-syncs ESP-NOW radio channel to the site Wi-Fi router on boot.",
  },
  {
    num: "02",
    tag: "BUCKLE ATTENDANCE ENGINE",
    title: "Buckle closes to clock in. Breaks stay silent.",
    summary:
      "Debounced buckle transitions open and close idempotent attendance intervals evaluated against your project site's shift schedule, scheduled breaks, holidays, and local timezone.",
    specs: [
      { k: "08:00 AM", v: "Buckle Closed → TIME_IN (Silent)" },
      { k: "12:00 PM", v: "Unbuckle on Break → TIME_OUT (No Alert)" },
      { k: "01:00 PM", v: "Re-Buckled → New Interval Opened" },
      { k: "03:20 PM", v: "Mid-Shift Removal → Site Web Alert Only" },
    ],
    footnote: "Duplicate device packets are dropped automatically via monotonic sequence IDs.",
  },
  {
    num: "03",
    tag: "SERVER 01 // TELEMETRY & GEOFENCE",
    title: "Continuous GPS tracking that never blocks emergencies.",
    summary:
      "Server 1 ESP32 receives periodic 5-second GPS and battery packets from every helmet on-site, updates live OpenStreetMap positions in Cloud Firestore, and evaluates site geofence boundaries.",
    specs: [
      { k: "Dedicated Role", v: "Telemetry + Attendance Gateway" },
      { k: "Cadence", v: "5s GPS Heartbeat · Stale Watchdog" },
      { k: "Geofence Policy", v: "Breach → Web & Push Alert (No SMS)" },
      { k: "Isolation", v: "Site-Locked Firebase Auth Token" },
    ],
    footnote: "High-frequency location traffic stays strictly isolated from Server 2.",
  },
  {
    num: "04",
    tag: "SERVER 02 // EMERGENCY & SIM800L",
    title: "4.1G fall detected. Offline-first SMS fires immediately.",
    summary:
      "When MPU6050 detects a fall, the helmet bursts a priority ESP-NOW alert straight to Server 2 ESP32. Server 2 fires SIM800L AT+CMGS SMS immediately—even if site Wi-Fi drops—while syncing the incident to the web console.",
    specs: [
      { k: "Trigger Policy", v: "Fall-Only SIM800L SMS Dispatch" },
      { k: "GSM Interface", v: "SIM800L UART2 · Dedicated 2A Rail" },
      { k: "Resilience", v: "NVS Cached Contacts · Offline Ready" },
      { k: "Audit Trail", v: "Same-Site Admin Resolution + Notes" },
    ],
    highlight: "danger",
    footnote: "Non-fall events (breaks, helmet removal, geofence) can never trigger SMS.",
  },
  {
    num: "05",
    tag: "MULTI-SITE ISOLATION",
    title: "Zero cross-site visibility across every collection.",
    summary:
      "Firebase custom claims bind each Admin/Host and Worker to one immutable siteId. Cross-site queries, push tokens, telemetry payloads, and incident updates are denied at the database rule layer.",
    specs: [
      { k: "Admin/Host", v: "role: 'admin' + immutable siteId" },
      { k: "Worker", v: "role: 'worker' + siteId + workerId" },
      { k: "Firestore Rules", v: "resource.siteId == auth.token.siteId" },
      { k: "Relay Binding", v: "1 Site Gateway ↔ 1 Project Site" },
    ],
    footnote: "Verified by automated Firestore Emulator Rules and Playwright isolation tests.",
  },
];

const POLICY_ROWS = [
  { event: "Buckle Closed", attendance: "TIME_IN", web: "—", sms: "No" },
  { event: "Unbuckle (Break / Off-Shift)", attendance: "TIME_OUT", web: "—", sms: "No" },
  { event: "Unbuckle (Working Hours)", attendance: "TIME_OUT", web: "Web + Push", sms: "No" },
  { event: "GPS Geofence Breach", attendance: "Unchanged", web: "Web + Push", sms: "No" },
  { event: "MPU6050 Fall Impact", attendance: "Unchanged", web: "Critical Alert", sms: "SIM800L SMS" },
];

function MagneticWrap({
  children,
  strength = 0.24,
}: {
  children: React.ReactNode;
  strength?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    gsap.to(el, { x: dx, y: dy, duration: 0.32, ease: "power3.out", overwrite: "auto" });
  };

  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    gsap.to(el, { x: 0, y: 0, duration: 0.55, ease: "elastic.out(1, 0.45)", overwrite: "auto" });
  };

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      style={{ display: "inline-flex" }}
    >
      {children}
    </div>
  );
}

function handleSpotlightMove(e: React.PointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  el.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

export function LandingPage() {
  const { session, signInDemoAccount } = useAuth();
  const navigate = useNavigate();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const pinSectionRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const hProgressBarRef = useRef<HTMLDivElement | null>(null);
  const marqueeRef = useRef<HTMLDivElement | null>(null);

  const scrollProgressRef = useRef<number>(0);
  const scrollVelocityRef = useRef<number>(0);
  const lenisRef = useRef<Lenis | null>(null);

  const [paused, setPaused] = useState(false);
  const [activeExhibit, setActiveExhibit] = useState(0);

  // 1. Lenis smooth inertial scrolling synced to GSAP ScrollTrigger
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const updateRawProgress = () => {
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1
      );
      scrollProgressRef.current = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    };

    if (reduced || paused) {
      updateRawProgress();
      window.addEventListener("scroll", updateRawProgress, { passive: true });
      return () => {
        window.removeEventListener("scroll", updateRawProgress);
      };
    }

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    lenis.on("scroll", (ev: { progress: number; velocity: number }) => {
      scrollProgressRef.current = ev.progress;
      scrollVelocityRef.current = ev.velocity;
      ScrollTrigger.update();
    });

    const tickerCallback = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tickerCallback);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tickerCallback);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [paused]);

  // 2. GSAP Choreography: Hero Line-Split, Marquee, Pinned Horizontal Scroll & Reveal Staggers
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = gsap.context(() => {
      if (!reduced) {
        // Editorial masked line-split hero entrance
        gsap.from("[data-hero-line]", {
          yPercent: 115,
          opacity: 0,
          duration: 0.95,
          stagger: 0.1,
          ease: "power4.out",
          clearProps: "transform,opacity",
        });

        gsap.from("[data-hero-fade]", {
          y: 22,
          opacity: 0,
          duration: 0.8,
          stagger: 0.08,
          delay: 0.22,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });

        // Continuous subtle hardware marquee
        if (marqueeRef.current && !paused) {
          gsap.to(marqueeRef.current, {
            xPercent: -50,
            duration: 28,
            ease: "none",
            repeat: -1,
          });
        }

        // Scroll-triggered section reveals
        gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
          gsap.from(el, {
            y: 36,
            opacity: 0,
            duration: 0.8,
            ease: "power3.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: el,
              start: "top 86%",
              once: true,
            },
          });
        });
      }

      // Pinned Horizontal Scroll Exhibit (Desktop >= 960px, graceful touch-snap on Mobile)
      const mm = gsap.matchMedia();
      mm.add("(min-width: 960px)", () => {
        const pinSection = pinSectionRef.current;
        const track = trackRef.current;
        if (!pinSection || !track) return;

        const getDistance = () => Math.max(track.scrollWidth - window.innerWidth + 64, 0);

        const tween = gsap.to(track, {
          x: () => -getDistance(),
          ease: "none",
          scrollTrigger: {
            trigger: pinSection,
            pin: true,
            scrub: reduced ? false : 0.9,
            anticipatePin: 1,
            start: "top top",
            end: () => `+=${Math.max(getDistance(), window.innerWidth * 2.2)}`,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              if (hProgressBarRef.current) {
                hProgressBarRef.current.style.transform = `scaleX(${self.progress})`;
              }
              const idx = Math.min(
                HORIZONTAL_EXHIBITS.length - 1,
                Math.max(0, Math.round(self.progress * (HORIZONTAL_EXHIBITS.length - 1)))
              );
              setActiveExhibit((prev) => (prev === idx ? prev : idx));
            },
          },
        });

        // Subtle horizontal parallax on oversized exhibit numerals
        if (!reduced) {
          gsap.utils.toArray<HTMLElement>(".hg-exhibit-watermark").forEach((numEl) => {
            gsap.fromTo(
              numEl,
              { x: 45 },
              {
                x: -45,
                ease: "none",
                scrollTrigger: {
                  trigger: numEl.closest(".hg-exhibit-card") as HTMLElement,
                  containerAnimation: tween,
                  start: "left right",
                  end: "right left",
                  scrub: true,
                },
              }
            );
          });
        }

        return () => {
          tween.scrollTrigger?.kill();
          tween.kill();
        };
      });

      return () => mm.revert();
    }, root);

    return () => ctx.revert();
  }, [paused]);

  const scrollToSection = (selector: string) => {
    const target = document.querySelector<HTMLElement>(selector);
    if (!target) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset: -72 });
    } else {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div ref={rootRef} className="hg-editorial-root">
      {/* Architectural Three.js GLSL Topographic LiDAR Backdrop */}
      <TelemetryFieldCanvas
        scrollProgressRef={scrollProgressRef}
        scrollVelocityRef={scrollVelocityRef}
        paused={paused}
      />

      {/* Sticky Minimal Monochromatic Header */}
      <header className="hg-editorial-nav">
        <div className="hg-editorial-nav-inner">
          <Link to="/" className="hg-editorial-brand">
            <span className="hg-editorial-brand-mark">
              <img src="/helmguard-beaver.png" alt="Helmguard" />
            </span>
            <span className="hg-editorial-brand-text">
              <strong>HELMGUARD</strong>
              <span className="hg-mono hg-mobile-hidden">DUAL-SERVER SAFETY</span>
            </span>
          </Link>

          <nav className="hg-editorial-nav-links" aria-label="Landing sections">
            <button type="button" onClick={() => scrollToSection("#exhibit")}>
              System Flow
            </button>
            <button type="button" onClick={() => scrollToSection("#architecture")}>
              Dual Servers
            </button>
            <button type="button" onClick={() => scrollToSection("#access")}>
              Site Access
            </button>
          </nav>

          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexShrink: 0 }}>
            <button
              type="button"
              className="hg-stage-ctrl-btn hg-mobile-hidden"
              data-testid="toggle-landing-motion"
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? "Play Motion" : "Pause Motion"}
            </button>
            <MascotThemeToggle />
            <MagneticWrap>
              <Link
                to={session ? "/dashboard" : "/login"}
                className="hg-btn hg-btn-primary"
                data-testid="landing-launch-btn"
                style={{ minHeight: "42px", paddingInline: "1.05rem" }}
              >
                <RocketIcon size={17} animate="hover" motion="playful-elastic" />
                <span>{session ? "Console" : "Sign In"}</span>
              </Link>
            </MagneticWrap>
          </div>
        </div>

        {/* Native CSS Scroll-Driven Hairline Progress */}
        <div className="hg-scroll-progress-track" aria-hidden="true">
          <div className="hg-scroll-progress-bar" />
        </div>
      </header>

      {/* SECTION 1: EDITORIAL HERO + THREE.JS CAD GYROSCOPIC ASSET */}
      <section className="hg-editorial-hero">
        <div className="hg-editorial-container hg-hero-grid">
          <div className="hg-hero-copy">
            <div className="hg-hero-eyebrow" data-hero-fade>
              <span className="hg-status-pulse" aria-hidden="true" />
              <span className="hg-mono">ESP-NOW · DUAL-SERVER · SITE-SCOPED</span>
            </div>

            <h1 className="hg-editorial-h1">
              <span className="hg-line-mask">
                <span data-hero-line>FIELD SAFETY.</span>
              </span>
              <span className="hg-line-mask">
                <span data-hero-line>ENGINEERED FOR</span>
              </span>
              <span className="hg-line-mask">
                <span data-hero-line className="hg-muted-stroke">
                  ZERO LATENCY.
                </span>
              </span>
            </h1>

            <p className="hg-editorial-lead" data-hero-fade>
              Smart construction helmets running on two dedicated ESP32 gateways: Server 1 handles
              continuous GPS geofencing and buckle attendance while Server 2 delivers fall-only
              SIM800L SMS and real-time site alerts.
            </p>

            <div className="hg-hero-cta-row" data-hero-fade>
              <MagneticWrap>
                <Link
                  to={session ? "/dashboard" : "/login"}
                  className="hg-btn hg-btn-primary"
                  style={{ paddingInline: "1.45rem" }}
                >
                  <RocketIcon size={18} animate="hover" motion="playful-elastic" sound />
                  <span>{session ? "Open Site Console" : "Launch Site Console"}</span>
                </Link>
              </MagneticWrap>
              <MagneticWrap strength={0.16}>
                <button
                  type="button"
                  className="hg-btn hg-btn-secondary"
                  onClick={() => scrollToSection("#exhibit")}
                >
                  <span>Explore Horizontal Flow</span>
                </button>
              </MagneticWrap>
            </div>
          </div>

          {/* Three.js Industrial CAD Hardware Asset Panel */}
          <div
            className="hg-cad-frame hg-spotlight-card"
            data-hero-fade
            data-testid="landing-cad-stage"
            onPointerMove={handleSpotlightMove}
          >
            <div className="hg-cad-frame-top">
              <span className="hg-mono">UNIT // HG-ESP32-V1</span>
              <button
                type="button"
                className="hg-stage-ctrl-btn"
                data-testid="toggle-3d-motion"
                onClick={() => setPaused((p) => !p)}
              >
                {paused ? "Play Motion" : "Pause Motion"}
              </button>
            </div>

            <div className="hg-cad-stage-wrap">
              <SpatialSignalAsset scrollProgressRef={scrollProgressRef} paused={paused} />
            </div>

            <div className="hg-cad-frame-bottom">
              <div>
                <span className="hg-mono hg-cad-k">IMU SENSOR</span>
                <span className="hg-cad-v">MPU6050 · 6-Axis</span>
              </div>
              <div>
                <span className="hg-mono hg-cad-k">RADIO LINK</span>
                <span className="hg-cad-v">ESP-NOW 2.4 GHz</span>
              </div>
              <div>
                <span className="hg-mono hg-cad-k">FALL RELAY</span>
                <span className="hg-cad-v">SIM800L UART2</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Architectural Metrics Bar */}
        <div className="hg-editorial-container hg-spec-bar" data-hero-fade>
          <div className="hg-spec-cell">
            <span className="hg-mono hg-spec-num">02</span>
            <span className="hg-spec-desc">Dedicated ESP32 Servers (Telemetry / Emergency)</span>
          </div>
          <div className="hg-spec-cell">
            <span className="hg-mono hg-spec-num">5.0s</span>
            <span className="hg-spec-desc">Continuous GPS Geofence &amp; Battery Cadence</span>
          </div>
          <div className="hg-spec-cell">
            <span className="hg-mono hg-spec-num">4.1G</span>
            <span className="hg-spec-desc">MPU6050 Impact Threshold · Fall-Only SMS</span>
          </div>
          <div className="hg-spec-cell">
            <span className="hg-mono hg-spec-num">100%</span>
            <span className="hg-spec-desc">Strict Firebase Custom-Claim Site Isolation</span>
          </div>
        </div>
      </section>

      {/* SECTION 2: KINETIC HARDWARE MARQUEE */}
      <section className="hg-marquee-band" aria-hidden="true">
        <div ref={marqueeRef} className="hg-marquee-track">
          {[0, 1].map((dup) => (
            <div key={dup} className="hg-marquee-group hg-mono">
              <span>ESP32 DEVKIT V1</span>
              <span>·</span>
              <span>MPU6050 FALL DETECTION</span>
              <span>·</span>
              <span>NEO-6M LIVE GPS</span>
              <span>·</span>
              <span>ESP-NOW DUAL ROUTE</span>
              <span>·</span>
              <span>SERVER 01 TELEMETRY</span>
              <span>·</span>
              <span>SERVER 02 SIM800L FALL SMS</span>
              <span>·</span>
              <span>CLOUD FIRESTORE SITE ISOLATION</span>
              <span>·</span>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 3: GSAP SCROLLTRIGGER PINNED HORIZONTAL SCROLL SHOWCASE */}
      <section
        id="exhibit"
        ref={pinSectionRef}
        className="hg-hscroll-section"
        data-testid="landing-horizontal-section"
      >
        <div className="hg-hscroll-header hg-editorial-container">
          <div>
            <span className="hg-mono hg-section-kicker">SYSTEM WALKTHROUGH // SCROLL HORIZONTALLY</span>
            <h2 className="hg-editorial-h2">From helmet impact to verified site response.</h2>
          </div>

          <div className="hg-hscroll-hud">
            <span className="hg-mono hg-hscroll-counter" data-testid="horizontal-counter">
              {String(activeExhibit + 1).padStart(2, "0")} / 0{HORIZONTAL_EXHIBITS.length}
            </span>
            <div className="hg-hscroll-progress-shell" aria-hidden="true">
              <div ref={hProgressBarRef} className="hg-hscroll-progress-fill" />
            </div>
          </div>
        </div>

        <div className="hg-hscroll-viewport">
          <div ref={trackRef} className="hg-hscroll-track">
            {HORIZONTAL_EXHIBITS.map((item) => (
              <article
                key={item.num}
                className="hg-exhibit-card hg-spotlight-card"
                onPointerMove={handleSpotlightMove}
              >
                <span className="hg-exhibit-watermark hg-mono" aria-hidden="true">
                  {item.num}
                </span>

                <div className="hg-exhibit-top">
                  <div className="hg-exhibit-tag hg-mono">
                    {item.highlight === "danger" ? (
                      <span
                        className="hg-dot"
                        style={{ background: "var(--hg-danger)" }}
                        aria-hidden="true"
                      />
                    ) : (
                      <span
                        className="hg-dot"
                        style={{ background: "var(--hg-text)" }}
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {item.num} · {item.tag}
                    </span>
                  </div>

                  {item.num === "01" && <HardHatIcon size={28} animate="hover" motion="playful-elastic" />}
                  {item.num === "02" && <ClockIcon size={28} animate="hover" motion="playful-elastic" />}
                  {item.num === "03" && <LocationPinIcon size={28} animate="hover" motion="playful-elastic" />}
                  {item.num === "04" && <ConeHazardIcon size={28} animate="hover" motion="playful-elastic" />}
                  {item.num === "05" && <LockIcon size={28} animate="hover" motion="playful-elastic" />}
                </div>

                <h3 className="hg-exhibit-title">{item.title}</h3>
                <p className="hg-exhibit-summary">{item.summary}</p>

                <div className="hg-exhibit-specs">
                  {item.specs.map((sp) => (
                    <div key={sp.k} className="hg-exhibit-spec-row">
                      <span className="hg-mono hg-exhibit-spec-k">{sp.k}</span>
                      <span className="hg-exhibit-spec-v">{sp.v}</span>
                    </div>
                  ))}
                </div>

                <div className="hg-exhibit-footnote hg-mono">{item.footnote}</div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 4: DUAL-SERVER ARCHITECTURE & POLICY MATRIX */}
      <section id="architecture" className="hg-editorial-section">
        <div className="hg-editorial-container">
          <div className="hg-section-head" data-reveal>
            <span className="hg-mono hg-section-kicker">SEPARATION OF CONCERNS</span>
            <h2 className="hg-editorial-h2">Two physical gateways. Zero interference.</h2>
            <p className="hg-editorial-lead" style={{ maxWidth: "44rem" }}>
              High-frequency GPS telemetry and attendance logging run independently on Server 1 so
              Server 2 remains idle, responsive, and dedicated exclusively to emergency alerts and
              fall-only SIM800L SMS.
            </p>
          </div>

          <div className="hg-dual-grid">
            <article
              className="hg-arch-card hg-spotlight-card"
              data-reveal
              onPointerMove={handleSpotlightMove}
            >
              <div className="hg-arch-card-head">
                <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                  <WifiSignalIcon size={28} animate="hover" motion="playful-elastic" />
                  <div>
                    <span className="hg-mono hg-section-kicker">SERVER 01 // ESP32 GATEWAY</span>
                    <h3 className="hg-arch-title">Telemetry, Geofence &amp; Attendance</h3>
                  </div>
                </div>
                <StatusBadge tone="neutral">Continuous</StatusBadge>
              </div>

              <ul className="hg-arch-list">
                <li>Ingests 5-second ESP-NOW GPS + battery heartbeats from every site helmet.</li>
                <li>Updates live OpenStreetMap locations and flags stale/offline devices.</li>
                <li>Evaluates site polygon/circle geofences and records buckle TIME_IN / TIME_OUT.</li>
                <li>Checks site shift schedules &amp; breaks—suppressing alerts on breaks and off-shift.</li>
              </ul>
            </article>

            <article
              className="hg-arch-card hg-spotlight-card"
              data-reveal
              onPointerMove={handleSpotlightMove}
            >
              <div className="hg-arch-card-head">
                <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                  <MegaphoneIcon size={28} animate="hover" motion="playful-elastic" />
                  <div>
                    <span className="hg-mono hg-section-kicker">SERVER 02 // ESP32 + SIM800L</span>
                    <h3 className="hg-arch-title">Emergency Fan-Out &amp; Fall-Only SMS</h3>
                  </div>
                </div>
                <StatusBadge tone="danger" dot>
                  Critical Path
                </StatusBadge>
              </div>

              <ul className="hg-arch-list">
                <li>Listens on a dedicated ESP-NOW emergency route for instant MPU6050 fall packets.</li>
                <li>Fires SIM800L AT+CMGS SMS immediately using NVS-cached site emergency contacts.</li>
                <li>Logs incidents, audit trails, and SMS delivery status to Cloud Firestore.</li>
                <li>Strictly blocks SMS for non-fall alerts (geofence breach &amp; work-hour removal).</li>
              </ul>
            </article>
          </div>

          {/* Monochromatic Notification Policy Table */}
          <div className="hg-policy-shell" data-reveal>
            <div className="hg-policy-head">
              <div style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
                <BellIcon size={22} animate="hover" motion="playful-elastic" />
                <span className="hg-mono" style={{ fontWeight: 600, fontSize: "var(--hg-text-xs)" }}>
                  AUTHORITATIVE NOTIFICATION &amp; SMS POLICY
                </span>
              </div>
              <span className="hg-mono" style={{ fontSize: "var(--hg-text-2xs)", color: "var(--hg-text-muted)" }}>
                ENFORCED SERVER-SIDE
              </span>
            </div>

            <div className="hg-policy-table-wrap">
              <table className="hg-policy-table">
                <thead>
                  <tr>
                    <th>Helmet Event</th>
                    <th>Attendance</th>
                    <th>Site Web &amp; Push</th>
                    <th>SIM800L SMS</th>
                  </tr>
                </thead>
                <tbody>
                  {POLICY_ROWS.map((r) => (
                    <tr key={r.event}>
                      <td style={{ fontWeight: 700 }}>{r.event}</td>
                      <td className="hg-mono">{r.attendance}</td>
                      <td>{r.web}</td>
                      <td>
                        <StatusBadge tone={r.sms === "SIM800L SMS" ? "danger" : "neutral"}>
                          {r.sms}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: SITE-SCOPED ACCESS & QUICK DEMO LAUNCH */}
      <section id="access" className="hg-editorial-section hg-access-section">
        <div className="hg-editorial-container">
          <div className="hg-access-curtain hg-spotlight-card" data-reveal onPointerMove={handleSpotlightMove}>
            <div className="hg-access-left">
              <span className="hg-mono hg-section-kicker">READY FOR SITE DEPLOYMENT</span>
              <h2 className="hg-editorial-h2">Enter your isolated project site console.</h2>
              <p className="hg-editorial-lead">
                Inspect live helmet telemetry, test cross-site isolation between Skyline Tower BGC
                and Harbor Bridge Cebu, or sign in with your provisioned Firebase credentials.
              </p>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem", marginTop: "0.5rem" }}>
                <MagneticWrap>
                  <Link to="/login" className="hg-btn hg-btn-primary" style={{ paddingInline: "1.45rem" }}>
                    <ShieldIcon size={18} animate="hover" motion="playful-elastic" />
                    <span>Sign In with Credentials</span>
                  </Link>
                </MagneticWrap>
                <button
                  type="button"
                  className="hg-btn hg-btn-secondary"
                  onClick={() => scrollToSection(".hg-editorial-hero")}
                >
                  <span>Back to Top</span>
                </button>
              </div>
            </div>

            <div className="hg-access-demo-list">
              <div className="hg-mono hg-access-demo-head">
                <CpuIcon size={18} animate="hover" />
                <span>INSTANT ISOLATED SITE PREVIEW</span>
              </div>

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
                        {acct.siteName} · <code className="hg-mono">{acct.siteId}</code>
                      </div>
                    </div>
                  </div>
                  <StatusBadge tone="neutral">
                    {acct.role === "admin" ? "Admin/Host" : "Worker"}
                  </StatusBadge>
                </button>
              ))}
            </div>
          </div>

          <footer className="hg-editorial-footer hg-mono">
            <span>HELMGUARD // SITE-SCOPED SAFETY &amp; ATTENDANCE</span>
            <span>ESP32 · MPU6050 · GPS · SIM800L · FIREBASE</span>
          </footer>
        </div>
      </section>
    </div>
  );
}
