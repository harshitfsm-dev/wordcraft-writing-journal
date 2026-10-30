import type { ReactNode } from "react";
import { Logo } from "@/components/common";

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-navy p-12 lg:flex">
        <Logo light />
        <div className="absolute -right-24 top-1/3 h-80 w-80 rounded-full bg-gold/10 blur-3xl" />
        <div className="relative max-w-md">
          <p className="font-serif text-4xl leading-tight text-navy-foreground">
            “Writing is thinking <span className="italic text-gold">on paper.</span>”
          </p>
          <p className="mt-4 text-sm text-sidebar-foreground">— William Zinsser</p>
        </div>
        <p className="text-sm text-sidebar-foreground">Journal daily. Learn from your own words. Grow as a writer.</p>
      </aside>
      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Logo /></div>
          {children}
        </div>
      </main>
    </div>
  );
}
