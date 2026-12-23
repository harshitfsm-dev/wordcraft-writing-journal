import { describe, expect, it } from "vitest";
import { applyCorrections, applyEdits, diffWords, findCorrections, markCorrections } from "@/utils/corrections";

const post = (content: string, title = "Title", feedbackOutdated = false) => ({ title, content, feedbackOutdated });
const fb = (content: string, title = "Title", sentenceImprovements: { original: string; improved: string; explanation: string }[] = []) =>
  ({ improvedVersion: { title, content }, sentenceImprovements });
const text = (html: string) => new DOMParser().parseFromString(html, "text/html").body.textContent;

describe("comparing words", () => {
  it.each([
    ["The water were calm.", "The water was calm."],
    ["It was cold, it rained.", "It was cold and it rained."],
    ["I went home I slept", "I went home. I slept."],
    ["He go to a school every day", "He goes to school every day"],
    ["go now", "So, go now (please)"],
    ["Well um I think so", "I think so"],
    ["one", "one two three"],
    ["", "new"],
  ])("rebuilds %j as %j", (a, b) => expect(applyEdits(a, diffWords(a, b))).toBe(b));
  it("marks only the words that change", () => {
    expect(diffWords("The water were calm.", "The water was calm.")).toEqual([{ from: 10, to: 14, text: "was" }]);
  });
  it("ignores spacing and curly quotes", () => {
    expect(diffWords("I don’t  know", "I don't know")).toEqual([]);
  });
});

describe("finding corrections", () => {
  it("groups changes by sentence, title first", () => {
    const c = findCorrections(post("<p>I has a dog. He are nice. We play.</p>", "my dog"), fb("<p>I have a dog. He is nice. We play.</p>", "My dog"));
    expect(c.map((x) => [x.block, x.original, x.improved])).toEqual([[-1, "my dog", "My dog"], [0, "I has a dog.", "I have a dog."], [0, "He are nice.", "He is nice."]]);
  });
  it("keeps joined sentences together", () => {
    const c = findCorrections(post("<p>I was tired. I slept.</p>"), fb("<p>I was tired, so I slept.</p>"));
    expect(c.map((x) => [x.original, x.improved])).toEqual([["I was tired. I slept.", "I was tired, so I slept."]]);
  });
  it("uses only suggested sentences still in the text once the entry was edited", () => {
    const old = fb("<p>I have a dog. He is nice.</p>", "Better", [
      { original: "I has a dog.", improved: "I have a dog.", explanation: "" }, { original: "Gone now.", improved: "Gone.", explanation: "" }]);
    expect(findCorrections(post("<p>I has a dog. My own new words.</p>", "T", true), old).map((x) => x.original)).toEqual(["I has a dog."]);
    expect(findCorrections(post("<p>I has a dog.</p><p>New.</p>", "Better"), old).map((x) => x.original)).toEqual(["I has a dog."]);
  });
  it("gives repeated sentences different ids", () => {
    const c = findCorrections(post("<p>He go. Yes. He go.</p>"), fb("<p>He goes. Yes. He goes.</p>"));
    expect(new Set(c.map((x) => x.id)).size).toBe(2);
  });
});

describe("applying corrections", () => {
  const html = '<h2>my day</h2><p>I <strong>walk to</strong> the lake and it were <a href="https://x.y">very cold</a>.<br>Then I goes home.</p><ul><li><p>one apples</p></li><li>two</li></ul><img src="a.png">';
  const better = '<h2>My day</h2><p>I <strong>walked to</strong> the lake and it was <a href="https://x.y">freezing</a>.<br>Then I went home.</p><ul><li><p>one apple</p></li><li>two</li></ul><img src="a.png">';
  it("reaches the improved version and keeps formatting, links, lists and images", () => {
    const all = findCorrections(post(html), fb(better));
    expect(applyCorrections(post(html), all).content).toBe(better);
  });
  it("applies only the chosen ones, and the rest are still found afterwards", () => {
    const all = findCorrections(post(html), fb(better));
    const next = applyCorrections(post(html), all.filter((c) => c.original.startsWith("Then")));
    expect(text(next.content)).toContain("it were very cold.Then I went home.");
    const left = findCorrections(post(next.content), fb(better));
    expect(left.map((c) => c.id)).toEqual(all.filter((c) => !c.original.startsWith("Then")).map((c) => c.id));
  });
  it("leaves the text alone when only the title is chosen", () => {
    const p = post("<p>I has</p>", "my dog");
    expect(applyCorrections(p, findCorrections(p, fb("<p>I have</p>", "My dog")).slice(0, 1))).toEqual({ title: "My dog", content: "<p>I has</p>" });
  });
  it("handles an entry without any tags", () => {
    const p = post("I has a dog.");
    expect(applyCorrections(p, findCorrections(p, fb("I have a dog."))).content).toBe("I have a dog.");
  });
  it("does not turn text into markup", () => {
    const p = post("<p>use b tag</p>");
    const out = applyCorrections(p, findCorrections(p, fb("<p>use &lt;b&gt; tag</p>"))).content;
    expect(out).toBe("<p>use &lt;b&gt; tag</p>");
  });
});

describe("marking corrections", () => {
  it("marks words to change, missing words and used corrections, without changing the text", () => {
    const p = post("<p>I has dog. He <b>are nice</b>.</p>");
    const c = findCorrections(p, fb("<p>I has a dog. He <b>is nice</b>.</p>"));
    const open = markCorrections(p, c, new Set()).content;
    expect(text(open)).toBe("I has dog. He are nice.");
    expect(open).toContain('class="fix-gap"');
    expect(open).toMatch(/<b><span class="fix-old">are<\/span> nice<\/b>/);
    expect(open.match(/role="button"/g)).toHaveLength(2);
    expect(text(markCorrections(p, c, new Set(c.map((x) => x.id))).content)).toBe("I has a dog. He is nice.");
    expect(markCorrections(p, c, new Set(c.map((x) => x.id)), false).content).not.toContain("data-fix");
  });
});
