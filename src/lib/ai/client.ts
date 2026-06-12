// Client-side helper to call the /api/ai route.
export type AiMode = "draft" | "improve" | "digest";

export async function requestAi(
  mode: AiMode,
  payload: { prompt?: string; text?: string },
): Promise<string> {
  const res = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode, ...payload }),
  });
  const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
  if (!res.ok || !data.text) {
    throw new Error(data.error || "AI request failed.");
  }
  return data.text;
}

// Generate artwork via Imagen. Returns the URL of the saved image.
export async function requestImage(prompt: string): Promise<string> {
  const res = await fetch("/api/ai/image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
  });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) {
    throw new Error(data.error || "Image request failed.");
  }
  return data.url;
}
