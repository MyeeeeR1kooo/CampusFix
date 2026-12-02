/**
 * Login page (P0 Baseline `13.1, `13.2).
 *
 * The identifier is the account email; a failed login produces one generic message that
 * never reveals which half was wrong, and an inactive account refuses identically.
 *
 * Form state is React Hook Form with a Zod schema, because `13.2 freezes that pairing for
 * every form in the app — the scaffold establishes it here so later pages follow a working
 * example rather than inventing their own. Login *behaviour* (which accounts exist, what a
 * session means) is issue #47's; this file's job is to show the pairing wired.
 *
 * `13.1 gives this page two more blocks besides the form: 演示账户说明 and 紧急渠道提示. The
 * accounts are #45's real seed (`backend/app/seed.py`), and their passwords exist only in the
 * deployment's demo configuration, so the panel names the accounts and prints no credential —
 * 张越's ruling of 2026-10-08. The emergency notice carries Baseline `2.2's rule; `13.1 gives
 * that notice to this page, and putting it above the form rather than in a footer is ours.
 *
 * Mock mode is a different account set on purpose: `src/mocks/fixtures.ts` serves the
 * `*@campusfix.test` demo users, which `README.md` and `ISSUE-48-HANDOFF.md` document. The
 * panel below lists only the accounts a real backend actually creates.
 *
 * Layout: two panels. The narrative panel answers "what is this system for" before the
 * form asks for anything, and the form panel stays narrow so the fields keep a measure.
 */

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Navigate, useNavigate } from "react-router-dom";

import { landingFor, useAuth } from "./AuthContext";
import { Icon } from "../../components/Icon";
import { BrandIcon } from "../../components/BrandIcon";
import { TextField } from "../../components/Field";
import { ApiError } from "../../api/client";
import { mockSwitchOn } from "../../api/mockBridge";
import { classify } from "../../lib/errors";
import { ROLE_LABELS } from "../../lib/labels";

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login, user, initialising } = useAuth();
  const navigate = useNavigate();

  const [banner, setBanner] = useState<string | null>(null);
  /** Field messages from the server, kept apart from Zod's client-side ones. */
  const [serverFields, setServerFields] = useState<Record<string, string>>({});

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  useEffect(() => {
    if (!initialising && user) navigate(landingFor(user.role), { replace: true });
  }, [initialising, user, navigate]);

  if (!initialising && user) return <Navigate to={landingFor(user.role)} replace />;

  const onSubmit = handleSubmit(async (values) => {
    setBanner(null);
    setServerFields({});
    try {
      const resolved = await login(values.email, values.password);
      navigate(landingFor(resolved.role), { replace: true });
    } catch (error) {
      const classified = classify(error);
      // A 401 with no field errors is the generic refusal; VALIDATION_ERROR is the
      // server saying a specific field is wrong, which belongs beside that field.
      if (classified.kind === "validation" && Object.keys(classified.fields).length > 0) {
        setServerFields(classified.fields);
      } else if (error instanceof ApiError && error.isUnauthorized) {
        setBanner("Email or password is not correct.");
      } else {
        setBanner(classified.message);
      }
    }
  });

  /** Server messages win, because a rejected value means the client schema was not enough. */
  const fieldError = (name: "email" | "password") =>
    serverFields[name] ?? errors[name]?.message;

  return (
    <div className="login-page">
      <div className="login-panel">
        <div className="login-brand">
          <span className="brand-mark" aria-hidden="true"><BrandIcon /></span>
          <span>CampusFix</span>
        </div>
        <span className="login-kicker"><Icon name="building" className="icon-sm" /> CAMPUS REPAIRS, CONNECTED</span>
        <h1>A better campus.<br /><span className="login-outline">One fix</span><br />at a time.</h1>
        <p className="login-lede">
          Report campus facility faults, track repairs and see who acts next
        </p>
        <ol className="login-points" aria-label="Repair workflow">
          <li><strong>Reporters</strong><span>Track each step of their repair</span></li>
          <li><strong>Dispatchers</strong><span>Review, prioritise and assign repairs</span></li>
          <li><strong>Technicians</strong><span>Submit results from the site</span></li>
        </ol>
      </div>

      <div className="login-side">
        <main className="login-card">
          <header className="login-head">
            <h2>Log in</h2>
            <p className="page-sub">Your campus. Your next step.</p>
          </header>

          {/* Baseline `2.2: these events are not this system's to handle. */}
          <div className="banner banner-notice-warning login-emergency">
            <div className="banner-body">
              <strong className="banner-title">Emergencies</strong>
              <span>
                Use the university's emergency channels for safety incidents, medical events and
                police reports.
              </span>
            </div>
          </div>

          {import.meta.env.DEV && mockSwitchOn() && (
            <div className="banner banner-notice-warning" role="note" aria-label="Mock development mode">
              <div className="banner-body">
                <strong className="banner-title">Mock development mode</strong>
                <span>
                  The seed accounts below belong to a real backend and do not work in this
                  mode. Open the Mock preview to choose an available Mock account.
                </span>
                <a href="/mock-preview.html#/queue">Open Mock accounts</a>
              </div>
            </div>
          )}

          {banner ? (
            <div className="banner banner-error" role="alert">
              <div className="banner-body">
                <span>{banner}</span>
              </div>
            </div>
          ) : null}
          <form onSubmit={onSubmit} noValidate>
            <TextField
              id="login-email"
              label="Email"
              required
              type="email"
              autoComplete="username"
              error={fieldError("email")}
              {...register("email")}
            />
            <TextField
              id="login-password"
              label="Password"
              required
              type="password"
              autoComplete="current-password"
              error={fieldError("password")}
              {...register("password")}
            />
            <button type="submit" className="primary login-submit" disabled={isSubmitting}>
              {isSubmitting ? "Logging in…" : "Log in"}
            </button>
          </form>

          <aside className="demo-hint">
            <details>
              <summary>
                <h2>Demo accounts</h2>
                <Icon name="chevron-down" className="icon-sm" />
              </summary>
              <div className="demo-content">
                <ul>
                  <li>
                    <code>admin@example.invalid</code> — {ROLE_LABELS.ADMIN}
                  </li>
                  <li>
                    <code>technician@example.invalid</code> — {ROLE_LABELS.TECHNICIAN}
                  </li>
                  <li>
                    <code>reporter@example.invalid</code> — {ROLE_LABELS.REPORTER}
                  </li>
                </ul>
                <p className="muted">
                  Created by the deployment's seed script. Its passwords are configured there and
                  are never printed on this page.
                </p>
              </div>
            </details>
          </aside>
        </main>
      </div>
    </div>
  );
}
