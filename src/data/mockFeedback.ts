import type { SentenceImprovement, VocabularySuggestion, WritingFeedback } from "@/types";
import { stripHtml } from "@/utils/text";

/**
 * Mock "AI" writing coach. Deterministic word/phrase upgrades applied to the
 * user's own text. Replace writingFeedbackService.generateFeedback with a real
 * API call later — components only depend on the WritingFeedback shape.
 */
interface Upgrade {
  from: RegExp;
  to: string;
  vocab?: Omit<VocabularySuggestion, "originalWord" | "exampleSentence"> & { example: string };
  why: string;
}

const UPGRADES: Upgrade[] = [
  { from: /\bvery happy\b/gi, to: "elated", vocab: { word: "Elated", partOfSpeech: "Adjective", meaning: "Extremely happy and excited.", example: "She was elated when the letter finally arrived." }, why: "\"Elated\" carries the intensity of \"very happy\" in a single, vivid word." },
  { from: /\bvery tired\b/gi, to: "exhausted", vocab: { word: "Exhausted", partOfSpeech: "Adjective", meaning: "Drained of physical or mental energy.", example: "After the long climb, we were utterly exhausted." }, why: "A single precise adjective replaces a weak intensifier." },
  { from: /\bvery important\b/gi, to: "essential", vocab: { word: "Essential", partOfSpeech: "Adjective", meaning: "Absolutely necessary; indispensable.", example: "Clear communication is essential for any team." }, why: "\"Essential\" sounds more decisive than \"very important\"." },
  { from: /\bvery big\b/gi, to: "enormous", vocab: { word: "Enormous", partOfSpeech: "Adjective", meaning: "Very large in size, quantity, or extent.", example: "The project had an enormous impact on the community." }, why: "Stronger adjectives remove the need for \"very\"." },
  { from: /\ba very good\b/gi, to: "an excellent", why: "\"An excellent\" is crisper than stacking \"very\" onto a generic word." },
  { from: /\bvery good\b/gi, to: "excellent", vocab: { word: "Excellent", partOfSpeech: "Adjective", meaning: "Extremely good; outstanding.", example: "The team delivered excellent results this quarter." }, why: "\"Excellent\" is crisper than stacking \"very\" onto a generic word." },
  { from: /\bstrong\b/gi, to: "resilient", vocab: { word: "Resilient", partOfSpeech: "Adjective", meaning: "Able to recover quickly from difficulties.", example: "She remained resilient during challenging times." }, why: "\"Resilient\" captures the idea of strength that endures through hardship." },
  { from: /\bhappy\b/gi, to: "content", vocab: { word: "Content", partOfSpeech: "Adjective", meaning: "In a state of peaceful happiness.", example: "He felt content watching the sunset from the porch." }, why: "\"Content\" adds a calmer, more specific shade of happiness." },
  { from: /\bsad\b/gi, to: "melancholy", vocab: { word: "Melancholy", partOfSpeech: "Adjective", meaning: "A reflective, lingering sadness.", example: "A melancholy mood settled over the quiet town." }, why: "\"Melancholy\" adds depth and atmosphere to a plain emotion." },
  { from: /\bgood\b/gi, to: "rewarding", vocab: { word: "Rewarding", partOfSpeech: "Adjective", meaning: "Providing satisfaction or benefit.", example: "Mentoring new writers has been deeply rewarding." }, why: "\"Good\" is vague; \"rewarding\" says why it was good." },
  { from: /\bbad\b/gi, to: "discouraging", vocab: { word: "Discouraging", partOfSpeech: "Adjective", meaning: "Causing someone to lose confidence or enthusiasm.", example: "The early results were discouraging, but we kept going." }, why: "A specific adjective tells the reader how it felt, not just that it was bad." },
  { from: /\bbig\b/gi, to: "significant", vocab: { word: "Significant", partOfSpeech: "Adjective", meaning: "Sufficiently great or important to be worthy of attention.", example: "Moving abroad was a significant step in her career." }, why: "\"Significant\" conveys importance, not only size." },
  { from: /\binteresting\b/gi, to: "fascinating", vocab: { word: "Fascinating", partOfSpeech: "Adjective", meaning: "Extremely interesting; captivating.", example: "The history of the old library was fascinating." }, why: "\"Fascinating\" signals genuine curiosity and energy." },
  { from: /\bthings\b/gi, to: "details", vocab: { word: "Details", partOfSpeech: "Noun", meaning: "Individual features or facts.", example: "She noticed the small details others overlooked." }, why: "Replacing \"things\" with a concrete noun makes the sentence sharper." },
  { from: /\ba lot of\b/gi, to: "plenty of", why: "\"Plenty of\" reads more naturally in polished prose than \"a lot of\"." },
  { from: /\bgot\b/gi, to: "received", why: "\"Received\" is more precise and slightly more formal than \"got\"." },
  { from: /\bstarted to\b/gi, to: "began to", why: "\"Began\" has a smoother, more literary rhythm." },
  { from: /\bwalked\b/gi, to: "wandered", vocab: { word: "Wander", partOfSpeech: "Verb", meaning: "To walk slowly without a fixed destination.", example: "We wandered through the narrow streets of the old city." }, why: "\"Wandered\" paints a picture of how you walked." },
  { from: /\blooked at\b/gi, to: "observed", vocab: { word: "Observe", partOfSpeech: "Verb", meaning: "To notice or watch carefully.", example: "He observed the birds gathering at dawn." }, why: "\"Observed\" implies attention and intention." },
  { from: /\bhelp\b/gi, to: "support", why: "\"Support\" suggests ongoing, thoughtful assistance." },
  { from: /\bshow\b/gi, to: "demonstrate", vocab: { word: "Demonstrate", partOfSpeech: "Verb", meaning: "To clearly show the existence or truth of something.", example: "The data demonstrates a steady improvement." }, why: "\"Demonstrate\" adds authority to your claim." },
  { from: /\bthink about\b/gi, to: "reflect on", vocab: { word: "Reflect", partOfSpeech: "Verb", meaning: "To think deeply or carefully about something.", example: "I took a moment to reflect on the year behind me." }, why: "\"Reflect on\" suggests deeper, more deliberate thought." },
  { from: /\breally\b/gi, to: "truly", why: "\"Truly\" sounds more sincere and less conversational than \"really\"." },
  { from: /\bvery\s+/gi, to: "", why: "Removing the filler word \"very\" lets the core word stand on its own." },
];

