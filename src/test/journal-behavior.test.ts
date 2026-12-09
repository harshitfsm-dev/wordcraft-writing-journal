import { describe, expect, it } from "vitest";
import { postQuery } from "@/services/postService";
describe("post filters sent to the API", () => {
  it("maps each sort option to the API's sort and order", () => {
    expect(postQuery({})).toMatchObject({ sort: "createdAt", order: "desc" });
    expect(postQuery({ sort: "oldest" })).toMatchObject({ sort: "createdAt", order: "asc" });
    expect(postQuery({ sort: "updated" })).toMatchObject({ sort: "updatedAt", order: "desc" });
    expect(postQuery({ sort: "words" })).toMatchObject({ sort: "wordCount", order: "desc" });
  });
  it("trims the search and drops empty filters", () => {
    expect(postQuery({ search: "  needle ", from: "", to: "" })).toMatchObject({ q: "needle", createdFrom: undefined, createdTo: undefined });
    expect(postQuery({ search: "   " }).q).toBeUndefined();
  });
  it("sends a category id, but not for 'all' or 'none'", () => {
    expect(postQuery({ categoryId: "7" }).categoryId).toEqual(["7"]);
    expect(postQuery({ categoryId: "all" }).categoryId).toBeUndefined();
    expect(postQuery({ categoryId: "none" }).categoryId).toBeUndefined();
  });
  it("sends the inclusive date range", () => {
    expect(postQuery({ from: "2026-11-01", to: "2026-11-02" })).toMatchObject({ createdFrom: "2026-11-01", createdTo: "2026-11-02" });
  });
});
