"use client";

import { useProfile } from "@/hooks/useProfile";

function colorFor(pubkey: string) {
  // Deterministic hue from the pubkey for a nice fallback gradient.
  let hash = 0;
  for (let i = 0; i < pubkey.length; i++) hash = (hash * 31 + pubkey.charCodeAt(i)) >>> 0;
  const hue = hash % 360;
  return `linear-gradient(135deg, hsl(${hue} 60% 45%), hsl(${(hue + 40) % 360} 70% 35%))`;
}

export function Avatar({
  pubkey,
  size = 40,
}: {
  pubkey: string;
  size?: number;
}) {
  const profile = useProfile(pubkey);
  const src = profile?.image || profile?.picture;

  return (
    <div
      className="shrink-0 overflow-hidden rounded-full ring-1 ring-border"
      style={{ width: size, height: size, background: colorFor(pubkey) }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          width={size}
          height={size}
          className="h-full w-full object-cover"
        />
      ) : null}
    </div>
  );
}
