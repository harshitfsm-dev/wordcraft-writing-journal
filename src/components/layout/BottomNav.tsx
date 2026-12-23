import { Link, useLocation } from "@tanstack/react-router";
import { FileText, LayoutDashboard, MessageCircleQuestion, Mic, PenLine } from "lucide-react";

/** The most used pages, within thumb reach on a phone. Everything else is in the menu. */
const ITEMS = [
  { to: "/dashboard", label: "Dashboard", text: "Dashboard", icon: LayoutDashboard },
  { to: "/posts", label: "My Posts", text: "My Posts", icon: FileText },
  { to: "/new", label: "New Entry", text: "New Entry", icon: PenLine },
  { to: "/ask", label: "Ask My Journal", text: "Ask", icon: MessageCircleQuestion },
  { to: "/speaking", label: "Speaking Practice", text: "Speaking", icon: Mic },
] as const;

export function BottomNav() {
  const { pathname } = useLocation();
  // The editor has its own bar of actions here, and a stray tap would lose unsaved writing.
  if (/^\/(new|edit)(\/|$)/.test(pathname)) return null;
  return (
    <nav
      aria-label="Main pages"
      className="on-navy fixed inset-x-0 bottom-0 z-20 grid h-16 grid-cols-5 px-1 lg:hidden"
    >
      {ITEMS.map(({ to, label, text, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          aria-label={label}
          className="group flex flex-col items-center justify-center gap-1 rounded-lg text-[0.6875rem] font-medium text-sidebar-foreground -outline-offset-4 aria-[current=page]:font-semibold aria-[current=page]:text-navy-foreground"
        >
          <span className="flex h-7 w-12 items-center justify-center rounded-full transition-colors group-aria-[current=page]:bg-sidebar-primary group-aria-[current=page]:text-sidebar-primary-foreground">
            <Icon className="h-5 w-5" />
          </span>
          {text}
        </Link>
      ))}
    </nav>
  );
}
