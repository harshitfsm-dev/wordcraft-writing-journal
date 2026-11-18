import { toast } from "sonner";
import type { Category, Post } from "@/types";
import { exportService } from "@/services/exportService";
import { deliverFile } from "@/utils/download";

/** Shared UI action; packaging and browser delivery retain their own boundaries. */
export async function downloadEntryMarkdown(post: Post, category: Category | null) {
  try {
    const { blob, filename } = await exportService.exportPost(post, { category });
    await deliverFile(blob, filename);
    toast.success("Markdown file downloaded");
  } catch {
    toast.error("Export failed. Please try again.");
  }
}