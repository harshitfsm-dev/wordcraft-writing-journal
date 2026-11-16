import { z } from "zod";

export const practiceInputSchema = z.object({
  word: z.string().trim().min(1, "Choose a saved word.").max(100),
  meaning: z.string().trim().min(1).max(2000),
  partOfSpeech: z.string().trim().max(100),
  context: z.string().trim().min(1, "Enter your writing context.").max(2000, "Keep your context under 2,000 characters."),
});

export type PracticeInput = z.infer<typeof practiceInputSchema>;
export const practiceOutputSchema = z.object({ sentences: z.array(z.string().trim().min(1).max(1000)).length(3) });

export function parsePracticeOutput(text: string, word: string) {
  const output = practiceOutputSchema.parse(JSON.parse(text));
  const target = word.toLowerCase();
  const usesWord = (sentence: string) => sentence.toLowerCase().includes(target);
  if (!output.sentences.every(usesWord)) throw new Error("An example is missing the practice word.");
  return output.sentences;
}