import { Briefcase, Building2, KanbanSquare, LayoutDashboard, User } from "lucide-react";
import { Link, NavLink } from "react-router";
import { ModeToggle } from "./ModeToggle";

const SECTIONS = [
  { to: "/", name: "Dashboard", Icon: LayoutDashboard },
  { to: "/organizations", name: "Organizations", Icon: Building2 },
  { to: "/contacts", name: "Contacts", Icon: User },
  { to: "/deals", name: "Deals", Icon: Briefcase },
  { to: "/pipeline", name: "Pipeline", Icon: KanbanSquare },
];

export const Sidebar = () => (
  <aside className="on-dark sticky top-0 h-screen bg-midnight px-4 py-7 text-mist">
    <div className="mb-7 ml-3 flex items-center justify-between">
      <Link to="/" className="rounded text-[22px] font-bold tracking-[-0.03em] text-white">
        Accountable
      </Link>
      <ModeToggle />
    </div>
    <nav aria-label="Main" className="grid gap-1">
      {SECTIONS.map(({ to, name, Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === "/"}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-[10px] px-3 py-2.5 ${
              isActive ? "bg-green font-semibold text-midnight" : "font-medium hover:bg-white/8"
            }`
          }
        >
          <Icon size={20} strokeWidth={1.8} aria-hidden />
          {name}
        </NavLink>
      ))}
    </nav>
  </aside>
);
