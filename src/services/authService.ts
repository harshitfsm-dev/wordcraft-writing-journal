import type { PublicUser } from "@/types";
import { session, decodeToken } from "@/utils/session";
import { api, refreshAccessToken } from "./apiClient";
interface AuthResponse { accessToken: string; tokenType: string; expiresIn: number }
interface UserResponse { id: number; name: string; email: string }
export const authService = {
  /** Signs in. The API also sets the httpOnly refresh cookie, which keeps the session alive. */
  async login(email: string, password: string, remember = true): Promise<PublicUser> {
    const cleanEmail = email.trim();
    const res = await api<AuthResponse>("/api/auth/login", { method: "POST", json: { email: cleanEmail, password }, anonymous: true });
    const claims = decodeToken(res.accessToken);
    if (!claims) throw new Error("The server returned an unreadable sign-in token.");
    // The login response carries only a token, so the name comes from sign-up on this browser, else the email.
    const user: PublicUser = {
      id: claims.sub,
      email: claims.email ?? cleanEmail.toLowerCase(),
      name: session.nameFor(cleanEmail) ?? cleanEmail.split("@")[0] ?? cleanEmail,
    };
    session.save(res.accessToken, user, remember);
    return user;
  },
  /** Creates the account, then signs in because registration does not return a token. */
  async register(name: string, email: string, password: string): Promise<PublicUser> {
    const created = await api<UserResponse>("/api/auth/register", { method: "POST", json: { name: name.trim(), email: email.trim(), password }, anonymous: true });
    session.rememberName(created.email, created.name);
    return authService.login(email, password, true);
  },
  /** Asks for a reset link by email. The API answers the same whether or not the email has an account. */
  async requestPasswordReset(email: string): Promise<void> {
    await api<void>("/api/auth/forgot-password", { method: "POST", json: { email: email.trim() }, anonymous: true });
  },
  /** Sets a new password from the token in a reset link. Signs the account out everywhere. */
  async resetPassword(token: string, password: string): Promise<void> {
    await api<void>("/api/auth/reset-password", { method: "POST", json: { token, password }, anonymous: true });
  },
  /** Ends the session on the server (revokes the refresh token and clears the cookie), then forgets it here. */
  async logout() {
    try {
      await api<void>("/api/auth/logout", { method: "POST", anonymous: true });
    } catch {
      // Signing out locally must work even when the server is unreachable.
    }
    session.clear();
  },
  /** On page load: recover the signed-in user from the refresh cookie, or null when there is no session. */
  async restore(): Promise<PublicUser | null> {
    const profile = session.profile();
    if (!profile) return null;
    if (session.token() || (await refreshAccessToken())) return profile;
    session.clear();
    return null;
  },
};
