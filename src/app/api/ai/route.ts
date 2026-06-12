import { generatePost, type AiMode } from "@/lib/ai/gemini";

const MODES: AiMode[] = ["draft", "improve", "digest"];

export async function POST(request: Request) {
  let body: { mode?: string; prompt?: string; text?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const mode = body.mode as AiMode;
  if (!MODES.includes(mode)) {
    return Response.json({ error: "Unknown mode." }, { status: 400 });
  }

  const prompt = (body.prompt ?? "").slice(0, 2000);
  const text = (body.text ?? "").slice(0, 2000);

  if (mode === "draft" && !prompt.trim()) {
    return Response.json({ error: "Describe what to post about." }, { status: 400 });
  }
  if (mode === "improve" && !text.trim()) {
    return Response.json({ error: "Nothing to improve yet." }, { status: 400 });
  }
  if (mode === "digest" && !text.trim()) {
    return Response.json({ error: "No posts to summarize yet." }, { status: 400 });
  }

  try {
    const result = await generatePost(mode, { prompt, text });
    return Response.json({ text: result });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "AI_ERROR";
    if (msg === "MISSING_KEY") {
      return Response.json(
        { error: "Gemini isn't configured. Add GEMINI_API_KEY to .env.local." },
        { status: 503 },
      );
    }
    if (msg.includes("429") || msg.toLowerCase().includes("quota")) {
      return Response.json(
        { error: "Gemini rate limit or quota reached. Try again shortly." },
        { status: 429 },
      );
    }
    return Response.json({ error: "Generation failed. Try again." }, { status: 500 });
  }
}
