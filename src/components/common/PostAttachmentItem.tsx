import { Download, FileText, X } from "lucide-react";
import type { PostAttachment } from "@/types";
import { formatAttachmentSize, isImageAttachment } from "@/utils/postAttachments";
import { Button } from "@/components/ui/button";

export function PostAttachmentItem({ attachment, onRemove }: { attachment: PostAttachment; onRemove?: () => void }) {
  const image = isImageAttachment(attachment);

  return (
    <article className="min-w-0 overflow-hidden rounded-xl border bg-card">
      <a href={attachment.dataUrl} download={attachment.name} aria-label={`Download ${attachment.name}`} className="block">
        {image ? (
          <div className="aspect-[4/3] bg-muted p-2">
            <img src={attachment.dataUrl} alt={attachment.name} className="h-full w-full rounded-sm object-contain" />
          </div>
        ) : (
          <div className="flex aspect-[4/3] items-center justify-center bg-muted text-muted-foreground">
            <FileText className="h-10 w-10" aria-hidden="true" />
          </div>
        )}
      </a>
      <div className="flex items-start gap-2 p-3">
        <div className="min-w-0 flex-1">
          <a href={attachment.dataUrl} download={attachment.name} title={attachment.name} className="block truncate text-sm font-semibold text-foreground hover:underline">
            {attachment.name}
          </a>
          <p className="mt-1 text-xs text-muted-foreground">{formatAttachmentSize(attachment.size)} · {image ? "Image" : "File"}</p>
        </div>
        <Button asChild size="icon" variant="ghost" aria-label={`Download ${attachment.name}`} title={`Download ${attachment.name}`}>
          <a href={attachment.dataUrl} download={attachment.name}><Download /></a>
        </Button>
        {onRemove && (
          <Button size="icon" variant="ghost" aria-label={`Remove ${attachment.name}`} title={`Remove ${attachment.name}`} onClick={onRemove}>
            <X />
          </Button>
        )}
      </div>
    </article>
  );
}