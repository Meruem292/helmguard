import React, { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { LockIcon, RocketIcon } from "@/azzet-kit";
import { MascotThemeToggle } from "@/components/AppShell";
import { useTactileEntrance } from "@/components/MascotCompanion";
import { TelemetryFieldCanvas } from "@/components/TelemetryFieldCanvas";
import { useAuth } from "@/lib/auth-context";

const LoginSchema = z.object({
  email: z.string().email("Enter a valid site account email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});
type LoginFormValues = z.infer<typeof LoginSchema>;

export function LoginPage() {
  const { signInWithPassword, error, firebaseReady } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const scopeRef = useTactileEntrance();

  const scrollProgressRef = useRef(0);
  const scrollVelocityRef = useRef(0);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitting(true);
    const ok = await signInWithPassword(values.email, values.password);
    setSubmitting(false);
    if (ok) navigate("/dashboard");
  };

  return (
    <div className="hg-editorial-root" style={{ display: "flex", flexDirection: "column" }}>
      <TelemetryFieldCanvas
        scrollProgressRef={scrollProgressRef}
        scrollVelocityRef={scrollVelocityRef}
        paused={false}
      />

      <header className="hg-editorial-nav">
        <div className="hg-editorial-nav-inner">
          <Link to="/" className="hg-editorial-brand">
            <span className="hg-editorial-brand-mark">
              <img src="/helmguard-beaver.png" alt="Helmguard" />
            </span>
            <span className="hg-editorial-brand-text">
              <strong>HELMGUARD</strong>
              <span className="hg-mono hg-mobile-hidden">SITE CONSOLE AUTH</span>
            </span>
          </Link>
          <MascotThemeToggle />
        </div>
      </header>

      <main
        ref={scopeRef}
        style={{
          position: "relative",
          zIndex: 2,
          flex: 1,
          display: "grid",
          placeItems: "center",
          padding: "clamp(1.5rem, 4vh, 3rem) var(--hg-space-md)",
        }}
      >
        <section
          className="hg-card"
          data-animate="card"
          style={{
            width: "min(100%, 29rem)",
            padding: "clamp(1.35rem, 1.1rem + 1.2vw, 2.25rem)",
            display: "flex",
            flexDirection: "column",
            gap: "1.15rem",
          }}
        >
          <div>
            <div
              className="hg-mono"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.45rem",
                fontSize: "0.7rem",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "var(--hg-text-muted)",
                marginBottom: "0.45rem",
              }}
            >
              <LockIcon size={17} animate="hover" motion="playful-elastic" />
              <span>FIREBASE SITE CLAIMS AUTH</span>
            </div>
            <h1
              style={{
                margin: 0,
                fontFamily: "var(--hg-font-display)",
                fontSize: "clamp(1.45rem, 1.2rem + 0.8vw, 1.95rem)",
                fontWeight: 700,
                letterSpacing: "-0.03em",
                lineHeight: 1.12,
              }}
            >
              Sign in to your site
            </h1>
            <p
              style={{
                margin: "0.35rem 0 0",
                fontSize: "var(--hg-text-sm)",
                color: "var(--hg-text-muted)",
                lineHeight: 1.5,
              }}
            >
              Operational telemetry, attendance, and emergencies are locked strictly to your
              provisioned <code className="hg-mono">siteId</code>.
            </p>
          </div>

          {!firebaseReady && (
            <div
              role="status"
              data-testid="firebase-config-notice"
              style={{
                padding: "0.8rem 0.95rem",
                borderRadius: "var(--hg-radius-sm)",
                background: "var(--hg-surface-2)",
                border: "1px solid var(--hg-border-strong)",
                fontSize: "var(--hg-text-xs)",
                color: "var(--hg-text-muted)",
                lineHeight: 1.5,
              }}
            >
              <strong style={{ color: "var(--hg-text)", display: "block", marginBottom: "0.2rem" }}>
                Firestore Connection Pending
              </strong>
              Configure <code className="hg-mono">VITE_FIREBASE_API_KEY</code> and project keys in{" "}
              <code className="hg-mono">apps/web/.env.local</code> to authenticate live site
              accounts.
            </div>
          )}

          {error && (
            <div
              role="alert"
              style={{
                padding: "0.75rem 0.95rem",
                borderRadius: "var(--hg-radius-sm)",
                background: "var(--hg-danger-soft)",
                color: "var(--hg-danger)",
                fontSize: "var(--hg-text-xs)",
                fontWeight: 600,
                lineHeight: 1.45,
              }}
            >
              {error}
            </div>
          )}

          <form
            onSubmit={handleSubmit(onSubmit)}
            style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}
          >
            <div>
              <label
                htmlFor="email"
                className="hg-mono"
                style={{
                  display: "block",
                  fontSize: "0.7rem",
                  fontWeight: 600,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: "var(--hg-text-muted)",
                  marginBottom: "0.38rem",
                }}
              >
                Site Account Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                className="hg-input"
                placeholder="name@company.com"
                {...register("email")}
              />
              {errors.email && (
                <p style={{ margin: "0.28rem 0 0", color: "var(--hg-danger)", fontSize: "var(--hg-text-xs)" }}>
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="hg-mono"
                style={{
                  display: "block",
                  fontSize: "0.7rem",
                  fontWeight: 600,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: "var(--hg-text-muted)",
                  marginBottom: "0.38rem",
                }}
              >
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
                <p style={{ margin: "0.28rem 0 0", color: "var(--hg-danger)", fontSize: "var(--hg-text-xs)" }}>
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
              <RocketIcon size={18} animate="hover" motion="playful-elastic" sound />
              <span>{submitting ? "Verifying Site Claims…" : "Sign In"}</span>
            </button>
          </form>

          <div
            className="hg-mono"
            style={{
              paddingTop: "0.85rem",
              borderTop: "1px solid var(--hg-border)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "0.68rem",
              color: "var(--hg-text-muted)",
            }}
          >
            <span>ADMIN / WORKER RBAC</span>
            <Link to="/" style={{ color: "var(--hg-text)", textDecoration: "none", fontWeight: 600 }}>
              Overview →
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
