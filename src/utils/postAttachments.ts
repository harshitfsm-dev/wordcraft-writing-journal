import type { PostAttachment } from "@/types";
import { uid } from "@/utils/text";

export function isImageAttachment(attachment: Pick<PostAttachment, "type">): boolean {
  return attachment.type.startsWith("image/");
}

export function formatAttachmentSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".pdf", ".md", ".markdown"];
export const ACCEPTED_ATTACHMENTS = EXTENSIONS.join(",");
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 5;

/** Why the API would refuse this file, or null. `attached` is how many files the entry already has. */
export function attachmentProblem(file: Pick<File, "name" | "size">, attached: number): string | null {
  if (!EXTENSIONS.some((ext) => file.name.toLowerCase().endsWith(ext))) return `${file.name}: only PNG, JPEG, WebP, PDF and Markdown files can be attached.`;
  if (file.size > MAX_BYTES) return `${file.name} is larger than 10 MB.`;
  if (attached >= MAX_FILES) return `${file.name}: an entry can have at most ${MAX_FILES} files.`;
  return null;
}

export function readPostAttachment(file: File): Promise<PostAttachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error(`Could not read ${file.name}.`));
        return;
      }
      resolve({
        id: uid(),
        name: file.name,
        type: file.type || "application/octet-stream",
        size: file.size,
        dataUrl: reader.result,
        file,
      });
    };
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.onabort = () => reject(new Error(`Reading ${file.name} was cancelled.`));
    reader.readAsDataURL(file);
  });
}