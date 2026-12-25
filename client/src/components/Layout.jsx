import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useApp } from "../context/AppContext";

const links = [
  { to: "/", label: "Dashboard" },
  { to: "/interview", label: "Interview" },
  { to: "/practice", label: "English Practice" },
  { to: "/history", label: "History" },
  { to: "/progress", label: "Progress" },
  { to: "/settings", label: "Settings" },
];

export default function Layout() {
  const { settings, updateSettings, toast } = useApp();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const current = links.find((link) =>
    link.to === "/" ? location.pathname === "/" : location.pathname.startsWith(link.to)
  );

  return (
    <div className="app-shell">
      {open ? <button className="sidebar-backdrop" aria-label="Close menu" onClick={() => setOpen(false)} /> : null}
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">IC</div>
          <div>
            <strong>Interview Coach</strong>
            <small>Practice. Speak. Improve.</small>
          </div>
        </div>
        <nav className="nav-list">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/"}
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              onClick={() => setOpen(false)}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="main">
        <div className="topbar">
          <div className="row">
            <button className="btn ghost menu-btn" onClick={() => setOpen((value) => !value)}>
              Menu
            </button>
            <div>
              <div className="muted">Now practicing</div>
              <strong>{current?.label || "Coach"}</strong>
            </div>
          </div>
          <div className="row">
            <span className="chip">{settings.voiceEnabled ? "Voice on" : "Voice off"}</span>
            <button
              className="btn secondary"
              onClick={() =>
                updateSettings({ theme: settings.theme === "dark" ? "light" : "dark" })
              }
            >
              {settings.theme === "dark" ? "Light theme" : "Dark theme"}
            </button>
          </div>
        </div>
        <Outlet />
      </main>
      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  );
}
