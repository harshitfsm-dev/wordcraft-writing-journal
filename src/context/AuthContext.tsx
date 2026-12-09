import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { PublicUser } from "@/types";
import { authService } from "@/services/authService";

interface AuthState {
  user: PublicUser | null;
  ready: boolean;
  login: (email: string, password: string, remember?: boolean) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    void authService.restore().then((u) => {
      if (!live) return;
      setUser(u);
      setReady(true);
    });
    return () => { live = false; };
  }, []);

  const login = useCallback(async (e: string, p: string, r?: boolean) => {
    qc.clear();
    setUser(await authService.login(e, p, r));
  }, [qc]);
  const register = useCallback(async (n: string, e: string, p: string) => {
    qc.clear();
    setUser(await authService.register(n, e, p));
  }, [qc]);
  const logout = useCallback(async () => {
    await authService.logout();
    qc.clear();
    setUser(null);
  }, [qc]);

  return <Ctx.Provider value={{ user, ready, login, register, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
}
