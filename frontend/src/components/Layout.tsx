import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useMatch } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { useBackfill } from "../backfill/BackfillProvider";
import { initials } from "../lib/format";
import { formatProbability, riskClass, riskLabel } from "../lib/risk";
import { todayPodgorica } from "../lib/date";
import { useRisk } from "../risk/RiskProvider";
import { Icon, type IconName } from "./Icon";
import { Logo } from "./Illustrations";

const MENU_KEY = "dnevnik.sidebarCollapsed";

const NAV: { to: string; label: string; short: string; icon: IconName; end?: boolean }[] = [
  { to: "/", label: "Danas", short: "Danas", icon: "home", end: true },
  { to: "/entries", label: "Istorija", short: "Istorija", icon: "calendar", end: true },
  { to: "/dark", label: "Mrak režim", short: "Mrak", icon: "moon" },
  { to: "/settings", label: "Profil", short: "Profil", icon: "user" },
];

function BackfillBanner() {
  const { status, dismiss } = useBackfill();
  if (status.state === "idle") return null;

  if (status.state === "running") {
    return (
      <div className="banner" role="status">
        Učitavam istoriju vremena za tvoju lokaciju…
      </div>
    );
  }
  return (
    <div className={`banner ${status.state === "done" ? "banner-ok" : "banner-warn"}`} role="status">
      <span>
        {status.state === "done"
          ? `Istorija vremena učitana (${status.rows} sati).`
          : `Lokacija je sačuvana, ali istorija vremena nije učitana: ${status.message}`}
      </span>
      <button type="button" className="icon-button" onClick={dismiss} aria-label="Zatvori obavještenje">
        <Icon name="close" size={18} />
      </button>
    </div>
  );
}

function SidebarRisk({ collapsed }: { collapsed: boolean }) {
  const { rows } = useRisk();
  const today = rows?.find((r) => r.day === todayPodgorica());
  if (!today) return null;
  const tone = riskClass(today.level);
  const percent = formatProbability(today.probability);
  const text = `${riskLabel(today.level)}${percent ? ` · ${percent}` : ""}`;
  if (collapsed) {
    return <span className={`risk-dot tone-${tone}`} title={`Rizik danas: ${text}`} aria-label={`Rizik danas: ${text}`} />;
  }
  return (
    <div className="sidebar-risk">
      <span className={`risk-dot tone-${tone}`} />
      <div>
        <div className="sidebar-risk-label">Rizik danas</div>
        <div className={`sidebar-risk-value tone-${tone}`}>{text}</div>
      </div>
    </div>
  );
}

export function Layout() {
  const { profile, session } = useAuth();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(MENU_KEY) === "1");
  useEffect(() => {
    localStorage.setItem(MENU_KEY, collapsed ? "1" : "0");
  }, [collapsed]);

  // Forms have their own save bar on phones, so the bottom navigation steps aside.
  const onNew = useMatch("/entries/new");
  const onEdit = useMatch("/entries/:id/edit");
  const hideBottomNav = Boolean(onNew || onEdit);

  const name = profile?.display_name ?? session?.user.email ?? "";
  const avatar = initials(name);

  return (
    <div className={`shell${collapsed ? " is-collapsed" : ""}${hideBottomNav ? " no-bottom-nav" : ""}`}>
      <aside className="sidebar" aria-label="Glavni meni">
        <div className="sidebar-top">
          {!collapsed && (
            <Link to="/" className="brand">
              <Logo />
              Dnevnik migrene
            </Link>
          )}
          <button
            type="button"
            className="sidebar-toggle"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Otvori meni" : "Zatvori meni"}
            title={collapsed ? "Otvori meni" : "Zatvori meni"}
            aria-expanded={!collapsed}
          >
            <Icon name={collapsed ? "menuOpen" : "menuClose"} />
          </button>
        </div>

        <Link to="/entries/new" className="sidebar-new" aria-label="Nova glavobolja" title="Nova glavobolja">
          <Icon name="plus" size={collapsed ? 20 : 18} strokeWidth={2.4} />
          {!collapsed && "Nova glavobolja"}
        </Link>

        <nav className="sidebar-nav">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className="sidebar-link"
              aria-label={collapsed ? item.label : undefined}
              title={collapsed ? item.label : undefined}
            >
              <Icon name={item.icon} />
              {!collapsed && item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-spacer" />
        <SidebarRisk collapsed={collapsed} />
        <Link to="/settings" className="sidebar-user" title={collapsed ? name : undefined}>
          <span className="avatar avatar-sm">{avatar}</span>
          {!collapsed && <span className="sidebar-user-name">{name}</span>}
        </Link>
      </aside>

      <div className="shell-main">
        <BackfillBanner />
        <main className="page">
          <Outlet />
        </main>
      </div>

      {!hideBottomNav && (
        <nav className="bottom-nav" aria-label="Glavni meni">
          {NAV.slice(0, 2).map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className="bottom-link">
              <Icon name={item.icon} size={24} />
              {item.short}
            </NavLink>
          ))}
          <Link to="/entries/new" className="bottom-add" aria-label="Nova glavobolja">
            <Icon name="plus" size={26} strokeWidth={2.4} />
          </Link>
          {NAV.slice(2).map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className="bottom-link">
              <Icon name={item.icon} size={24} />
              {item.short}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}
