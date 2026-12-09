import type { PublicUser } from "@/types";
/**
 * Client-side session state.
 *  - The short-lived access token is kept in memory only. After a reload it is recovered through
 *    the API's httpOnly refresh cookie (see authService.restore), which scripts cannot read.
 *  - The signed-in user's profile is kept so the app knows whether to try that refresh:
 *    in localStorage with "Remember me", otherwise in sessionStorage (gone when the tab closes).
 */
const PROFILE_KEY = "inkwell.profile";
const NAMES_KEY = "inkwell.names";
const hasWindow = () => typeof window !== "undefined";
let accessToken: string | null = null;
export interface JwtClaims {
  sub: string;
  email?: string;
  exp?: number;
}
export function decodeToken(token: string): JwtClaims | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const claims = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as JwtClaims;
    return claims.sub ? claims : null;
  } catch {
    return null;
  }
}
/** Treat a token as expired a few seconds early so a request does not race its expiry. */
const SKEW_MS = 5_000;
export const session = {
  /** The in-memory access token, or null when missing or about to expire. */
  token(): string | null {
    if (!accessToken) return null;
    const claims = decodeToken(accessToken);
    if (!claims || (claims.exp && claims.exp * 1000 - SKEW_MS <= Date.now())) return null;
    return accessToken;
  },
  setToken(token: string | null) {
    accessToken = token;
  },
  profile(): PublicUser | null {
    if (!hasWindow()) return null;
    const raw = localStorage.getItem(PROFILE_KEY) ?? sessionStorage.getItem(PROFILE_KEY);
    try {
      return raw ? (JSON.parse(raw) as PublicUser) : null;
    } catch {
      return null;
    }
  },
  save(token: string, profile: PublicUser, remember: boolean) {
    session.clear();
    accessToken = token;
    (remember ? localStorage : sessionStorage).setItem(PROFILE_KEY, JSON.stringify(profile));
  },
  clear() {
    accessToken = null;
    if (!hasWindow()) return;
    localStorage.removeItem(PROFILE_KEY);
    sessionStorage.removeItem(PROFILE_KEY);
  },
  /** The API login response has no name. Remember names from registration so they can be shown again. */
  rememberName(email: string, name: string) {
    if (!hasWindow()) return;
    const names = JSON.parse(localStorage.getItem(NAMES_KEY) ?? "{}") as Record<string, string>;
    names[email.toLowerCase()] = name;
    localStorage.setItem(NAMES_KEY, JSON.stringify(names));
  },
  nameFor(email: string): string | null {
    if (!hasWindow()) return null;
    try {
      const names = JSON.parse(localStorage.getItem(NAMES_KEY) ?? "{}") as Record<string, string>;
      return names[email.toLowerCase()] ?? null;
    } catch {
      return null;
    }
  },
};
