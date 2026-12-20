import { NavLink, Outlet } from "react-router-dom";

// Each feature adds its page here.
const navItems = [
  { to: "/tickets", label: "Tickets" },
  { to: "/dashboard", label: "Dashboard" },
  { to: "/knowledge", label: "Knowledge base" },
];

export default function Layout() {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="28" height="28">
              <rect width="32" height="32" rx="8" fill="#06D6A0" />
              <path d="M8 17l5 5 11-12" fill="none" stroke="#073B4C" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="brand-name">
            Accountable
            <small>Support</small>
          </span>
        </div>
        <nav aria-label="Main">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} className="nav-link">
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
