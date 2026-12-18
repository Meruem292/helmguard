import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { StatusBadge } from "@helmguard/ui";
import {
  AzzetEmoji,
  HardHatIcon,
  LockIcon,
  RocketIcon,
  ShieldIcon,
  UserIcon,
} from "@/azzet-kit";
import { MascotThemeToggle } from "@/components/AppShell";
import { AzzetMascot, useTactileEntrance } from "@/components/MascotCompanion";
import { useAuth } from "@/lib/auth-context";
import { DEMO_ACCOUNTS } from "@/lib/sandbox-seed";

const LoginSchema = z.object({
  email: z.string().email("Enter a valid site account email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});
type LoginFormValues = z.infer<typeof LoginSchema>;

export function LoginPage() {
  const { signInWithPassword, signInDemoAccount, error } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const scopeRef = useTactileEntrance();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: "", password: "" },
  });

  const hasValidationError = Boolean(error || errors.email || errors.password);

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitting(true);
    const ok = await signInWithPassword(values.email, values.password);
    setSubmitting(false);
    if (ok) navigate("/dashboard");
  };

  return (
    <main
      ref={scopeRef}
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "var(--hg-space-lg) var(--hg-space-md)",
        gap: "var(--hg-space-lg)",
      }}
    >
      {/* Top Lockup */}
      <div
        style={{
          width: "min(100%, 58rem)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "1rem",
        }}
      >
        <Link
          to="/"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.75rem",
            textDecoration: "none",
            color: "inherit",
          }}
        >
          <div
            style={{
              width: "2.85rem",
              height: "2.85rem",
              borderRadius: "0.85rem",
              background: "var(--hg-surface-1)",
              border: "1.5px solid var(--hg-border-strong)",
              padding: "2px",
              boxShadow: "var(--hg-clay-pill)",
              overflow: "hidden",
            }}
          >
            <img
              src="/helmguard-beaver.png"
              alt="Helmguard Mascot"
              style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "0.72rem", display: "block" }}
            />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: "1.18rem", letterSpacing: "-0.02em", lineHeight: 1.1 }}>
              Helmguard
            </div>
            <div style={{ fontSize: "var(--hg-text-xs)", color: "var(--hg-text-muted)" }}>
              Site-Scoped Construction Safety &amp; Helmet Attendance
            </div>
          </div>
        </Link>
        <MascotThemeToggle />
      </div>

      <div className="hg-grid-panels" style={{ width: "min(100%, 58rem)", alignItems: "start" }}>
        {/* Credentials Card with Live Mascot Companion */}
        <section className="hg-card" data-animate="card" style={{ padding: "var(--hg-space-lg)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "var(--hg-space-md)", flexWrap: "wrap" }}>
            <AzzetMascot
              state={hasValidationError ? "error" : "welcome"}
              size={84}
              interactive
            />
            <div style={{ flex: "1 1 12rem", minWidth: 0 }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", marginBottom: "0.2rem" }}>
                <LockIcon size={18} animate="hover" motion="playful-elastic" />
                <span
                  style={{
                    fontSize: "var(--hg-text-2xs)",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    color: "var(--hg-text-muted)",
                  }}
                >
                  Firebase Site Claims Auth
                </span>
              </div>
              <h1 style={{ margin: 0, fontSize: "var(--hg-text-xl)", fontWeight: 800, letterSpacing: "-0.025em" }}>
                Sign in to your site
              </h1>
              <p style={{ margin: "0.2rem 0 0", fontSize: "var(--hg-text-xs)", color: "var(--hg-text-muted)" }}>
                Every operational query and alert is strictly locked to your assigned <code>siteId</code>.
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              style={{
                marginBottom: "var(--hg-space-md)",
                padding: "0.7rem 0.9rem",
                borderRadius: "var(--hg-radius-sm)",
                background: "var(--hg-danger-soft)",
                color: "var(--hg-danger)",
                fontSize: "var(--hg-text-sm)",
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: "0.55rem",
              }}
            >
              <AzzetEmoji name="bug-panic" size={24} trigger="mount" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
            <div>
              <label htmlFor="email" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600, marginBottom: "0.35rem" }}>
                Work Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                className="hg-input"
                placeholder="admin.alpha@helmguard.local"
                {...register("email")}
              />
              {errors.email && (
                <p style={{ margin: "0.25rem 0 0", color: "var(--hg-danger)", fontSize: "var(--hg-text-xs)" }}>
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="password" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600, marginBottom: "0.35rem" }}>
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                className="hg-input"
                placeholder="••••••••••••"
                {...register("password")}
              />
              {errors.password && (
                <p style={{ margin: "0.25rem 0 0", color: "var(--hg-danger)", fontSize: "var(--hg-text-xs)" }}>
                  {errors.password.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="hg-btn hg-btn-primary"
              style={{ width: "100%", marginTop: "0.25rem" }}
            >
              <RocketIcon size={20} animate="hover" motion="playful-elastic" sound />
              <span>{submitting ? "Verifying Site Claims…" : "Sign In"}</span>
            </button>
          </form>
        </section>

        {/* Provisioned Multi-Site Demo Accounts */}
        <section className="hg-card-flush" data-animate="card">
          <div className="hg-card-header">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                <ShieldIcon size={22} animate="hover" motion="playful-elastic" />
                <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>
                  Provisioned Site Accounts
                </h2>
              </div>
              <p style={{ margin: "0.2rem 0 0", fontSize: "var(--hg-text-xs)", color: "var(--hg-text-muted)" }}>
                Switch between isolated construction sites to verify RBAC &amp; site boundaries.
              </p>
            </div>
          </div>

          <div>
            {DEMO_ACCOUNTS.map((acct) => (
              <button
                key={acct.uid}
                type="button"
                data-testid={`demo-login-${acct.uid}`}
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
                <div style={{ display: "flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                  {acct.role === "admin" ? (
                    <HardHatIcon size={28} animate="hover" motion="playful-elastic" sound />
                  ) : (
                    <UserIcon size={28} animate="hover" motion="playful-elastic" sound />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: "var(--hg-text-sm)", color: "var(--hg-text)" }}>
                      {acct.displayName}
                    </div>
                    <div style={{ fontSize: "var(--hg-text-xs)", color: "var(--hg-text-muted)", marginTop: "0.1rem" }}>
                      {acct.siteName} · <code>{acct.siteId}</code>
                    </div>
                  </div>
                </div>

                <StatusBadge tone={acct.role === "admin" ? "accent" : "info"}>
                  {acct.role === "admin" ? "Admin/Host" : "Worker"}
                </StatusBadge>
              </button>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
