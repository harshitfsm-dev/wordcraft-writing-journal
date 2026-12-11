import { describe, expect, it } from "vitest";
import { attachmentProblem } from "@/utils/postAttachments";
import { dayKey } from "@/utils/stats";

describe("attachment checks", () => {
  it("accepts the types the API stores", () => {
    for (const name of ["a.PNG", "b.jpg", "c.webp", "d.pdf", "e.md"]) expect(attachmentProblem({ name, size: 10 }, 0)).toBeNull();
  });
  it("rejects other types, large files and a sixth file", () => {
    expect(attachmentProblem({ name: "notes.txt", size: 10 }, 0)).toMatch(/only PNG/);
    expect(attachmentProblem({ name: "a.png", size: 11 * 1024 * 1024 }, 0)).toMatch(/10 MB/);
    expect(attachmentProblem({ name: "a.png", size: 10 }, 5)).toMatch(/at most 5/);
  });
});

describe("date filter days", () => {
  it("uses the local date, not the UTC one", () => {
    expect(dayKey(new Date(2026, 11, 12, 0, 30))).toBe("2026-12-12");
    expect(dayKey(new Date(2026, 11, 12, 23, 30))).toBe("2026-12-12");
  });
});
