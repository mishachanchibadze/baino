// Compact "time ago" formatting.
export function timeAgo(unixSeconds: number): string {
  if (!unixSeconds) return "";
  const secondsAgo = Math.max(0, Math.floor(Date.now() / 1000) - unixSeconds);
  if (secondsAgo < 60) return `${secondsAgo}s`;
  const m = Math.floor(secondsAgo / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo}mo`;
  return `${Math.floor(mo / 12)}y`;
}

// Format an integer sat amount with thousands separators.
export function formatSats(n: number): string {
  return n.toLocaleString("en-US");
}
