/** Extra usage sentences for a saved word, built from its part of speech. Pure so it's testable. */
export function buildExamples(word: string, partOfSpeech: string, base: string): string[] {
  const w = word.toLowerCase();
  const pos = partOfSpeech.toLowerCase();
  let extra: string[];
  if (pos.startsWith("adj")) extra = [
    `The ending of the novel left me feeling ${w}.`,
    `It was a ${w} moment that I still remember clearly.`,
    `Her reply was surprisingly ${w}, given the circumstances.`,
  ];
  else if (pos.startsWith("verb")) extra = [
    `I try to ${w} a little every evening before bed.`,
    `They paused to ${w} before making a decision.`,
    `If you ${w} carefully, you'll notice much more.`,
  ];
  else if (pos.startsWith("noun")) extra = [
    `The ${w} made all the difference in the final draft.`,
    `She wrote about the ${w} in her journal that night.`,
    `Paying attention to ${w} is a habit worth building.`,
  ];
  else extra = [`Try using "${w}" in your next journal entry.`, `"${word}" fits naturally in a reflective sentence.`];
  return [base, ...extra].filter(Boolean);
}