const GENERIC_VOCAB: VocabularySuggestion[] = [
  { word: "Meticulous", partOfSpeech: "Adjective", meaning: "Showing great attention to detail.", originalWord: "careful", exampleSentence: "Her meticulous notes made the project easy to follow." },
  { word: "Serene", partOfSpeech: "Adjective", meaning: "Calm, peaceful, and untroubled.", originalWord: "calm", exampleSentence: "The lake was serene in the early morning light." },
  { word: "Endeavor", partOfSpeech: "Noun", meaning: "A serious attempt to achieve something.", originalWord: "try", exampleSentence: "Learning a new language is a rewarding endeavor." },
  { word: "Profound", partOfSpeech: "Adjective", meaning: "Very great or intense; showing deep insight.", originalWord: "deep", exampleSentence: "The conversation left a profound impression on me." },
  { word: "Pivotal", partOfSpeech: "Adjective", meaning: "Of crucial importance in relation to development or success.", originalWord: "important", exampleSentence: "That meeting was a pivotal moment for the team." },
  { word: "Contemplate", partOfSpeech: "Verb", meaning: "To look thoughtfully at or consider for a long time.", originalWord: "think about", exampleSentence: "She paused to contemplate the road ahead." },
  { word: "Vivid", partOfSpeech: "Adjective", meaning: "Producing powerful feelings or strong, clear images.", originalWord: "clear", exampleSentence: "He has vivid memories of his first day at school." },
  { word: "Tenacious", partOfSpeech: "Adjective", meaning: "Persistent; not giving up easily.", originalWord: "determined", exampleSentence: "Her tenacious spirit carried her through the marathon." },
];

