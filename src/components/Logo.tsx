export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg
        width="26"
        height="26"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="drop-shadow-[0_0_8px_rgba(247,179,43,0.45)]"
      >
        <path
          d="M13 2 4 13.5h6L9.5 22 20 9.5h-6.5L13 2Z"
          fill="var(--accent)"
          stroke="var(--accent-strong)"
          strokeWidth="0.5"
          strokeLinejoin="round"
        />
      </svg>
      <span className="text-lg font-semibold tracking-tight">
        Taste
      </span>
    </span>
  );
}
