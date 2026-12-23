import { Link, useNavigate } from "@tanstack/react-router";
import { BookMarked, FileText, Folder, LayoutDashboard, LogOut, MessageCircleQuestion, Mic, PanelLeftClose, PanelLeftOpen, PenLine, Settings, Feather } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "@/components/common";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/posts", label: "My Posts", icon: FileText },
  { to: "/ask", label: "Ask My Journal", icon: MessageCircleQuestion },
  { to: "/categories", label: "Categories", icon: Folder },
  { to: "/vocabulary", label: "My Vocabulary", icon: BookMarked },
  { to: "/speaking", label: "Speaking Practice", icon: Mic },
  { to: "/new", label: "New Entry", icon: PenLine },
] as const;

export function Sidebar({ collapsed = false, onToggle, onNavigate }: { collapsed?: boolean; onToggle?: () => void; onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const initials = user?.name.split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase();
  const itemCls = "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";

  return (
    <div className="flex h-full flex-col bg-sidebar p-4">
      <div className={cn("mb-8 flex items-center", collapsed ? "justify-center" : "justify-between")}>
        {collapsed ? <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gold text-gold-foreground"><Feather className="h-5 w-5" /></span> : <Logo light />}
        {onToggle && !collapsed && (
          <button onClick={onToggle} aria-label="Collapse sidebar" className="rounded-md p-1.5 text-sidebar-foreground hover:bg-sidebar-accent"><PanelLeftClose className="h-4 w-4" /></button>
        )}
      </div>
      {onToggle && collapsed && (
        <button onClick={onToggle} aria-label="Expand sidebar" className="mx-auto mb-4 rounded-md p-1.5 text-sidebar-foreground hover:bg-sidebar-accent"><PanelLeftOpen className="h-4 w-4" /></button>
      )}
      <nav className="flex flex-1 flex-col gap-1">
        {NAV.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            onClick={onNavigate}
            title={collapsed ? label : undefined}
            className={cn(itemCls, collapsed && "justify-center px-2")}
            activeProps={{ className: "!bg-sidebar-accent !text-sidebar-accent-foreground shadow-[inset_3px_0_0_var(--gold)]" }}
          >
            <Icon className={cn("h-[18px] w-[18px] shrink-0", to === "/new" && "text-gold")} />
            {!collapsed && label}
          </Link>
        ))}
      </nav>
      <div className="space-y-1 border-t border-sidebar-border pt-4">
        <Link to="/settings" onClick={onNavigate} title="Settings" className={cn(itemCls, collapsed && "justify-center px-2")} activeProps={{ className: "!bg-sidebar-accent !text-sidebar-accent-foreground" }}>
          <Settings className="h-[18px] w-[18px]" /> {!collapsed && "Settings"}
        </Link>
        <button
          className={cn(itemCls, "w-full", collapsed && "justify-center px-2")}
          title="Logout"
          onClick={async () => { await logout(); toast.success("Signed out. See you soon."); navigate({ to: "/login" }); }}
        >
          <LogOut className="h-[18px] w-[18px]" /> {!collapsed && "Logout"}
        </button>
        <div className={cn("mt-3 flex items-center gap-3 rounded-lg bg-sidebar-accent p-2.5", collapsed && "justify-center")}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold text-sm font-semibold text-gold-foreground">{initials}</span>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-sidebar-accent-foreground">{user?.name}</p>
              <p className="truncate text-xs text-sidebar-foreground">{user?.email}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
