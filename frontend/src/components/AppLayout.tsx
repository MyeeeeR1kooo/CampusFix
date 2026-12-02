import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";

import { landingFor, navItemsFor, useAuth } from "../features/auth/AuthContext";
import { ROLE_LABELS } from "../lib/labels";
import { Icon, type IconName } from "./Icon";
import { BrandIcon } from "./BrandIcon";

const NAV_ICONS: Record<string, IconName> = {
  "/reports": "doc",
  "/workbench": "doc",
  "/analytics": "chart",
  "/locations": "building",
  "/admin/users": "users",
  "/assignments": "wrench",
};

const CREATE_REPORT = "/reports/new";

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  if (!user) return null;
  const isAdmin = user.role === "ADMIN";
  const roleLabel = ROLE_LABELS[user.role];
  const links = navItemsFor(user.role).filter((link) => link.to !== CREATE_REPORT);

  const onLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  const brand = (
    <Link to={landingFor(user.role)} className="brand" title="CampusFix">
      <span className="brand-mark" aria-hidden="true"><BrandIcon /></span>
      <span className="brand-wordmark">CampusFix</span>
    </Link>
  );
  const navigation = (
    <nav className="shell-navigation" aria-label="Main">
      <ul>
        {links.map((link) => (
          <li key={link.to}>
            <NavLink to={link.to} end title={link.label} className="shell-link">
              <Icon name={NAV_ICONS[link.to] ?? "doc"} className="icon-sm" />
              <span className="shell-link-label">{link.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
  const account = (
    <div className="shell-account">
      <div className="shell-user" title={user.name}>
        <span>{user.name}</span>
        {!isAdmin && <span className="role-pill">{roleLabel}</span>}
      </div>
      <button
        type="button"
        className="ghost shell-logout"
        onClick={onLogout}
        disabled={signingOut}
        title={signingOut ? "Logging out…" : "Log out"}
      >
        <Icon name="out" className="icon-sm" />
        <span className="shell-logout-label">{signingOut ? "Logging out…" : "Log out"}</span>
      </button>
    </div>
  );

  return (
    <div className={isAdmin ? "app-shell app-shell-admin" : "app-shell app-shell-member"}>
      <a className="skip-link" href="#main">Skip to content</a>
      {isAdmin ? (
        <aside className="admin-sidebar" aria-label="Administrator workspace">
          <div className="sidebar-identity">
            {brand}
            <span className="role-pill">{roleLabel}</span>
          </div>
          {navigation}
          {account}
        </aside>
      ) : (
        <header className="app-header">
          <div className="topbar">
            {brand}
            {navigation}
            <div className="topbar-actions">
              {user.role === "REPORTER" && (
                <NavLink to={CREATE_REPORT} className="button primary new-repair" title="Create a repair report">
                  <Icon name="plus" className="icon-sm" />
                  <span className="new-repair-label">Create a repair report</span>
                  <span className="new-repair-compact" aria-hidden="true">New</span>
                </NavLink>
              )}
              {account}
            </div>
          </div>
        </header>
      )}

      <main className="app-main" id="main" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
