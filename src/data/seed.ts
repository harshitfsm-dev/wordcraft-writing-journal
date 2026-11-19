import type { Category, Post, SavedWord, User, WritingFeedback } from "@/types";
import { buildExamples } from "@/utils/vocabExamples";
import { generateMockFeedback } from "./mockFeedback";

export const DEMO_EMAIL = "maya@inkwell.app";
export const DEMO_PASSWORD = "writer123";

const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString();

export function buildSeed() {
  const userId = "u_demo";
  const users: User[] = [{ id: userId, name: "Maya Thompson", email: DEMO_EMAIL, password: DEMO_PASSWORD, createdAt: daysAgo(40) }];
  const categories: Category[] = [
    { id: "c_journal", userId, name: "Personal Journal", description: "Daily reflections, feelings and small moments.", color: "#D9A62E", createdAt: daysAgo(40) },
    { id: "c_tech", userId, name: "Technology", description: "Notes on tools, code and the future of software.", color: "#3B6EA8", createdAt: daysAgo(38) },
    { id: "c_daily", userId, name: "Daily Notes", description: "Quick thoughts and to-dos captured on the go.", color: "#3E9B74", createdAt: daysAgo(35) },
  ];
  const p = (id: string, title: string, categoryId: string, d: number, status: Post["status"], content: string): Post => ({
    id, userId, title, content, categoryId, status, feedbackOutdated: false, createdAt: daysAgo(d), updatedAt: daysAgo(Math.max(0, d - 1)),
  });
  const posts: Post[] = [
    p("p1", "A very good morning by the lake", "c_journal", 0, "analyzed",
      "<p>I woke up early today and walked to the lake near my house. The air was cold and the water was very calm. I was very happy because I finally had time to think about my goals.</p><p>There were a lot of birds on the shore, and I looked at them for a long time. It is interesting how small things can change your whole mood, and I want to remember this feeling for the days when work gets bad.</p><blockquote>Slow mornings are a gift.</blockquote>"),
    p("p2", "Why I started learning TypeScript", "c_tech", 2, "analyzed",
      "<h2>The problem</h2><p>My JavaScript projects got very big and I started to lose track of things. Bugs would show up in production that a compiler could have caught.</p><p>TypeScript is really good at catching these mistakes early. It helps me think about the shape of my data before I write code, and it makes refactoring feel safe.</p><ul><li>Better autocomplete</li><li>Safer refactors</li><li>Self-documenting code</li></ul>"),
    p("p3", "Grocery list and small wins", "c_daily", 3, "draft",
      "<p>Buy oats, spinach, coffee. Call mom. Finish the report draft before Friday.</p>"),
    p("p4", "The day everything went wrong", "c_journal", 5, "analyzed",
      "<p>Today was a bad day. I missed the bus, spilled coffee on my shirt, and got a very important email that I forgot to answer. I felt sad and very tired by noon.</p><p>But my friend called and we talked for an hour. She is a strong person and she always knows what to say. By evening I felt good again.</p>"),
    p("p5", "Thoughts on AI writing tools", "c_tech", 8, "draft",
      "<p>AI writing tools are interesting, but I think they should help us write better, not write for us. The big question is how we keep our own voice.</p>"),
    p("p6", "Weekend in Lisbon", "c_journal", 12, "analyzed",
      "<p>We walked through the old streets of Alfama and got lost a lot of times. The tiles on the buildings were very beautiful and every corner had something interesting to show.</p><p>I was very happy sitting by the river at sunset, eating pastel de nata and watching the boats. I want to come back next year.</p>"),
    p("p7", "Notes from the team retro", "c_daily", 16, "draft",
      "<ol><li>Ship smaller pull requests</li><li>Write better commit messages</li><li>More pairing on hard bugs</li></ol>"),
    p("p8", "What I learned from 30 days of journaling", "c_journal", 25, "analyzed",
      "<p>Thirty days ago I started to write every morning. At first it was hard and I did not know what to say. Now it is a very important part of my day.</p><p>Writing helps me think about my feelings clearly. I notice small things I used to ignore, and I feel more happy and calm overall.</p>"),
    p("p9", "Setting up my home office", "c_tech", 33, "draft",
      "<p>New desk, a good monitor arm and a mechanical keyboard. The big change is natural light from the window.</p>"),
  ];
  const feedback: WritingFeedback[] = posts
    .filter((x) => x.status === "analyzed")
    .map((x) => ({ ...generateMockFeedback(x.id, x.title, x.content), saved: true, createdAt: x.updatedAt }));
  return { users, categories, posts, feedback, vocab: buildVocabSeed() };
}

export function buildVocabSeed(): SavedWord[] {
  const userId = "u_demo";
  const w = (id: string, word: string, partOfSpeech: string, meaning: string, originalWord: string, example: string, sourcePostId: string | null, d: number): SavedWord => ({
    id, userId, word, partOfSpeech, meaning, originalWord, examples: buildExamples(word, partOfSpeech, example), sourcePostId, savedAt: daysAgo(d),
  });
  return [
    w("v1", "Serene", "Adjective", "Calm, peaceful and untroubled.", "very calm", "The water was serene in the early light.", "p1", 0),
    w("v2", "Captivating", "Adjective", "Holding attention by being extremely interesting.", "interesting", "The old tiles were captivating.", "p6", 2),
    w("v3", "Exhausted", "Adjective", "Extremely tired.", "very tired", "By noon I felt exhausted.", "p4", 4),
    w("v4", "Resilient", "Adjective", "Able to recover quickly from difficulty.", "strong", "She is a resilient person.", "p4", 5),
    w("v5", "Pivotal", "Adjective", "Of crucial importance.", "very important", "Journaling became a pivotal part of my day.", "p8", 9),
    w("v6", "Meander", "Verb", "To wander slowly without a fixed direction.", "walk around", "We meandered through the streets of Alfama.", "p6", 12),
  ];
}
