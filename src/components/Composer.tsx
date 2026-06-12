"use client";

import { useState } from "react";
import { useNostr } from "@/components/NostrProvider";
import { Avatar } from "@/components/Avatar";
import { publishNote } from "@/lib/nostr/notes";
import { requestAi } from "@/lib/ai/client";

export function Composer() {
  const { user } = useNostr();
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // AI assist state
  const [showAi, setShowAi] = useState(false);
  const [idea, setIdea] = useState("");
  const [aiBusy, setAiBusy] = useState<null | "draft" | "improve">(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiAssisted, setAiAssisted] = useState(false);

  if (!user) return null;

  async function post() {
    if (!text.trim()) return;
    setPosting(true);
    setError(null);
    try {
      await publishNote(text, aiAssisted);
      setText("");
      setIdea("");
      setAiAssisted(false);
      setShowAi(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to publish.");
    } finally {
      setPosting(false);
    }
  }

  async function runAi(mode: "draft" | "improve") {
    setAiBusy(mode);
    setAiError(null);
    try {
      const result = await requestAi(mode, { prompt: idea, text });
      setText(result);
      setAiAssisted(true);
    } catch (e) {
      setAiError(e instanceof Error ? e.message : "AI failed.");
    } finally {
      setAiBusy(null);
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

          {showAi && (
            <div className="mb-3 rounded-xl border border-violet/30 bg-violet/5 p-3">
              <div className="flex gap-2">
                <input
                  value={idea}
                  onChange={(e) => setIdea(e.target.value)}
                  placeholder="Describe an idea to draft…"
                  className="flex-1 rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-sm outline-none focus:border-violet"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && idea.trim() && !aiBusy) runAi("draft");
                  }}
                />
                <button
                  onClick={() => runAi("draft")}
                  disabled={!!aiBusy || !idea.trim()}
                  className="rounded-lg bg-violet px-3 py-1.5 text-sm font-medium text-black hover:opacity-90 disabled:opacity-40"
                >
                  {aiBusy === "draft" ? "…" : "Draft"}
                </button>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <button
                  onClick={() => runAi("improve")}
                  disabled={!!aiBusy || !text.trim()}
                  className="text-xs text-violet hover:underline disabled:opacity-40"
                >
                  {aiBusy === "improve" ? "Improving…" : "✨ Improve my draft"}
                </button>
                {aiError && <span className="text-xs text-red-400">{aiError}</span>}
              </div>
            </div>
          )}

          {error && <p className="mb-2 text-sm text-red-400">{error}</p>}

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowAi((v) => !v)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  showAi
                    ? "border-violet text-violet"
                    : "border-border text-muted hover:border-violet hover:text-violet"
                }`}
              >
                ✨ Assist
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
