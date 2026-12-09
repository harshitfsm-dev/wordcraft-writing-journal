import type { Category } from "@/types";
import { api } from "./apiClient";
export type CategoryInput = Pick<Category, "name" | "description" | "color">;
interface CategoryResponse { id: number; name: string; description: string | null; colour: string | null; isActive: boolean; createdAt: string }
const toCategory = (c: CategoryResponse): Category => ({ id: String(c.id), name: c.name, description: c.description ?? "", color: c.colour ?? "", createdAt: c.createdAt });
const toBody = (i: CategoryInput) => ({ name: i.name.trim(), description: i.description, colour: i.color, isActive: true });
export const categoryService = {
  async getCategories(): Promise<Category[]> {
    return (await api<CategoryResponse[]>("/api/categories")).map(toCategory);
  },
  async createCategory(input: CategoryInput): Promise<Category> {
    return toCategory(await api<CategoryResponse>("/api/categories", { method: "POST", json: toBody(input) }));
  },
  async updateCategory(id: string, input: CategoryInput): Promise<Category> {
    return toCategory(await api<CategoryResponse>(`/api/categories/${id}`, { method: "PUT", json: toBody(input) }));
  },
  /** The API keeps the category's posts and only unlinks them. */
  async deleteCategory(id: string): Promise<void> {
    await api<void>(`/api/categories/${id}`, { method: "DELETE" });
  },
};
