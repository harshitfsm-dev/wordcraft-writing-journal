import type { PublicUser, User } from "@/types";
import { db, ensureSeed } from "@/utils/storage";
import { delay, uid } from "@/utils/text";

const toPublic = ({ password: _p, ...u }: User): PublicUser => u;

export const authService = {
  async login(email: string, password: string, remember = true): Promise<PublicUser> {
    ensureSeed();
    await delay(500);
    const user = db.users().find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!user || user.password !== password) throw new Error("Invalid email or password.");
    db.setSession({ userId: user.id }, remember);
    return toPublic(user);
  },
  async register(name: string, email: string, password: string): Promise<PublicUser> {
    ensureSeed();
    await delay(500);
    const users = db.users();
    if (users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase())) throw new Error("An account with this email already exists.");
    const user: User = { id: uid(), name: name.trim(), email: email.trim(), password, createdAt: new Date().toISOString() };
    db.setUsers([...users, user]);
    db.setSession({ userId: user.id });
    return toPublic(user);
  },
  async logout() {
    await delay(150);
    db.setSession(null);
  },
  getCurrentUser(): PublicUser | null {
    ensureSeed();
    const s = db.session();
    if (!s) return null;
    const u = db.users().find((x) => x.id === s.userId);
    return u ? toPublic(u) : null;
  },
  currentUserId(): string {
    const s = db.session();
    if (!s) throw new Error("Not signed in");
    return s.userId;
  },
};
