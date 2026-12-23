import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useChat } from "@/hooks/useData";
import { chatService } from "@/services/chatService";
import type { Answer } from "@/types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let qc: QueryClient;
let chat: ReturnType<typeof useChat>;
let unmount: () => void;
function Probe() { chat = useChat(); return null; }
function mount() {
  const root = createRoot(document.createElement("div"));
  act(() => root.render(<QueryClientProvider client={qc}><Probe /></QueryClientProvider>));
  unmount = () => act(() => root.unmount());
}
/** React Query tells components about changes on a zero-delay timer, so let that run too. */
const settle = (fn: () => void = () => {}) => act(async () => { fn(); await new Promise((r) => setTimeout(r, 5)); });
const reply: Answer = { text: "Yes.", sources: [] };

beforeEach(() => { qc = new QueryClient(); mount(); });
afterEach(() => { unmount(); vi.restoreAllMocks(); });

describe("the Ask page's conversation", () => {
  it("waits, then shows the answer", async () => {
    let finish!: (a: Answer) => void;
    vi.spyOn(chatService, "ask").mockReturnValue(new Promise((r) => { finish = r; }));
    await settle(() => chat.ask("Did I swim?"));
    expect(chat.waiting).toBe(true);
    await settle(() => finish(reply));
    expect(chat.waiting).toBe(false);
    expect(chat.turns).toMatchObject([{ question: "Did I swim?", answer: reply, error: null }]);
  });

  it("keeps a failed question so it can be tried again", async () => {
    const ask = vi.spyOn(chatService, "ask").mockRejectedValueOnce(new Error("down")).mockResolvedValue(reply);
    await settle(() => chat.ask("Did I swim?"));
    expect(chat.turns[0]).toMatchObject({ answer: null, error: "down" });
    await settle(() => chat.retry(chat.turns[0]!));
    expect(ask).toHaveBeenLastCalledWith("Did I swim?");
    expect(chat.turns).toMatchObject([{ answer: reply, error: null }]);
  });

  it("survives leaving the page, even while waiting", async () => {
    let finish!: (a: Answer) => void;
    vi.spyOn(chatService, "ask").mockReturnValue(new Promise((r) => { finish = r; }));
    act(() => chat.ask("Did I swim?"));
    unmount();
    finish(reply);
    await Promise.resolve();
    mount();
    expect(chat.turns).toMatchObject([{ question: "Did I swim?", answer: reply }]);
  });

  it("never shows a late answer to the next person who signs in", async () => {
    let finish!: (a: Answer) => void;
    vi.spyOn(chatService, "ask").mockReturnValue(new Promise((r) => { finish = r; }));
    act(() => chat.ask("Did I swim?"));
    unmount();
    qc.clear(); // what signing out does
    await settle(() => finish(reply));
    mount();
    expect(chat.turns).toEqual([]);
  });
});
