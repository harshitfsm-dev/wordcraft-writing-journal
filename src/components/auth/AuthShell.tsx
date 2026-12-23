import type { ReactNode } from "react";
import { Logo } from "@/components/common";

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col lg:grid lg:grid-cols-2">
      <div className="on-navy px-6 py-5 lg:hidden"><Logo light /></div>
      <aside className="on-navy m-3 mr-0 hidden flex-col justify-between rounded-3xl p-12 lg:flex">
        <Logo light />
        <div className="max-w-lg">
          <p className="text-5xl font-bold leading-[1.1] tracking-tight xl:text-6xl">“Writing is thinking on paper.”</p>
          <p className="mt-6 text-sidebar-foreground">— William Zinsser</p>
        </div>
        <p className="text-sm text-sidebar-foreground">Journal daily. Learn from your own words. Grow as a writer.</p>
      </aside>
      <main className="flex flex-1 justify-center px-6 py-12 lg:items-center">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
