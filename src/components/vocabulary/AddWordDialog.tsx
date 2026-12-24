import { useState, type FormEvent } from "react";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import type { SavedWord } from "@/types";
import { useVocabMutations } from "@/hooks/useData";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** The same rule the API applies, so mistakes show before the request. */
const WORD = /^ *[\p{L}\p{N}][\p{L}\p{N} '’.-]*$/u;
const NOTE_MAX = 1000;

export function AddWordDialog({ open, onOpenChange, onAdded }: { open: boolean; onOpenChange: (o: boolean) => void; onAdded: (w: SavedWord) => void }) {
  const { add } = useVocabMutations();
  const [word, setWord] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  function close(o: boolean) {
    if (add.isPending) return; // The word is being written; closing would hide the result.
    onOpenChange(o);
    if (!o) { setWord(""); setNote(""); setError(""); }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const w = word.trim();
    if (!w) return setError("Type the word or phrase you want to keep.");
    if (!WORD.test(w)) return setError("Use only letters, numbers, spaces, apostrophes, hyphens and periods.");
    try {
      const saved = await add.mutateAsync({ word: w, note });
      toast.success(`"${saved.word}" added to your vocabulary`);
      onAdded(saved);
      setWord(""); setNote("");
      onOpenChange(false);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a word</DialogTitle>
          <DialogDescription>Found a word you like? Save it here and we'll write its meaning and a few example sentences.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="new-word">Word or phrase</Label>
            <Input id="new-word" autoFocus autoComplete="off" autoCapitalize="none" spellCheck maxLength={100} value={word}
              onChange={(e) => setWord(e.target.value)} placeholder="e.g. meticulous" className="h-11 text-base" disabled={add.isPending} />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between">
              <Label htmlFor="new-note">Note <span className="font-normal text-muted-foreground">(optional)</span></Label>
              {note.length > NOTE_MAX - 100 && <span className="text-xs tabular-nums text-muted-foreground">{note.length}/{NOTE_MAX}</span>}
            </div>
            <Textarea id="new-note" rows={3} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)}
              placeholder="Where you found it, or a sentence of your own" disabled={add.isPending} />
          </div>
          {error && <p role="alert" className="rounded-lg bg-destructive/8 px-3.5 py-2.5 text-sm font-medium text-destructive">{error}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => close(false)} disabled={add.isPending}>Cancel</Button>
            <Button type="submit" variant="gold" disabled={add.isPending}>
              {add.isPending ? <><Loader2 className="animate-spin" /> Writing examples…</> : <><Plus /> Add word</>}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
