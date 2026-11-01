import type { Category } from "@/types";
import { db } from "@/utils/storage";
import { delay, uid } from "@/utils/text";
import { authService } from "./authService";

export type CategoryInput = Pick<Category, "name" | "description" | "color">;
export type DeleteMode = "uncategorize" | "delete-posts";

export const categoryService = {
  async getCategories(): Promise<Category[]> {
    await delay(200);
    const userId = authService.currentUserId();
    return db.categories().filter((c) => c.userId === userId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },
  async createCategory(input: CategoryInput): Promise<Category> {
    await delay(300);
    const cat: Category = { ...input, name: input.name.trim(), id: uid(), userId: authService.currentUserId(), createdAt: new Date().toISOString() };
    db.setCategories([...db.categories(), cat]);
    return cat;
  },
  async updateCategory(id: string, input: CategoryInput): Promise<Category> {
    await delay(300);
    const all = db.categories();
    const i = all.findIndex((c) => c.id === id);
    const prev = all[i];
    if (!prev) throw new Error("Category not found");
    const next: Category = { ...prev, ...input, name: input.name.trim() };
    all[i] = next;
    db.setCategories(all);
    return next;
  },
  async deleteCategory(id: string, mode: DeleteMode): Promise<void> {
    await delay(300);
    db.setCategories(db.categories().filter((c) => c.id !== id));
    const posts = db.posts();
    if (mode === "delete-posts") {
      const removed = posts.filter((p) => p.categoryId === id).map((p) => p.id);
      db.setPosts(posts.filter((p) => p.categoryId !== id));
      db.setFeedback(db.feedback().filter((f) => !removed.includes(f.postId)));
    } else {
      db.setPosts(posts.map((p) => (p.categoryId === id ? { ...p, categoryId: null } : p)));
    }
  },
};
