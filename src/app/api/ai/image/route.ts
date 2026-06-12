import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { generateImage } from "@/lib/ai/gemini";

// Where generated artwork is written. Served statically by Next at /generated/*.
const OUT_DIR = path.join(process.cwd(), "public", "generated");

// POST { prompt } -> generate one image with Imagen, persist it, return its URL.
export async function POST(request: Request) {
  let body: { prompt?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const prompt = (body.prompt ?? "").slice(0, 2000).trim();
  if (!prompt) {
    return Response.json({ error: "Describe the artwork to generate." }, { status: 400 });
  }

  try {
    const { base64, mimeType } = await generateImage(prompt);
    await mkdir(OUT_DIR, { recursive: true });
    const ext = mimeType.includes("png") ? "png" : "jpg";
    const file = `${randomUUID()}.${ext}`;
    await writeFile(path.join(OUT_DIR, file), Buffer.from(base64, "base64"));
    return Response.json({ url: `/generated/${file}` });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "AI_ERROR";
    if (msg === "MISSING_KEY") {
      return Response.json(
        { error: "Gemini isn't configured. Add GEMINI_API_KEY to .env.local." },
        { status: 503 },
      );
    }
    if (msg.includes("429") || msg.toLowerCase().includes("quota")) {
      // Free-tier image quota is 0 — image gen needs a paid Google AI plan.
      return Response.json(
        {
          error:
            "Image generation needs a paid Google AI plan (free-tier image quota is 0). Upgrade at ai.dev, then Gen works.",
        },
        { status: 429 },
      );
    }
    return Response.json({ error: "Image generation failed. Try again." }, { status: 500 });
  }
}
