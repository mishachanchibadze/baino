import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { NostrProvider } from "@/components/NostrProvider";
import { WalletProvider } from "@/components/WalletProvider";
import { TasteProvider } from "@/components/TasteProvider";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: `${APP_NAME} — ${APP_TAGLINE}`,
  description:
    "A Nostr social platform where you create with AI, curate what's good, and let value flow over Lightning.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="taste-aurora min-h-full flex flex-col">
        <NostrProvider>
          <WalletProvider>
            <TasteProvider>{children}</TasteProvider>
          </WalletProvider>
        </NostrProvider>
      </body>
    </html>
  );
}
