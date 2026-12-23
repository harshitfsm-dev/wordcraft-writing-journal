import { toast } from "sonner";

export function copy(text: string, msg = "Copied to clipboard") {
  navigator.clipboard.writeText(text).then(() => toast.success(msg), () => toast.error("Couldn't copy"));
}

export function pronounce(word: string) {
  if ("speechSynthesis" in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(word));
  else toast.info("Pronunciation isn't supported in this browser.");
}

/** Silences `pronounce`, e.g. before recording, so the microphone doesn't pick it up. */
export function stopPronouncing() {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}
