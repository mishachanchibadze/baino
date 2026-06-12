import Link from "next/link";
import { Logo } from "@/components/Logo";
import { AuthControls } from "@/components/auth/AuthControls";
import { WalletButton } from "@/components/WalletButton";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/70 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-2xl items-center justify-between px-4">
        <Link href="/" className="transition-opacity hover:opacity-80">
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          <WalletButton />
          <AuthControls />
        </div>
      </div>
    </header>
  );
}
