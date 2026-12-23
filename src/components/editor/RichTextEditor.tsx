import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import {
  Bold, Code, Heading1, Heading2, Heading3, Italic, Link2, List, ListOrdered,
 Quote, Redo2, RemoveFormatting, Underline, Undo2,
} from "lucide-react";
import { useEffect, useReducer, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function RichTextEditor({ value, onChange }: { value: string; onChange: (html: string) => void }) {
  const [, force] = useReducer((x: number) => x + 1, 0);
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      Placeholder.configure({ placeholder: "Start writing your thoughts here..." }),
    ],
    content: value,
    editorProps: { attributes: { class: "prose-ink" } },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
    onSelectionUpdate: force,
    onTransaction: force,
  });

  useEffect(() => {
    if (editor && value !== editor.getHTML() && !(value === "" && editor.isEmpty)) editor.commands.setContent(value, { emitUpdate: false });
  }, [value, editor]);

  return (
    <div className="surface overflow-hidden transition-[border-color,box-shadow] has-[.ProseMirror:focus]:picked">
      {editor && <Toolbar editor={editor} />}
      <div className="prose-ink px-5 py-6 sm:px-12 sm:py-8">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

function Btn({ on, active, label, children, disabled }: { on: () => void; active?: boolean; label: string; children: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={active} disabled={disabled} onClick={on}
      className={cn("rounded-sm p-2 text-muted-foreground transition-colors hover:bg-navy-soft hover:text-foreground disabled:opacity-40", active && "bg-navy text-navy-foreground hover:bg-navy hover:text-navy-foreground")}>
      {children}
    </button>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const c = () => editor.chain().focus();
  const sep = <span className="mx-1 h-5 w-px bg-border" />;
  const i = "h-4 w-4";
  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b px-3 py-2">
      <Btn label="Undo" on={() => c().undo().run()} disabled={!editor.can().undo()}><Undo2 className={i} /></Btn>
      <Btn label="Redo" on={() => c().redo().run()} disabled={!editor.can().redo()}><Redo2 className={i} /></Btn>
      {sep}
      <Btn label="Heading 1" active={editor.isActive("heading", { level: 1 })} on={() => c().toggleHeading({ level: 1 }).run()}><Heading1 className={i} /></Btn>
      <Btn label="Heading 2" active={editor.isActive("heading", { level: 2 })} on={() => c().toggleHeading({ level: 2 }).run()}><Heading2 className={i} /></Btn>
      <Btn label="Heading 3" active={editor.isActive("heading", { level: 3 })} on={() => c().toggleHeading({ level: 3 }).run()}><Heading3 className={i} /></Btn>
      {sep}
      <Btn label="Bold" active={editor.isActive("bold")} on={() => c().toggleBold().run()}><Bold className={i} /></Btn>
      <Btn label="Italic" active={editor.isActive("italic")} on={() => c().toggleItalic().run()}><Italic className={i} /></Btn>
      <Btn label="Underline" active={editor.isActive("underline")} on={() => c().toggleUnderline().run()}><Underline className={i} /></Btn>
      <Btn label="Inline code" active={editor.isActive("code")} on={() => c().toggleCode().run()}><Code className={i} /></Btn>
      <Btn label="Link" active={editor.isActive("link")} on={() => {
        if (editor.isActive("link")) { c().unsetLink().run(); return; }
        const url = window.prompt("Link URL", "https://");
        if (url) c().extendMarkRange("link").setLink({ href: url }).run();
      }}><Link2 className={i} /></Btn>
      {sep}
      <Btn label="Bullet list" active={editor.isActive("bulletList")} on={() => c().toggleBulletList().run()}><List className={i} /></Btn>
      <Btn label="Numbered list" active={editor.isActive("orderedList")} on={() => c().toggleOrderedList().run()}><ListOrdered className={i} /></Btn>
      <Btn label="Quote" active={editor.isActive("blockquote")} on={() => c().toggleBlockquote().run()}><Quote className={i} /></Btn>
      {sep}
      <Btn label="Clear formatting" on={() => c().unsetAllMarks().clearNodes().run()}><RemoveFormatting className={i} /></Btn>
    </div>
  );
}
