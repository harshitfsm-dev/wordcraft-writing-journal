import { afterEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { copy, pronounce } from "@/utils/browserActions";
import { downloadEntryMarkdown } from "@/utils/exportActions";
import { exportService } from "@/services/exportService";
import { deliverFile } from "@/utils/download";
import type { Post } from "@/types";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock("@/utils/download", () => ({ deliverFile: vi.fn() }));
const post: Post = { id: "p1", title: "Notes", content: "<p>Example</p>", categoryId: null, isPublished: false,
  status: "draft", feedbackOutdated: false, createdAt: "2026-11-01", updatedAt: "2026-11-01" };

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("shared browser actions", () => {
  it("copies exactly the requested text", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    copy("Elated");
    await Promise.resolve();
    expect(writeText).toHaveBeenCalledWith("Elated");
    expect(toast.success).toHaveBeenCalledOnce();
  });

  it("does not report success when clipboard access fails", async () => {
    vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
    copy("Elated");
    await Promise.resolve();
    expect(toast.error).toHaveBeenCalledOnce();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("pronounces the supplied word", () => {
    const speak = vi.fn();
    vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(public text: string) {} });
    vi.stubGlobal("speechSynthesis", { speak });
    pronounce("Elated");
    expect(speak).toHaveBeenCalledWith(expect.objectContaining({ text: "Elated" }));
  });

  it("delivers the service output unchanged", async () => {
    const blob = new Blob(["# Notes"], { type: "text/markdown" });
    const build = vi.spyOn(exportService, "exportPost").mockResolvedValue({ blob, filename: "notes.md", count: 1 });
    await downloadEntryMarkdown(post, null);
    expect(build).toHaveBeenCalledWith(post, { category: null });
    expect(deliverFile).toHaveBeenCalledWith(blob, "notes.md");
    expect(toast.success).toHaveBeenCalledOnce();
  });

  it("does not deliver a file or report success when packaging fails", async () => {
    vi.spyOn(exportService, "exportPost").mockRejectedValue(new Error("failed"));
    await downloadEntryMarkdown(post, null);
    expect(deliverFile).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledOnce();
    expect(toast.success).not.toHaveBeenCalled();
  });
});