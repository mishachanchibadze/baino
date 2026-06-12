import { Zap } from "lucide-react";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent">
        <Zap className="h-4 w-4 fill-on-accent text-on-accent" strokeWidth={2} />
      </span>
      <span className="text-[17px] font-semibold tracking-tight">Taste</span>
    </span>
  );
}
