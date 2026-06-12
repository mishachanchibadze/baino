// Server-only Gemini helper. Never import this from a client component —
// it reads GEMINI_API_KEY, which must stay on the server.
import { GoogleGenAI } from "@google/genai";
import { GEMINI_IMAGE_MODEL } from "@/lib/config";

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

export type AiMode = "draft" | "improve" | "digest";

const SYSTEM = `You are the writing assistant for Taste, a Nostr social app where
good posts earn Lightning zaps (small Bitcoin tips). Write posts that are concise,
authentic, and genuinely worth sharing. Rules:
- Plain text only. Nostr has no markdown — no **bold**, no headings, no links markup.
- Sound like a real person, not a marketer. No hype, no clickbait, minimal hashtags (0-2 max).
- Keep it under ~500 characters unless the user asks for more.
- Return ONLY the post text. No preamble, no quotes around it, no explanation.`;

function instructionFor(mode: AiMode, prompt: string, text: string): string {
  if (mode === "improve") {
    return `Rewrite this draft to be sharper and more engaging while keeping the
author's voice, language, and meaning. Do not invent facts.\n\nDraft:\n${text}`;
  }
  if (mode === "digest") {
    return `These are the top community-recommended posts on Taste right now, one
per line. Write a 2-3 sentence "taste digest": what themes or ideas are worth
attention, in a warm, editorial voice. Be specific and reference the actual
content. Do not list the posts back; synthesize.\n\nPosts:\n${text}`;
  }
  // draft
  return `Write a single Nostr post about this idea:\n\n${prompt}`;
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("MISSING_KEY");
  if (!client) client = new GoogleGenAI({ apiKey });
  return client;
}

export async function generatePost(
  mode: AiMode,
  { prompt = "", text = "" }: { prompt?: string; text?: string },
): Promise<string> {
  const ai = getClient();
  const res = await ai.models.generateContent({
    model: MODEL,
    contents: instructionFor(mode, prompt, text),
    config: {
      systemInstruction: SYSTEM,
      temperature: 0.9,
      // Gemini 2.5 Flash "thinks" by default, and those tokens count against
      // maxOutputTokens — which truncated short posts mid-sentence. Drafting a
      // social post needs no reasoning budget, so turn thinking off.
      thinkingConfig: { thinkingBudget: 0 },
      maxOutputTokens: 800,
    },
  });
  const out = (res.text ?? "").trim();
  if (!out) throw new Error("EMPTY_RESPONSE");
  return out;
}

export type GeneratedImage = {
  base64: string; // raw base64 (no data: prefix)
  mimeType: string;
};

// Generate one image from a text prompt. This is the "gen" leg of the economy
// — the caller charges sats for it. Uses the Gemini-native image model via
// generateContent (works on standard keys). If GEMINI_IMAGE_MODEL is set to an
// Imagen model instead, route through generateImages (paid-plan only).
export async function generateImage(prompt: string): Promise<GeneratedImage> {
  const ai = getClient();

  if (GEMINI_IMAGE_MODEL.startsWith("imagen")) {
    const res = await ai.models.generateImages({
      model: GEMINI_IMAGE_MODEL,
      prompt,
      config: { numberOfImages: 1, aspectRatio: "1:1", outputMimeType: "image/jpeg" },
    });
    const image = res.generatedImages?.[0]?.image;
    if (!image?.imageBytes) throw new Error("EMPTY_RESPONSE");
    return { base64: image.imageBytes, mimeType: image.mimeType ?? "image/jpeg" };
  }

  const res = await ai.models.generateContent({
    model: GEMINI_IMAGE_MODEL,
    contents: prompt,
    config: { responseModalities: ["IMAGE"] },
  });
  const parts = res.candidates?.[0]?.content?.parts ?? [];
  const inline = parts.find((p) => p.inlineData)?.inlineData;
  if (!inline?.data) throw new Error("EMPTY_RESPONSE");
  return { base64: inline.data, mimeType: inline.mimeType ?? "image/png" };
}
