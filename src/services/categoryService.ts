import type { Category, CategoryType } from "@/types";
import { api } from "./apiClient";
export type CategoryInput = Pick<Category, "name" | "description" | "color" | "type">;
interface CategoryResponse {
  id: number; name: string; description: string | null; colour: string | null; isActive: boolean;
  type?: CategoryType; usageCount?: number; createdAt: string;
}
const toCategory = (c: CategoryResponse): Category => ({
  id: String(c.id), name: c.name, description: c.description ?? "", color: c.colour ?? "",
  type: c.type ?? "WRITING", usageCount: c.usageCount ?? 0, createdAt: c.createdAt,
});
/** The type is sent on update too; the API rejects a change but accepts the same value. */
const toBody = (i: CategoryInput) => ({ name: i.name.trim(), description: i.description, colour: i.color, isActive: true, type: i.type });
export const categoryService = {
  /** Writing categories unless asked otherwise: posts may only use those. */
  async getCategories(type: CategoryType = "WRITING"): Promise<Category[]> {
    return (await api<CategoryResponse[]>("/api/categories", { query: { type } })).map(toCategory);
  },
  async createCategory(input: CategoryInput): Promise<Category> {
    return toCategory(await api<CategoryResponse>("/api/categories", { method: "POST", json: toBody(input) }));
  },
  async updateCategory(id: string, input: CategoryInput): Promise<Category> {
    return toCategory(await api<CategoryResponse>(`/api/categories/${id}`, { method: "PUT", json: toBody(input) }));
  },
  /** The API keeps the category's posts and speaking sessions and only unlinks them. */
  async deleteCategory(id: string): Promise<void> {
    await api<void>(`/api/categories/${id}`, { method: "DELETE" });
  },
};