const GENERIC_SENTENCES: SentenceImprovement[] = [
  { original: "I was very happy because I completed my work.", improved: "I felt accomplished after completing my work.", explanation: "\"Accomplished\" expresses a stronger and more precise feeling than \"very happy.\"" },
  { original: "There are many things that make writing hard.", improved: "Several challenges make writing difficult.", explanation: "Starting with the subject instead of \"There are\" makes the sentence direct and concise." },
  { original: "It was a day that was really long and tiring.", improved: "It was a long, exhausting day.", explanation: "Collapsing the relative clause removes wordiness and tightens the rhythm." },
  { original: "The decision was made by me to start over.", improved: "I decided to start over.", explanation: "Active voice is clearer and puts you at the center of the action." },
  { original: "I think that maybe I should try harder.", improved: "I should push myself further.", explanation: "Removing hedges like \"I think\" and \"maybe\" makes your intent confident." },
  { original: "She said that she was going to come later.", improved: "She promised to join us later.", explanation: "A specific verb like \"promised\" conveys both the speech and its meaning." },
];

function applyUpgrades(text: string): { out: string; used: Upgrade[] } {
  let out = text;
  const used: Upgrade[] = [];
  for (const u of UPGRADES) {
    const re = new RegExp(u.from.source, u.from.flags);
    if (re.test(out)) {
      used.push(u);
      out = out.replace(new RegExp(u.from.source, u.from.flags), (m) => matchCase(m, u.to));
    }
  }
  return { out, used };
}

function matchCase(src: string, to: string) {
  if (!to) return to;
  const c = src[0] ?? "";
  return c && c === c.toUpperCase() && c !== c.toLowerCase() ? to.charAt(0).toUpperCase() + to.slice(1) : to;
}

function highlightHtml(html: string): string {
  // Only replace inside text nodes, wrap upgrades in <mark>.
  return html.replace(/>([^<]+)</g, (_full, text: string) => {
    let t = text;
    for (const u of UPGRADES) {
      if (!u.to) continue;
      t = t.replace(new RegExp(u.from.source, u.from.flags), (m) => `\u0000${matchCase(m, u.to)}\u0001`);
    }
    t = t.replace(/\bvery\s+/gi, "");
    return ">" + t.replace(/\u0000/g, "<mark>").replace(/\u0001/g, "</mark>") + "<";
  });
}

function improveTitle(title: string): string {
  const { out } = applyUpgrades(title);
  return out === title ? title : out;
}

export function generateMockFeedback(postId: string, title: string, html: string): WritingFeedback {
  const plain = stripHtml(html);
  const sentences = plain.match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim()).filter((s) => s.split(" ").length >= 4) ?? [];

  // Sentence improvements from user's own sentences
  const improvements: SentenceImprovement[] = [];
  const vocab: VocabularySuggestion[] = [];
  const seenWords = new Set<string>();

  for (const s of sentences) {
    const { out, used } = applyUpgrades(s);
    if (out !== s && improvements.length < 7) {
      improvements.push({ original: s, improved: out.replace(/\s{2,}/g, " "), explanation: used.map((u) => u.why).slice(0, 2).join(" ") });
    }
    for (const u of used) {
      if (u.vocab && !seenWords.has(u.vocab.word) && vocab.length < 8) {
        seenWords.add(u.vocab.word);
        const orig = s.match(new RegExp(u.from.source, "i"))?.[0] ?? "";
        vocab.push({ word: u.vocab.word, partOfSpeech: u.vocab.partOfSpeech, meaning: u.vocab.meaning, originalWord: orig, exampleSentence: u.vocab.example });
      }
    }
  }
  // Structural suggestions: long sentences
  for (const s of sentences) {
    if (improvements.length >= 6) break;
    if (s.split(" ").length > 22 && s.includes(",") && !improvements.some((i) => i.original === s)) {
      const idx = s.indexOf(",");
      const improved = s.slice(0, idx) + ". " + s.slice(idx + 1).trim().replace(/^and\s+/i, "").replace(/^./, (c) => c.toUpperCase());
      improvements.push({ original: s, improved, explanation: "Splitting a long sentence gives each idea room to breathe and improves readability." });
    }
  }
  for (const g of GENERIC_SENTENCES) {
    if (improvements.length >= 5) break;
    improvements.push(g);
  }
  for (const g of GENERIC_VOCAB) {
    if (vocab.length >= 6) break;
    if (!seenWords.has(g.word)) vocab.push(g);
  }

  return {
    postId,
    improvedVersion: { title: improveTitle(title), content: highlightHtml(html) },
    vocabulary: vocab,
    sentenceImprovements: improvements,
    saved: false,
    createdAt: new Date().toISOString(),
  };
}
