import { useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Eye, Loader2, Paperclip, Plus, Save, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { Post, PostAttachment } from "@/types";
import { useCategories, usePostMutations } from "@/hooks/useData";
import { RichTextEditor } from "./RichTextEditor";
import { CategoryFormDialog } from "@/components/categories/CategoryFormDialog";
import { PostAttachmentItem } from "@/components/common/PostAttachmentItem";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { CategoryBadge } from "@/components/common";
import { ACCEPTED_ATTACHMENTS, attachmentProblem, readPostAttachment } from "@/utils/postAttachments";
import { countWords, readingTime, stripHtml } from "@/utils/text";

const NEW_CAT = "__new__";

export function PostEditor({ post, initial }: { post?: Post | undefined; initial?: { title: string; content: string; categoryId: string | null } | undefined }) {
  const navigate = useNavigate();
  const cats = useCategories();
  const m = usePostMutations();
  const [title, setTitle] = useState(post?.title ?? initial?.title ?? "");
  const [content, setContent] = useState(post?.content ?? initial?.content ?? "");
  const [categoryId, setCategoryId] = useState<string>(post?.categoryId ?? initial?.categoryId ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [catOpen, setCatOpen] = useState(false);
  const [preview, setPreview] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [attachments, setAttachments] = useState<PostAttachment[]>(post?.attachments ?? []);
  const [readingAttachments, setReadingAttachments] = useState(false);
  const attachmentInput = useRef<HTMLInputElement>(null);

  const words = countWords(content);
  const chars = stripHtml(content).length;
  const busy = m.create.isPending || m.update.isPending || analyzing || readingAttachments;

  function validate(full: boolean) {
    const e: Record<string, string> = {};
    if (!title.trim()) e["title"] = "Please give your entry a title.";
    if (full && !categoryId) e["category"] = "Please choose a category.";
    if (full && words < 5) e["content"] = "Write at least a few sentences before submitting.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function persist(): Promise<{ post: Post; attachmentError?: string }> {
    const input = { title: title.trim(), content, categoryId: categoryId || null, attachments };
    return post ? { post: await m.update.mutateAsync({ id: post.id, patch: input }) } : m.create.mutateAsync(input);
  }

  const reportAttachmentError = (message: string) => toast.error(`Entry saved, but not all files were attached. ${message}`);

  async function addAttachments(files: FileList | null) {
    const selected: File[] = [];
    for (const file of Array.from(files ?? [])) {
      const problem = attachmentProblem(file, attachments.length + selected.length);
      if (problem) toast.error(problem);
      else selected.push(file);
    }
    if (!selected.length) return;
    setReadingAttachments(true);
    try {
      const added = await Promise.all(selected.map(readPostAttachment));
      setAttachments((current) => [...current, ...added]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not read the selected files.");
    } finally {
      setReadingAttachments(false);
    }
  }

  function saveErrorMessage(error: unknown) {
    if (error instanceof Error && (error.name.toLowerCase().includes("quota") || error.message.toLowerCase().includes("quota"))) {
      return "Browser storage is full. Remove one or more files and try again.";
    }
    return error instanceof Error ? error.message : "Could not save this entry.";
  }

  async function saveDraft() {
    if (!validate(false)) return;
    try {
      const { post: saved, attachmentError } = await persist();
      if (attachmentError) reportAttachmentError(attachmentError);
      else toast.success("Draft saved");
      if (!post) navigate({ to: "/edit/$id", params: { id: saved.id }, replace: true });
    } catch (e) { toast.error(saveErrorMessage(e)); }
  }

  async function submit() {
    if (!validate(true)) { toast.error("Please fix the highlighted fields."); return; }
    setAnalyzing(true);
    try {
      const input = { title: title.trim(), content, categoryId: categoryId || null, attachments, isPublished: true };
      let id: string;
      if (post) {
        id = (await m.update.mutateAsync({ id: post.id, patch: input })).id;
        await m.analyze.mutateAsync(id);
      } else {
        // A new post is analyzed by the API as part of saving it.
        const { post: saved, analysisStatus, attachmentError } = await m.submit.mutateAsync(input);
        id = saved.id;
        if (attachmentError) reportAttachmentError(attachmentError);
        if (analysisStatus !== "COMPLETED") {
          toast.error(analysisStatus === "SKIPPED_TOO_LONG" ? "Saved, but this entry is too long to analyze. Shorten it and submit again." : "Saved, but the analysis failed. Submit again to retry.");
          navigate({ to: "/edit/$id", params: { id }, replace: true });
          return;
        }
      }
      toast.success("Your writing analysis is ready!");
      navigate({ to: "/feedback/$id", params: { id } });
    } catch (e) {
      toast.error(saveErrorMessage(e));
      setAnalyzing(false);
    }
  }

  const category = cats.data?.find((c) => c.id === categoryId);

  return (
    <div className="mx-auto max-w-4xl">
      {post?.status === "analyzed" && post.feedbackOutdated && (
        <div className="mb-6 rounded-xl bg-gold-soft p-4 text-sm font-medium text-gold-foreground">
          You've edited this entry since it was analyzed. Submit it again to get fresh feedback.
        </div>
      )}
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Give your thoughts a title..."
        className="w-full border-b-2 border-transparent bg-transparent pb-2 text-2xl font-bold tracking-tight outline-none placeholder:text-subtle focus:border-navy sm:text-4xl"
      />
      {errors["title"] && <p className="mt-1 text-sm text-destructive">{errors["title"]}</p>}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-64">
          <Select value={categoryId} onValueChange={(v) => (v === NEW_CAT ? setCatOpen(true) : setCategoryId(v))}>
            <SelectTrigger><SelectValue placeholder="Choose a category" /></SelectTrigger>
            <SelectContent>
              {cats.data?.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />{c.name}
                </SelectItem>
              ))}
              {!!cats.data?.length && <SelectSeparator />}
              <SelectItem value={NEW_CAT}><span className="flex items-center gap-1.5 font-medium text-navy"><Plus className="h-3.5 w-3.5" /> New category</span></SelectItem>
            </SelectContent>
          </Select>
          {errors["category"] && <p className="mt-1 text-sm text-destructive">{errors["category"]}</p>}
        </div>
        <div className="flex gap-4 text-sm text-muted-foreground">
          <span><b className="text-foreground">{words}</b> words</span>
          <span><b className="text-foreground">{chars}</b> characters</span>
          <span>{readingTime(words)}</span>
        </div>
      </div>

      <div className="mt-6">
        <RichTextEditor value={content} onChange={setContent} />
        {errors["content"] && <p className="mt-2 text-sm text-destructive">{errors["content"]}</p>}
      </div>

      <section className="mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">Attachments</h2>
          <input
            ref={attachmentInput}
            type="file"
            multiple
          accept={ACCEPTED_ATTACHMENTS}
            className="sr-only"
            aria-label="Choose images or files"
            onChange={(event) => { void addAttachments(event.currentTarget.files); event.currentTarget.value = ""; }}
          />
          <Button type="button" variant="outline" onClick={() => attachmentInput.current?.click()} disabled={busy}>
            {readingAttachments ? <Loader2 className="animate-spin" /> : <Paperclip />} Add images or files
          </Button>
        </div>
        {attachments.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {attachments.map((attachment) => (
              <PostAttachmentItem
                key={attachment.id}
                attachment={attachment}
                onRemove={() => setAttachments((current) => current.filter((item) => item.id !== attachment.id))}
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No attachments</p>
        )}
      </section>

      <div className="sticky bottom-3 z-10 mt-6 grid grid-cols-2 gap-2 rounded-2xl border bg-card p-2 shadow-lift sm:flex sm:justify-end">
        <Button variant="ghost" onClick={() => setPreview(true)} disabled={busy}><Eye /> Preview</Button>
        <Button variant="outline" onClick={saveDraft} disabled={busy}>{m.create.isPending || m.update.isPending ? <Loader2 className="animate-spin" /> : <Save />} Save as Draft</Button>
        <Button variant="gold" className="col-span-2" onClick={submit} disabled={busy}><Sparkles /> Submit for Review</Button>
      </div>

      <CategoryFormDialog open={catOpen} onOpenChange={setCatOpen} onSaved={(c) => setCategoryId(c.id)} />

      <Dialog open={preview} onOpenChange={setPreview}>
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogTitle className="sr-only">Preview</DialogTitle>
          <div className="px-2 py-4 sm:px-6">
            <CategoryBadge category={category} />
            <h1 className="mt-4 text-4xl font-extrabold leading-[1.1] tracking-tight">{title || "Untitled entry"}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{readingTime(words)} · {words} words</p>
            <div className="prose-ink mt-8" dangerouslySetInnerHTML={{ __html: content || "<p><em>Nothing written yet.</em></p>" }} />
          </div>
        </DialogContent>
      </Dialog>

      {analyzing && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-navy">
          <div className="relative">
            <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-gold text-gold-foreground"><Sparkles className="h-7 w-7" /></span>
          </div>
          <p className="mt-6 text-2xl font-bold text-navy-foreground">Analyzing your writing...</p>
          <p className="mt-2 text-sm text-sidebar-foreground">Finding better words, smoother sentences and fresh ideas.</p>
        </div>
      )}
    </div>
  );
}
