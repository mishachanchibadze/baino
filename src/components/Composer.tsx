"use client";

import { useState } from "react";
import { Wand2 } from "lucide-react";
import { useNostr } from "@/components/NostrProvider";
import { useWallet } from "@/components/WalletProvider";
import { Avatar } from "@/components/Avatar";
import { publishNote } from "@/lib/nostr/notes";
import { requestAi } from "@/lib/ai/client";
import { GEN_COST } from "@/lib/config";

export function Composer() {
  const { user } = useNostr();
  const { status, balance, spend } = useWallet();
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Marks the draft as AI-generated (Gen) — drives the badge and the note tag.
  const [aiAssisted, setAiAssisted] = useState(false);

  // Gen — paid AI post generation, charged via the sink. (Image gen needs a
  // paid Google plan; text works on any key.)
  const [showGen, setShowGen] = useState(false);
  const [genPrompt, setGenPrompt] = useState("");
  const [genBusy, setGenBusy] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  if (!user) return null;

  async function post() {
    if (!text.trim()) return;
    setPosting(true);
    setError(null);
    try {
      await publishNote(text, aiAssisted);
      setText("");
      setAiAssisted(false);
      setGenPrompt("");
      setShowGen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to publish.");
    } finally {
      setPosting(false);
    }
  }

  // Gen: write the post with AI, then charge sats only on success. The result
  // drops into the composer so it can be edited before posting.
  async function generate() {
    if (!genPrompt.trim()) return;
    if (status !== "ready") {
      setGenError("Wallet still loading.");
      return;
    }
    if (balance < GEN_COST) {
      setGenError(`Need ${GEN_COST} sats to generate.`);
      return;
    }
    setGenBusy(true);
    setGenError(null);
    try {
      const result = await requestAi("draft", { prompt: genPrompt });
      await spend({ amount: GEN_COST, memo: "gen" });
      setText(result);
      setAiAssisted(true);
      setGenPrompt("");
      setShowGen(false);
    } catch (e) {
      setGenError(e instanceof Error ? e.message : "Generation failed.");
    } finally {
      setGenBusy(false);
    }
  }

  return (
    <div className="border-b border-border bg-surface/40 p-4">
      <div className="flex gap-3">
        <Avatar pubkey={user.pubkey} size={40} />
        <div className="flex-1">
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setAiAssisted(false);
            }}
            placeholder="What's worth sharing?"
            rows={3}
            className="w-full resize-none bg-transparent text-[15px] outline-none placeholder:text-muted"
          />

          {showGen && (
            <div className="mb-3 rounded-xl border border-accent/30 bg-accent/5 p-3">
              <div className="flex gap-2">
                <input
                  value={genPrompt}
                  onChange={(e) => setGenPrompt(e.target.value)}
                  placeholder="Describe a post to generate…"
                  disabled={genBusy}
                  className="flex-1 rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-sm outline-none focus:border-accent disabled:opacity-60"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && genPrompt.trim() && !genBusy) generate();
                  }}
                />
                <button
                  onClick={generate}
                  disabled={genBusy || !genPrompt.trim()}
                  className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-black hover:bg-accent-strong disabled:opacity-40"
                >
                  {genBusy ? "…" : `Gen · ${GEN_COST}`}
                </button>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <span className="text-[11px] text-muted">
                  Costs {GEN_COST} sats · balance {balance}
                </span>
                {genError && <span className="text-xs text-red-400">{genError}</span>}
              </div>
            </div>
          )}

          {error && <p className="mb-2 text-sm text-red-400">{error}</p>}

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowGen((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  showGen
                    ? "border-accent text-accent"
                    : "border-border text-muted hover:border-accent hover:text-accent"
                }`}
              >
                <Wand2 className="h-3.5 w-3.5" strokeWidth={2} /> Gen
              </button>
              {aiAssisted && (
                <span className="text-[11px] text-violet">Gemini-assisted</span>
              )}
              <span className="text-xs text-muted">{text.length}</span>
            </div>
            <button
              onClick={post}
              disabled={posting || !text.trim()}
              className="rounded-full bg-accent px-5 py-1.5 text-sm font-semibold text-black transition hover:bg-accent-strong disabled:opacity-40"
            >
              {posting ? "Posting…" : "Post"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
